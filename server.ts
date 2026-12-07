import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import http from 'http';
import path from 'path';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import type { ElementCategory, ServerWsEvent } from './src/types/game';
import { store, type SessionUser } from './server/store';
import { searchAndSelectElement } from './server/webSearchCraft';
import { validateImageUrl, validateVideoUrl } from './src/utils/url';

const PORT = 3000;
const SESSION_COOKIE_NAME = 'catalyst_session';
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const UNSAFE_COOKIE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const rawKey = part.slice(0, eqIdx).trim();
    if (!rawKey || UNSAFE_COOKIE_KEYS.has(rawKey)) continue;
    const rawVal = part.slice(eqIdx + 1).trim();
    try {
      result[rawKey] = decodeURIComponent(rawVal);
    } catch {
      result[rawKey] = rawVal;
    }
  }
  return result;
}

function signSessionId(sessionId: string): string {
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(sessionId)
    .digest('base64url');
  return `${sessionId}.${sig}`;
}

function verifySignedSessionCookie(rawValue: string | undefined): string | null {
  if (!rawValue || typeof rawValue !== 'string') return null;
  const dotIdx = rawValue.indexOf('.');
  if (dotIdx <= 0) return null;
  const sessionId = rawValue.slice(0, dotIdx);
  const sig = rawValue.slice(dotIdx + 1);
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(sessionId) || !sig) {
    return null;
  }
  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(sessionId)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) {
    return null;
  }
  return crypto.timingSafeEqual(sigBuf, expBuf) ? sessionId : null;
}

function setSessionCookie(req: express.Request, res: express.Response, sessionId: string): void {
  const proto = req.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  const isHttps = req.secure || proto === 'https';
  const signed = signSessionId(sessionId);
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(signed)}`,
    'Path=/',
    'Max-Age=2592000',
    'HttpOnly',
  ];
  if (isHttps) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.append('Set-Cookie', attrs.join('; '));
}

function getSessionFromRequest(req: express.Request): SessionUser | null {
  const cookies = parseCookies(req.headers.cookie);
  const sessionId = verifySignedSessionCookie(cookies[SESSION_COOKIE_NAME]);
  if (!sessionId) return null;
  return store.getSession(sessionId);
}

function resolveOrCreateSession(req: express.Request, res: express.Response): SessionUser {
  const existing = getSessionFromRequest(req);
  if (existing) return existing;
  const created = store.createSession();
  setSessionCookie(req, res, created.id);
  return created;
}

function verifySameOriginRequest(req: express.Request): boolean {
  const origin = req.get('origin');
  const expectedHost = (req.get('x-forwarded-host') || req.get('host') || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (origin) {
    try {
      const parsed = new URL(origin);
      return Boolean(expectedHost && parsed.host.toLowerCase() === expectedHost);
    } catch {
      return false;
    }
  }
  return req.get('x-requested-with') === 'XMLHttpRequest';
}

const VALID_CATEGORIES = new Set<ElementCategory>([
  'Primordial',
  'Nature',
  'Energy',
  'Matter',
  'Life',
  'Cosmos',
  'Civilization',
  'Tech',
  'Myth',
  'Concept',
]);

function sanitizeCategory(cat: unknown): ElementCategory {
  if (typeof cat === 'string' && VALID_CATEGORIES.has(cat as ElementCategory)) {
    return cat as ElementCategory;
  }
  return 'Concept';
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  const smallJsonParser = express.json({ limit: '64kb' });
  const importJsonParser = express.json({ limit: '4mb' });
  app.use((req, res, next) => {
    if (req.path === '/api/universes/import') {
      importJsonParser(req, res, next);
      return;
    }
    smallJsonParser(req, res, next);
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  const clientUniverse = new Map<WebSocket, string>();

  function getUniverseOnlineCount(universeId: string): number {
    let count = 0;
    for (const [client, uid] of clientUniverse.entries()) {
      if (client.readyState === WebSocket.OPEN && uid === universeId) {
        count += 1;
      }
    }
    return count;
  }

  function broadcastToUniverse(universeId: string, event: ServerWsEvent) {
    const payload = JSON.stringify(event);
    for (const [client, uid] of clientUniverse.entries()) {
      if (client.readyState === WebSocket.OPEN && uid === universeId) {
        client.send(payload);
      }
    }
  }

  function broadcastToAll(event: ServerWsEvent) {
    const payload = JSON.stringify(event);
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
  }

  function sendInitToClient(ws: WebSocket, universeId: string) {
    const resolvedId = store.resolveUniverseId(universeId);
    const u = store.getUniverse(resolvedId);
    const stats = store.getStats(resolvedId);
    const initEvent: ServerWsEvent = {
      type: 'init',
      payload: {
        universeId: resolvedId,
        universe: store.toUniverseSummary(u, getUniverseOnlineCount(resolvedId)),
        onlineCrafters: Math.max(1, getUniverseOnlineCount(resolvedId)),
        totalGlobalRecipes: stats.totalGlobalRecipes,
        elements: u.elements,
        savedDiscoveries: u.savedDiscoveries,
        communityShares: u.communityShares,
        recentGlobalDiscoveries: u.recentGlobalDiscoveries,
        universes: store.listUniverses(getUniverseOnlineCount),
      },
    };
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(initEvent));
    }
  }

  wss.on('connection', (ws, req) => {
    const reqUrl = new URL(req.url || '/ws', 'http://localhost');
    const requestedUniverse = reqUrl.searchParams.get('universeId');
    const resolvedId = store.resolveUniverseId(requestedUniverse);

    clientUniverse.set(ws, resolvedId);
    sendInitToClient(ws, resolvedId);

    broadcastToUniverse(resolvedId, {
      type: 'presence:update',
      payload: {
        universeId: resolvedId,
        onlineCrafters: Math.max(1, getUniverseOnlineCount(resolvedId)),
      },
    });

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as { type?: string; universeId?: string };
        if (msg.type === 'universe:join' && typeof msg.universeId === 'string') {
          const prevId = clientUniverse.get(ws);
          const nextId = store.resolveUniverseId(msg.universeId);
          if (prevId !== nextId) {
            clientUniverse.set(ws, nextId);
            if (prevId) {
              broadcastToUniverse(prevId, {
                type: 'presence:update',
                payload: {
                  universeId: prevId,
                  onlineCrafters: getUniverseOnlineCount(prevId),
                },
              });
            }
            broadcastToUniverse(nextId, {
              type: 'presence:update',
              payload: {
                universeId: nextId,
                onlineCrafters: Math.max(1, getUniverseOnlineCount(nextId)),
              },
            });
          }
          sendInitToClient(ws, nextId);
        }
      } catch {
        // Ignore malformed client frames
      }
    });

    ws.on('close', () => {
      const uid = clientUniverse.get(ws);
      clientUniverse.delete(ws);
      if (uid) {
        broadcastToUniverse(uid, {
          type: 'presence:update',
          payload: {
            universeId: uid,
            onlineCrafters: getUniverseOnlineCount(uid),
          },
        });
      }
    });
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/session', (req, res) => {
    const session = resolveOrCreateSession(req, res);
    res.json({
      session: {
        crafterName: session.crafterName,
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
      },
    });
  });

  app.patch('/api/session', (req, res) => {
    if (!verifySameOriginRequest(req)) {
      res.status(403).json({ error: 'Cross-origin session update blocked.' });
      return;
    }
    const rawName = typeof req.body?.crafterName === 'string' ? req.body.crafterName.trim() : '';
    if (!rawName || rawName.length > 32) {
      res.status(400).json({ error: 'Crafter name must be 1–32 characters.' });
      return;
    }
    const current = resolveOrCreateSession(req, res);
    const updated = store.updateSessionCrafterName(current.id, rawName);
    if (!updated) {
      res.status(400).json({ error: 'Could not update session crafter name.' });
      return;
    }
    res.json({
      session: {
        crafterName: updated.crafterName,
        createdAt: updated.createdAt,
        updatedAt: updated.updatedAt,
      },
    });
  });

  app.get('/api/universes', (_req, res) => {
    res.json({
      defaultUniverseId: store.getDefaultUniverseId(),
      universes: store.listUniverses(getUniverseOnlineCount),
    });
  });

  app.post('/api/universes', (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!name || name.length > 48) {
      res.status(400).json({ error: 'Universe name is required (1–48 characters).' });
      return;
    }
    const description =
      typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const session = getSessionFromRequest(req);
    const createdBy =
      typeof req.body?.createdBy === 'string' && req.body.createdBy.trim()
        ? req.body.createdBy.trim().slice(0, 32)
        : session?.crafterName || 'Crafter';

    const created = store.createUniverse({ name, description, createdBy });
    const summary = store.toUniverseSummary(created, 0);

    broadcastToAll({
      type: 'universe:created',
      payload: summary,
    });

    res.status(201).json({ universe: summary });
  });

  app.get('/api/universes/:id/export', (req, res) => {
    const exported = store.exportUniverse(req.params.id);
    if (!exported) {
      res.status(404).json({ error: 'Universe not found.' });
      return;
    }
    const slug =
      exported.universe.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'universe';
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="catalyst-universe-${slug}.json"`,
    );
    res.send(JSON.stringify(exported, null, 2));
  });

  app.post('/api/universes/import', (req, res) => {
    try {
      const imported = store.importUniverse(req.body);
      const summary = store.toUniverseSummary(imported, 0);

      broadcastToAll({
        type: 'universe:created',
        payload: summary,
      });

      res.status(201).json({ universe: summary });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Invalid universe JSON file.';
      res.status(400).json({ error: message });
    }
  });

  app.get('/api/bootstrap', (req, res) => {
    const session = resolveOrCreateSession(req, res);
    const requestedId =
      typeof req.query.universeId === 'string' ? req.query.universeId : undefined;
    const universeId = store.resolveUniverseId(requestedId);
    const u = store.getUniverse(universeId);
    const stats = store.getStats(universeId);

    res.json({
      universeId,
      universe: store.toUniverseSummary(u, getUniverseOnlineCount(universeId)),
      session: {
        crafterName: session.crafterName,
      },
      elements: u.elements,
      savedDiscoveries: u.savedDiscoveries,
      communityShares: u.communityShares,
      recentGlobalDiscoveries: u.recentGlobalDiscoveries,
      universes: store.listUniverses(getUniverseOnlineCount),
      onlineCrafters: Math.max(1, getUniverseOnlineCount(universeId)),
      totalGlobalRecipes: stats.totalGlobalRecipes,
      totalGlobalElements: stats.totalGlobalElements,
    });
  });

  app.post('/api/combine', async (req, res) => {
    const universeId = store.resolveUniverseId(
      typeof req.body?.universeId === 'string' ? req.body.universeId : undefined,
    );
    const rawA = typeof req.body?.elementA === 'string' ? req.body.elementA.trim() : '';
    const rawB = typeof req.body?.elementB === 'string' ? req.body.elementB.trim() : '';
    const session = getSessionFromRequest(req);
    const crafterName =
      typeof req.body?.crafterName === 'string' && req.body.crafterName.trim()
        ? req.body.crafterName.trim().slice(0, 32)
        : session?.crafterName || 'Crafter';

    if (!rawA || !rawB || rawA.length > 64 || rawB.length > 64) {
      res.status(400).json({ error: 'Two valid element names are required to combine.' });
      return;
    }

    const cached = store.getRecipe(universeId, rawA, rawB);
    if (cached) {
      const recorded = store.recordRecipe(universeId, {
        ingredientA: rawA,
        ingredientB: rawB,
        result: cached.result,
        discoveredBy: crafterName,
      });

      if (recorded.isNewElementToUniverse) {
        broadcastToUniverse(universeId, {
          type: 'element:discovered',
          payload: { universeId, element: recorded.element },
        });
      }
      if (recorded.isFirstGlobalDiscovery && recorded.globalNotification) {
        broadcastToUniverse(universeId, {
          type: 'discovery:global',
          payload: { universeId, notification: recorded.globalNotification },
        });
      }
      if (recorded.isNewElementToUniverse || recorded.isFirstGlobalDiscovery) {
        const u = store.getUniverse(universeId);
        broadcastToAll({
          type: 'universe:stats',
          payload: store.toUniverseSummary(u, getUniverseOnlineCount(universeId)),
        });
      }

      res.json({
        universeId,
        result: recorded.recipe.result,
        element: recorded.element,
        parents: [rawA, rawB],
        isFirstGlobalDiscovery: recorded.isFirstGlobalDiscovery,
        discoveryNumber: recorded.recipe.discoveryNumber,
        fromCache: true,
      });
      return;
    }

    try {
      const synthesized = await searchAndSelectElement(rawA, rawB);
      const recorded = store.recordRecipe(universeId, {
        ingredientA: rawA,
        ingredientB: rawB,
        result: synthesized,
        discoveredBy: crafterName,
      });

      if (recorded.isNewElementToUniverse) {
        broadcastToUniverse(universeId, {
          type: 'element:discovered',
          payload: { universeId, element: recorded.element },
        });
      }
      if (recorded.isFirstGlobalDiscovery && recorded.globalNotification) {
        broadcastToUniverse(universeId, {
          type: 'discovery:global',
          payload: { universeId, notification: recorded.globalNotification },
        });
      }
      const u = store.getUniverse(universeId);
      broadcastToAll({
        type: 'universe:stats',
        payload: store.toUniverseSummary(u, getUniverseOnlineCount(universeId)),
      });

      res.json({
        universeId,
        result: recorded.recipe.result,
        element: recorded.element,
        parents: [rawA, rawB],
        isFirstGlobalDiscovery: recorded.isFirstGlobalDiscovery,
        discoveryNumber: recorded.recipe.discoveryNumber,
        fromCache: false,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Element synthesis failed.';
      console.error('Combine error:', message);
      res.status(502).json({ error: message });
    }
  });

  app.get('/api/lineage/:name', (req, res) => {
    const rawName = typeof req.params.name === 'string' ? req.params.name.trim() : '';
    if (!rawName || rawName.length > 64) {
      res.status(400).json({ error: 'Valid element name is required.' });
      return;
    }
    const universeId = store.resolveUniverseId(
      typeof req.query.universeId === 'string' ? req.query.universeId : undefined,
    );
    const tree = store.getElementLineage(universeId, rawName);
    res.json({ tree });
  });

  app.get('/api/saved', (req, res) => {
    const universeId = store.resolveUniverseId(
      typeof req.query.universeId === 'string' ? req.query.universeId : undefined,
    );
    res.json({ savedDiscoveries: store.getSavedDiscoveries(universeId) });
  });

  app.post('/api/saved', (req, res) => {
    const universeId = store.resolveUniverseId(
      typeof req.body?.universeId === 'string' ? req.body.universeId : undefined,
    );
    const elementName =
      typeof req.body?.elementName === 'string' ? req.body.elementName.trim() : '';
    if (!elementName) {
      res.status(400).json({ error: 'elementName is required.' });
      return;
    }
    const emoji = typeof req.body?.emoji === 'string' ? req.body.emoji.trim() : '✨';
    const category = sanitizeCategory(req.body?.category);
    const customTitle =
      typeof req.body?.customTitle === 'string' ? req.body.customTitle.trim() : elementName;
    const note = typeof req.body?.note === 'string' ? req.body.note.trim() : '';
    const session = getSessionFromRequest(req);
    const crafterName =
      typeof req.body?.crafterName === 'string' && req.body.crafterName.trim()
        ? req.body.crafterName.trim()
        : session?.crafterName || 'Crafter';
    const parents =
      Array.isArray(req.body?.parents) &&
      req.body.parents.length === 2 &&
      typeof req.body.parents[0] === 'string' &&
      typeof req.body.parents[1] === 'string'
        ? ([req.body.parents[0], req.body.parents[1]] as [string, string])
        : undefined;
    const isFirstDiscovery = Boolean(req.body?.isFirstDiscovery);
    const imageCheck = validateImageUrl(req.body?.imageUrl);
    if (!imageCheck.ok) {
      res.status(400).json({ error: imageCheck.error });
      return;
    }
    const videoCheck = validateVideoUrl(req.body?.videoUrl);
    if (!videoCheck.ok) {
      res.status(400).json({ error: videoCheck.error });
      return;
    }

    const saved = store.addSavedDiscovery(universeId, {
      elementName,
      emoji,
      category,
      customTitle,
      note,
      parents,
      crafterName,
      isFirstDiscovery,
      imageUrl: imageCheck.url,
      videoUrl: videoCheck.url,
    });

    res.status(201).json({ saved });
  });

  app.patch('/api/elements/:id/image', (req, res) => {
    const universeId = store.resolveUniverseId(
      typeof req.body?.universeId === 'string' ? req.body.universeId : undefined,
    );
    const elementName =
      typeof req.body?.elementName === 'string' ? req.body.elementName.trim() : undefined;
    const imageCheck = validateImageUrl(req.body?.imageUrl);
    if (!imageCheck.ok) {
      res.status(400).json({ error: imageCheck.error });
      return;
    }

    const updated = store.updateElementImage(
      universeId,
      { id: req.params.id, name: elementName },
      imageCheck.url,
    );
    if (!updated) {
      res.status(404).json({ error: 'Element not found in this universe.' });
      return;
    }

    broadcastToUniverse(universeId, {
      type: 'element:updated',
      payload: { universeId, element: updated },
    });

    res.json({ element: updated });
  });

  app.patch('/api/saved/:id/image', (req, res) => {
    const universeId = store.resolveUniverseId(
      typeof req.body?.universeId === 'string' ? req.body.universeId : undefined,
    );
    const imageCheck = validateImageUrl(req.body?.imageUrl);
    if (!imageCheck.ok) {
      res.status(400).json({ error: imageCheck.error });
      return;
    }

    const updated = store.updateSavedImage(universeId, req.params.id, imageCheck.url);
    if (!updated) {
      res.status(404).json({ error: 'Saved discovery not found.' });
      return;
    }

    broadcastToUniverse(universeId, {
      type: 'saved:updated',
      payload: { universeId, saved: updated },
    });

    res.json({ saved: updated });
  });

  app.patch('/api/elements/:id/video', (req, res) => {
    const universeId = store.resolveUniverseId(
      typeof req.body?.universeId === 'string' ? req.body.universeId : undefined,
    );
    const elementName =
      typeof req.body?.elementName === 'string' ? req.body.elementName.trim() : undefined;
    const videoCheck = validateVideoUrl(req.body?.videoUrl);
    if (!videoCheck.ok) {
      res.status(400).json({ error: videoCheck.error });
      return;
    }

    const updated = store.updateElementVideo(
      universeId,
      { id: req.params.id, name: elementName },
      videoCheck.url,
    );
    if (!updated) {
      res.status(404).json({ error: 'Element not found in this universe.' });
      return;
    }

    broadcastToUniverse(universeId, {
      type: 'element:updated',
      payload: { universeId, element: updated },
    });

    res.json({ element: updated });
  });

  app.patch('/api/saved/:id/video', (req, res) => {
    const universeId = store.resolveUniverseId(
      typeof req.body?.universeId === 'string' ? req.body.universeId : undefined,
    );
    const videoCheck = validateVideoUrl(req.body?.videoUrl);
    if (!videoCheck.ok) {
      res.status(400).json({ error: videoCheck.error });
      return;
    }

    const updated = store.updateSavedVideo(universeId, req.params.id, videoCheck.url);
    if (!updated) {
      res.status(404).json({ error: 'Saved discovery not found.' });
      return;
    }

    broadcastToUniverse(universeId, {
      type: 'saved:updated',
      payload: { universeId, saved: updated },
    });

    res.json({ saved: updated });
  });

  app.delete('/api/saved/:id', (req, res) => {
    const universeId = store.resolveUniverseId(
      typeof req.query.universeId === 'string' ? req.query.universeId : undefined,
    );
    const removed = store.deleteSavedDiscovery(universeId, req.params.id);
    if (!removed) {
      res.status(404).json({ error: 'Saved discovery not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.get('/api/community', (req, res) => {
    const universeId = store.resolveUniverseId(
      typeof req.query.universeId === 'string' ? req.query.universeId : undefined,
    );
    res.json({ communityShares: store.getCommunityShares(universeId) });
  });

  app.post('/api/community/share', (req, res) => {
    const universeId = store.resolveUniverseId(
      typeof req.body?.universeId === 'string' ? req.body.universeId : undefined,
    );
    const elementName =
      typeof req.body?.elementName === 'string' ? req.body.elementName.trim() : '';
    if (!elementName) {
      res.status(400).json({ error: 'elementName is required.' });
      return;
    }
    const emoji = typeof req.body?.emoji === 'string' ? req.body.emoji.trim() : '✨';
    const category = sanitizeCategory(req.body?.category);
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : elementName;
    const note = typeof req.body?.note === 'string' ? req.body.note.trim() : '';
    const session = getSessionFromRequest(req);
    const crafterName =
      typeof req.body?.crafterName === 'string' && req.body.crafterName.trim()
        ? req.body.crafterName.trim()
        : session?.crafterName || 'Crafter';
    const parents =
      Array.isArray(req.body?.parents) &&
      req.body.parents.length === 2 &&
      typeof req.body.parents[0] === 'string' &&
      typeof req.body.parents[1] === 'string'
        ? ([req.body.parents[0], req.body.parents[1]] as [string, string])
        : undefined;
    const isFirstDiscovery = Boolean(req.body?.isFirstDiscovery);
    const imageCheck = validateImageUrl(req.body?.imageUrl);
    if (!imageCheck.ok) {
      res.status(400).json({ error: imageCheck.error });
      return;
    }
    const videoCheck = validateVideoUrl(req.body?.videoUrl);
    if (!videoCheck.ok) {
      res.status(400).json({ error: videoCheck.error });
      return;
    }

    const share = store.addCommunityShare(universeId, {
      elementName,
      emoji,
      category,
      title,
      note,
      parents,
      crafterName,
      isFirstDiscovery,
      imageUrl: imageCheck.url,
      videoUrl: videoCheck.url,
    });

    broadcastToUniverse(universeId, {
      type: 'community:shared',
      payload: { universeId, share },
    });

    const u = store.getUniverse(universeId);
    broadcastToAll({
      type: 'universe:stats',
      payload: store.toUniverseSummary(u, getUniverseOnlineCount(universeId)),
    });

    res.status(201).json({ share });
  });

  app.post('/api/community/:id/star', (req, res) => {
    const universeId = store.resolveUniverseId(
      typeof req.body?.universeId === 'string' ? req.body.universeId : undefined,
    );
    const delta = req.body?.delta === -1 ? -1 : 1;
    const updated = store.starCommunityShare(universeId, req.params.id, delta);
    if (!updated) {
      res.status(404).json({ error: 'Community share not found.' });
      return;
    }

    broadcastToUniverse(universeId, {
      type: 'community:starred',
      payload: {
        universeId,
        id: updated.id,
        stars: updated.stars,
      },
    });

    res.json({ share: updated });
  });

  app.use(
    '/api',
    (
      err: { status?: number; type?: string; message?: string },
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      if (!err) {
        next();
        return;
      }
      if (err.type === 'entity.too.large') {
        res.status(413).json({ error: 'JSON file is too large (max 4 MB).' });
        return;
      }
      if (err.type === 'entity.parse.failed' || err.status === 400) {
        res.status(400).json({ error: 'Invalid JSON syntax.' });
        return;
      }
      next(err);
    },
  );

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Catalyst server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
