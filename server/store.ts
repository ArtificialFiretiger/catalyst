import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type {
  CommunityShare,
  ElementCategory,
  ElementItem,
  GlobalDiscoveryNotification,
  LineageNode,
  RecipeRecord,
  SavedDiscovery,
  UniverseSummary,
} from '../src/types/game';
import { buildSeedRecipeMap, canonicalRecipeKey, PRIMORDIAL_ELEMENTS } from './seedRecipes';
import { validateImageUrl, validateVideoUrl } from '../src/utils/url';

export interface UniverseRecord {
  id: string;
  name: string;
  description: string;
  createdBy: string;
  createdAt: string;
  elements: ElementItem[];
  recipes: Record<string, RecipeRecord>;
  discoveredElements: Record<
    string,
    { name: string; discoveryNumber: number; discoveredBy: string; discoveredAt: string }
  >;
  savedDiscoveries: SavedDiscovery[];
  communityShares: CommunityShare[];
  recentGlobalDiscoveries: GlobalDiscoveryNotification[];
  nextDiscoveryNumber: number;
}

export interface SessionUser {
  id: string;
  crafterName: string;
  createdAt: string;
  updatedAt: string;
}

interface StoreData {
  defaultUniverseId: string;
  universes: Record<string, UniverseRecord>;
  sessions: Record<string, SessionUser>;
}

interface LegacyStoreShape {
  recipes?: Record<string, RecipeRecord>;
  discoveredElements?: UniverseRecord['discoveredElements'];
  savedDiscoveries?: SavedDiscovery[];
  communityShares?: CommunityShare[];
  recentGlobalDiscoveries?: GlobalDiscoveryNotification[];
  nextDiscoveryNumber?: number;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'catalyst-store.json');
const GENESIS_UNIVERSE_ID = '00000000-0000-4000-8000-000000000001';
const UNSAFE_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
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

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizeCategoryValue(value: unknown): ElementCategory {
  if (typeof value === 'string' && VALID_CATEGORIES.has(value as ElementCategory)) {
    return value as ElementCategory;
  }
  return 'Concept';
}

function sanitizeIsoDate(value: unknown, fallback: string): string {
  if (typeof value === 'string' && value.trim()) {
    const ms = Date.parse(value);
    if (Number.isFinite(ms)) {
      return new Date(ms).toISOString();
    }
  }
  return fallback;
}

function sanitizeSafeImageUrl(value: unknown): string | undefined {
  const res = validateImageUrl(value);
  return res.ok ? res.url : undefined;
}

function sanitizeSafeVideoUrl(value: unknown): string | undefined {
  const res = validateVideoUrl(value);
  return res.ok ? res.url : undefined;
}

export interface UniverseExportPayload {
  format: 'catalyst-universe';
  version: 1;
  exportedAt: string;
  universe: UniverseRecord;
}

const NAME_ADJECTIVES = [
  'Amber',
  'Astral',
  'Cobalt',
  'Copper',
  'Ember',
  'Frost',
  'Gilded',
  'Jade',
  'Lumen',
  'Mist',
  'Moss',
  'Nebula',
  'Prism',
  'Quartz',
  'Solar',
  'Starry',
  'Timber',
  'Velvet',
  'Verdant',
  'Zephyr',
];

const NAME_NOUNS = [
  'Alchemist',
  'Artisan',
  'Crafter',
  'Forger',
  'Keeper',
  'Mason',
  'Mystic',
  'Sage',
  'Scribe',
  'Seeker',
  'Shaper',
  'Smith',
  'Tinker',
  'Voyager',
  'Weaver',
];

function generateRandomCrafterName(): string {
  const adj = NAME_ADJECTIVES[crypto.randomInt(NAME_ADJECTIVES.length)];
  const noun = NAME_NOUNS[crypto.randomInt(NAME_NOUNS.length)];
  const num = String(crypto.randomInt(10, 100));
  return `${adj}${noun}${num}`;
}

const SEED_COMMUNITY_SHARES: CommunityShare[] = [
  {
    id: 'share-seed-1',
    elementName: 'Phoenix',
    emoji: '🐦‍🔥',
    category: 'Myth',
    title: 'Ember-Wing Sovereign',
    note: 'Forged by uniting open flame with a feathered traveler of the wind.',
    parents: ['Fire', 'Bird'],
    crafterName: 'AtelierMira',
    isFirstDiscovery: false,
    stars: 14,
    createdAt: '2026-11-29T18:20:00.000Z',
  },
  {
    id: 'share-seed-2',
    elementName: 'Obsidian',
    emoji: '🪨',
    category: 'Matter',
    title: 'Quenched Volcanic Glass',
    note: 'Cool molten earth instantly in fresh water for razor-sharp dark glass.',
    parents: ['Lava', 'Water'],
    crafterName: 'SorenCraft',
    isFirstDiscovery: false,
    stars: 9,
    createdAt: '2026-11-29T21:05:00.000Z',
  },
  {
    id: 'share-seed-3',
    elementName: 'Eclipse',
    emoji: '🌑',
    category: 'Cosmos',
    title: 'Twilight Alignment',
    note: 'Bring Sun and Moon together on the workbench to cast noon into shadow.',
    parents: ['Sun', 'Moon'],
    crafterName: 'LyraVance',
    isFirstDiscovery: false,
    stars: 19,
    createdAt: '2026-11-30T04:12:00.000Z',
  },
];

function createPrimordialDiscoveredMap(): UniverseRecord['discoveredElements'] {
  return {
    water: {
      name: 'Water',
      discoveryNumber: 1,
      discoveredBy: 'Origin',
      discoveredAt: '2026-01-01T00:00:00.000Z',
    },
    fire: {
      name: 'Fire',
      discoveryNumber: 2,
      discoveredBy: 'Origin',
      discoveredAt: '2026-01-01T00:00:00.000Z',
    },
    earth: {
      name: 'Earth',
      discoveryNumber: 3,
      discoveredBy: 'Origin',
      discoveredAt: '2026-01-01T00:00:00.000Z',
    },
    wind: {
      name: 'Wind',
      discoveryNumber: 4,
      discoveredBy: 'Origin',
      discoveredAt: '2026-01-01T00:00:00.000Z',
    },
  };
}

function buildElementsFromRecipes(
  recipes: Record<string, RecipeRecord>,
  discoveredElements: UniverseRecord['discoveredElements'],
): ElementItem[] {
  const byName = new Map<string, ElementItem>();
  for (const p of PRIMORDIAL_ELEMENTS) {
    byName.set(p.name.toLowerCase(), { ...p });
  }

  // Only include elements that exist in discoveredElements (or were explicitly created)
  const orderedRecipes = Object.values(recipes).sort(
    (a, b) => a.discoveryNumber - b.discoveryNumber,
  );
  for (const r of orderedRecipes) {
    const key = r.result.name.toLowerCase();
    if (!discoveredElements[key]) continue;
    if (!byName.has(key)) {
      const parentA = byName.get(r.ingredientA.toLowerCase());
      const parentB = byName.get(r.ingredientB.toLowerCase());
      byName.set(key, {
        id: `el-${key.replace(/[^a-z0-9]+/g, '-')}-${r.discoveryNumber}`,
        name: r.result.name,
        emoji: r.result.emoji,
        category: r.result.category,
        lore: r.result.lore,
        depth: Math.max(parentA?.depth ?? 0, parentB?.depth ?? 0) + 1,
        parents: [r.ingredientA, r.ingredientB],
        isFirstDiscovery: r.discoveredBy !== 'Origin',
        discoveredAt: r.discoveredAt,
        discoveredBy: r.discoveredBy,
      });
    }
  }

  return [...byName.values()];
}

function createGenesisUniverse(legacy?: LegacyStoreShape): UniverseRecord {
  const baseRecipes = buildSeedRecipeMap();
  const recipes = legacy?.recipes ? { ...baseRecipes, ...legacy.recipes } : baseRecipes;
  const discoveredElements = createPrimordialDiscoveredMap();

  let counter = 5;
  for (const recipe of Object.values(baseRecipes)) {
    const norm = recipe.result.name.toLowerCase();
    if (!discoveredElements[norm]) {
      discoveredElements[norm] = {
        name: recipe.result.name,
        discoveryNumber: counter++,
        discoveredBy: 'Origin',
        discoveredAt: recipe.discoveredAt,
      };
    }
  }

  if (legacy?.discoveredElements) {
    for (const [k, v] of Object.entries(legacy.discoveredElements)) {
      if (!discoveredElements[k]) {
        discoveredElements[k] = v;
      }
      if (typeof v.discoveryNumber === 'number' && v.discoveryNumber >= counter) {
        counter = v.discoveryNumber + 1;
      }
    }
  }

  const nextDiscoveryNumber =
    typeof legacy?.nextDiscoveryNumber === 'number'
      ? Math.max(legacy.nextDiscoveryNumber, counter)
      : counter;

  return {
    id: GENESIS_UNIVERSE_ID,
    name: 'Genesis',
    description: 'The origin universe with shared classic alchemy recipes and community discoveries.',
    createdBy: 'Origin',
    createdAt: '2026-01-01T00:00:00.000Z',
    elements: buildElementsFromRecipes(recipes, discoveredElements),
    recipes,
    discoveredElements,
    savedDiscoveries: Array.isArray(legacy?.savedDiscoveries) ? legacy.savedDiscoveries : [],
    communityShares:
      Array.isArray(legacy?.communityShares) && legacy.communityShares.length > 0
        ? legacy.communityShares
        : [...SEED_COMMUNITY_SHARES],
    recentGlobalDiscoveries: Array.isArray(legacy?.recentGlobalDiscoveries)
      ? legacy.recentGlobalDiscoveries
      : [],
    nextDiscoveryNumber,
  };
}

function createInitialStore(): StoreData {
  const genesis = createGenesisUniverse();
  return {
    defaultUniverseId: genesis.id,
    universes: {
      [genesis.id]: genesis,
    },
    sessions: {},
  };
}

class CatalystStore {
  private data: StoreData;
  private saveTimer: NodeJS.Timeout | null = null;

  constructor() {
    this.data = this.load();
  }

  private load(): StoreData {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(STORE_PATH)) {
        const raw = fs.readFileSync(STORE_PATH, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<StoreData> & LegacyStoreShape;

        if (parsed.universes && typeof parsed.universes === 'object') {
          const universes: Record<string, UniverseRecord> = {};
          for (const [id, u] of Object.entries(parsed.universes)) {
            if (!u || typeof u !== 'object') continue;
            const recipes = { ...buildSeedRecipeMap(), ...(u.recipes ?? {}) };
            const discoveredElements = {
              ...createPrimordialDiscoveredMap(),
              ...(u.discoveredElements ?? {}),
            };
            const elements =
              Array.isArray(u.elements) && u.elements.length > 0
                ? u.elements
                : buildElementsFromRecipes(recipes, discoveredElements);
            universes[id] = {
              id: u.id || id,
              name: u.name || 'Untitled Universe',
              description: u.description || '',
              createdBy: u.createdBy || 'Crafter',
              createdAt: u.createdAt || new Date().toISOString(),
              elements,
              recipes,
              discoveredElements,
              savedDiscoveries: Array.isArray(u.savedDiscoveries) ? u.savedDiscoveries : [],
              communityShares: Array.isArray(u.communityShares) ? u.communityShares : [],
              recentGlobalDiscoveries: Array.isArray(u.recentGlobalDiscoveries)
                ? u.recentGlobalDiscoveries
                : [],
              nextDiscoveryNumber:
                typeof u.nextDiscoveryNumber === 'number' ? u.nextDiscoveryNumber : 5,
            };
          }

          const sessions: Record<string, SessionUser> = {};
          if (isPlainObject(parsed.sessions)) {
            for (const [sid, rawSession] of Object.entries(parsed.sessions)) {
              if (UNSAFE_OBJECT_KEYS.has(sid) || !isPlainObject(rawSession)) continue;
              const crafterName =
                typeof rawSession.crafterName === 'string' && rawSession.crafterName.trim()
                  ? rawSession.crafterName.trim().slice(0, 32)
                  : generateRandomCrafterName();
              const createdAt = sanitizeIsoDate(rawSession.createdAt, new Date().toISOString());
              const updatedAt = sanitizeIsoDate(rawSession.updatedAt, createdAt);
              sessions[sid] = {
                id: typeof rawSession.id === 'string' && rawSession.id ? rawSession.id : sid,
                crafterName,
                createdAt,
                updatedAt,
              };
            }
          }

          if (Object.keys(universes).length > 0) {
            const defaultUniverseId =
              parsed.defaultUniverseId && universes[parsed.defaultUniverseId]
                ? parsed.defaultUniverseId
                : Object.keys(universes)[0];
            return { defaultUniverseId, universes, sessions };
          }
        }

        // Migrate legacy single-universe file
        const migratedGenesis = createGenesisUniverse(parsed);
        const migrated: StoreData = {
          defaultUniverseId: migratedGenesis.id,
          universes: {
            [migratedGenesis.id]: migratedGenesis,
          },
          sessions: {},
        };
        this.persistSync(migrated);
        return migrated;
      }
    } catch (err) {
      console.error('Failed to load store, initializing fresh store:', err);
    }

    const fresh = createInitialStore();
    this.persistSync(fresh);
    return fresh;
  }

  private persistSync(snapshot: StoreData): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tempPath = `${STORE_PATH}.tmp`;
      fs.writeFileSync(tempPath, JSON.stringify(snapshot, null, 2), 'utf-8');
      fs.renameSync(tempPath, STORE_PATH);
    } catch (err) {
      console.error('Failed to persist store:', err);
    }
  }

  private scheduleSave(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
    }
    this.saveTimer = setTimeout(() => {
      this.persistSync(this.data);
      this.saveTimer = null;
    }, 250);
  }

  public getDefaultUniverseId(): string {
    return this.data.defaultUniverseId;
  }

  public getSession(sessionId: string): SessionUser | null {
    if (!sessionId || UNSAFE_OBJECT_KEYS.has(sessionId)) {
      return null;
    }
    if (!Object.prototype.hasOwnProperty.call(this.data.sessions, sessionId)) {
      return null;
    }
    return this.data.sessions[sessionId] ?? null;
  }

  public createSession(): SessionUser {
    const id = crypto.randomBytes(24).toString('base64url');
    const now = new Date().toISOString();
    const session: SessionUser = {
      id,
      crafterName: generateRandomCrafterName(),
      createdAt: now,
      updatedAt: now,
    };

    const existingIds = Object.keys(this.data.sessions);
    if (existingIds.length >= 5000) {
      const oldest = existingIds
        .map((sid) => this.data.sessions[sid])
        .sort((a, b) => new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime())
        .slice(0, existingIds.length - 4500);
      for (const old of oldest) {
        delete this.data.sessions[old.id];
      }
    }

    this.data.sessions[id] = session;
    this.scheduleSave();
    return { ...session };
  }

  public updateSessionCrafterName(sessionId: string, rawName: string): SessionUser | null {
    const existing = this.getSession(sessionId);
    if (!existing) return null;
    const trimmed = rawName.trim().slice(0, 32);
    if (!trimmed) return null;
    existing.crafterName = trimmed;
    existing.updatedAt = new Date().toISOString();
    this.scheduleSave();
    return { ...existing };
  }

  public resolveUniverseId(requestedId?: string | null): string {
    if (requestedId && this.data.universes[requestedId]) {
      return requestedId;
    }
    return this.data.defaultUniverseId;
  }

  public getUniverseExact(universeId: string): UniverseRecord | null {
    if (!universeId || UNSAFE_OBJECT_KEYS.has(universeId)) {
      return null;
    }
    if (!Object.prototype.hasOwnProperty.call(this.data.universes, universeId)) {
      return null;
    }
    return this.data.universes[universeId] ?? null;
  }

  public getUniverse(universeId?: string | null): UniverseRecord {
    const id = this.resolveUniverseId(universeId);
    return this.data.universes[id];
  }

  public toUniverseSummary(u: UniverseRecord, onlineCrafters = 0): UniverseSummary {
    return {
      id: u.id,
      name: u.name,
      description: u.description,
      createdBy: u.createdBy,
      createdAt: u.createdAt,
      elementCount: u.elements.length,
      recipeCount: Object.keys(u.discoveredElements).length,
      shareCount: u.communityShares.length,
      onlineCrafters,
    };
  }

  public listUniverses(getOnlineCount?: (id: string) => number): UniverseSummary[] {
    return Object.values(this.data.universes)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((u) => this.toUniverseSummary(u, getOnlineCount ? getOnlineCount(u.id) : 0));
  }

  public createUniverse(input: {
    name: string;
    description: string;
    createdBy: string;
  }): UniverseRecord {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const record: UniverseRecord = {
      id,
      name: input.name.trim().slice(0, 48) || 'New Universe',
      description:
        input.description.trim().slice(0, 160) ||
        'A fresh crafting universe starting from the four primordial elements.',
      createdBy: input.createdBy.trim().slice(0, 32) || 'Crafter',
      createdAt: now,
      elements: PRIMORDIAL_ELEMENTS.map((p) => ({ ...p })),
      recipes: buildSeedRecipeMap(),
      discoveredElements: createPrimordialDiscoveredMap(),
      savedDiscoveries: [],
      communityShares: [],
      recentGlobalDiscoveries: [],
      nextDiscoveryNumber: 5,
    };
    this.data.universes[id] = record;
    this.scheduleSave();
    return record;
  }

  public exportUniverse(universeId: string): UniverseExportPayload | null {
    const u = this.getUniverseExact(universeId);
    if (!u) return null;
    const cloned = structuredClone(u);
    cloned.elements = cloned.elements.map((el) => ({
      ...el,
      imageUrl: el.imageUrl ?? '',
      videoUrl: el.videoUrl ?? '',
    }));
    cloned.savedDiscoveries = cloned.savedDiscoveries.map((item) => ({
      ...item,
      imageUrl: item.imageUrl ?? '',
      videoUrl: item.videoUrl ?? '',
    }));
    cloned.communityShares = cloned.communityShares.map((share) => ({
      ...share,
      imageUrl: share.imageUrl ?? '',
      videoUrl: share.videoUrl ?? '',
    }));
    return {
      format: 'catalyst-universe',
      version: 1,
      exportedAt: new Date().toISOString(),
      universe: cloned,
    };
  }

  public importUniverse(rawInput: unknown): UniverseRecord {
    if (!isPlainObject(rawInput)) {
      throw new Error('Uploaded file must contain a JSON object.');
    }

    const candidate = isPlainObject(rawInput.universe) ? rawInput.universe : rawInput;
    const rawName = typeof candidate.name === 'string' ? candidate.name.trim() : '';
    if (!rawName) {
      throw new Error('Universe JSON must include a valid non-empty "name".');
    }

    const hasElements = Array.isArray(candidate.elements);
    const hasRecipes = isPlainObject(candidate.recipes);
    if (!hasElements && !hasRecipes) {
      throw new Error('Universe JSON must include an "elements" array or "recipes" map.');
    }

    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const name = rawName.slice(0, 48);
    const description =
      typeof candidate.description === 'string' && candidate.description.trim()
        ? candidate.description.trim().slice(0, 160)
        : 'An imported crafting universe.';
    const createdBy =
      typeof candidate.createdBy === 'string' && candidate.createdBy.trim()
        ? candidate.createdBy.trim().slice(0, 32)
        : 'Crafter';
    const createdAt = sanitizeIsoDate(candidate.createdAt, now);

    // 1. Sanitize recipes (fall back to seed recipes only if omitted)
    const recipes: Record<string, RecipeRecord> = {};
    if (hasRecipes) {
      let recipeCount = 0;
      for (const [rawKey, rawRecipe] of Object.entries(
        candidate.recipes as Record<string, unknown>,
      )) {
        if (UNSAFE_OBJECT_KEYS.has(rawKey)) continue;
        if (recipeCount >= 10000) break;
        if (!isPlainObject(rawRecipe)) continue;

        const ingredientA =
          typeof rawRecipe.ingredientA === 'string' ? rawRecipe.ingredientA.trim().slice(0, 64) : '';
        const ingredientB =
          typeof rawRecipe.ingredientB === 'string' ? rawRecipe.ingredientB.trim().slice(0, 64) : '';
        if (!ingredientA || !ingredientB) continue;

        if (!isPlainObject(rawRecipe.result)) continue;
        const resultName =
          typeof rawRecipe.result.name === 'string' ? rawRecipe.result.name.trim().slice(0, 64) : '';
        if (!resultName) continue;

        const canonicalKey = canonicalRecipeKey(ingredientA, ingredientB);
        if (UNSAFE_OBJECT_KEYS.has(canonicalKey)) continue;

        const discoveryNumber =
          typeof rawRecipe.discoveryNumber === 'number' &&
          Number.isFinite(rawRecipe.discoveryNumber) &&
          rawRecipe.discoveryNumber >= 1
            ? Math.floor(rawRecipe.discoveryNumber)
            : recipeCount + 5;

        recipes[canonicalKey] = {
          key: canonicalKey,
          ingredientA,
          ingredientB,
          result: {
            name: resultName,
            emoji:
              typeof rawRecipe.result.emoji === 'string' && rawRecipe.result.emoji.trim()
                ? rawRecipe.result.emoji.trim().slice(0, 16)
                : '✨',
            category: sanitizeCategoryValue(rawRecipe.result.category),
            lore:
              typeof rawRecipe.result.lore === 'string'
                ? rawRecipe.result.lore.trim().slice(0, 240)
                : '',
          },
          discoveredBy:
            typeof rawRecipe.discoveredBy === 'string' && rawRecipe.discoveredBy.trim()
              ? rawRecipe.discoveredBy.trim().slice(0, 32)
              : createdBy,
          discoveredAt: sanitizeIsoDate(rawRecipe.discoveredAt, now),
          discoveryNumber,
        };
        recipeCount += 1;
      }
    } else {
      Object.assign(recipes, buildSeedRecipeMap());
    }

    // 2. Sanitize discoveredElements map
    const discoveredElements = createPrimordialDiscoveredMap();
    let highestDiscoveryNumber = 4;
    if (isPlainObject(candidate.discoveredElements)) {
      let discCount = 0;
      for (const [rawKey, rawMeta] of Object.entries(candidate.discoveredElements)) {
        if (UNSAFE_OBJECT_KEYS.has(rawKey)) continue;
        if (discCount >= 5000) break;
        if (!isPlainObject(rawMeta)) continue;
        const elName =
          typeof rawMeta.name === 'string' && rawMeta.name.trim()
            ? rawMeta.name.trim().slice(0, 64)
            : rawKey.trim().slice(0, 64);
        if (!elName) continue;
        const norm = elName.toLowerCase();
        if (UNSAFE_OBJECT_KEYS.has(norm)) continue;

        const discoveryNumber =
          typeof rawMeta.discoveryNumber === 'number' &&
          Number.isFinite(rawMeta.discoveryNumber) &&
          rawMeta.discoveryNumber >= 1
            ? Math.floor(rawMeta.discoveryNumber)
            : highestDiscoveryNumber + 1;
        highestDiscoveryNumber = Math.max(highestDiscoveryNumber, discoveryNumber);

        discoveredElements[norm] = {
          name: elName,
          discoveryNumber,
          discoveredBy:
            typeof rawMeta.discoveredBy === 'string' && rawMeta.discoveredBy.trim()
              ? rawMeta.discoveredBy.trim().slice(0, 32)
              : 'Crafter',
          discoveredAt: sanitizeIsoDate(rawMeta.discoveredAt, now),
        };
        discCount += 1;
      }
    }

    // 3. Sanitize elements list (always guaranteeing the 4 primordial elements)
    const elementsByLower = new Map<string, ElementItem>();
    for (const p of PRIMORDIAL_ELEMENTS) {
      elementsByLower.set(p.name.toLowerCase(), { ...p });
    }

    if (hasElements) {
      let elCount = 0;
      for (const rawEl of candidate.elements as unknown[]) {
        if (elCount >= 5000) break;
        if (!isPlainObject(rawEl)) continue;
        const elName = typeof rawEl.name === 'string' ? rawEl.name.trim().slice(0, 64) : '';
        if (!elName) continue;
        const lower = elName.toLowerCase();
        if (UNSAFE_OBJECT_KEYS.has(lower)) continue;

        const imageUrl = sanitizeSafeImageUrl(
          rawEl.imageUrl ?? rawEl.image_url ?? rawEl.imgUrl ?? rawEl.img ?? rawEl.image,
        );
        const videoUrl = sanitizeSafeVideoUrl(
          rawEl.videoUrl ?? rawEl.video_url ?? rawEl.vidUrl ?? rawEl.video,
        );
        const existingPrimordial = elementsByLower.get(lower);

        if (existingPrimordial && existingPrimordial.category === 'Primordial') {
          elementsByLower.set(lower, {
            ...existingPrimordial,
            ...(imageUrl ? { imageUrl } : {}),
            ...(videoUrl ? { videoUrl } : {}),
          });
          continue;
        }

        if (existingPrimordial) continue;

        const parents =
          Array.isArray(rawEl.parents) &&
          rawEl.parents.length === 2 &&
          typeof rawEl.parents[0] === 'string' &&
          typeof rawEl.parents[1] === 'string' &&
          rawEl.parents[0].trim() &&
          rawEl.parents[1].trim()
            ? ([
                rawEl.parents[0].trim().slice(0, 64),
                rawEl.parents[1].trim().slice(0, 64),
              ] as [string, string])
            : undefined;

        const depth =
          typeof rawEl.depth === 'number' && Number.isFinite(rawEl.depth) && rawEl.depth >= 0
            ? Math.min(999, Math.floor(rawEl.depth))
            : 1;

        const discoveryNumber = discoveredElements[lower]?.discoveryNumber ?? ++highestDiscoveryNumber;
        if (!discoveredElements[lower]) {
          discoveredElements[lower] = {
            name: elName,
            discoveryNumber,
            discoveredBy:
              typeof rawEl.discoveredBy === 'string' && rawEl.discoveredBy.trim()
                ? rawEl.discoveredBy.trim().slice(0, 32)
                : createdBy,
            discoveredAt: sanitizeIsoDate(rawEl.discoveredAt, now),
          };
        }

        const safeId =
          typeof rawEl.id === 'string' && rawEl.id.trim()
            ? rawEl.id.trim().slice(0, 96)
            : `el-${lower.replace(/[^a-z0-9]+/g, '-')}-${discoveryNumber}`;

        elementsByLower.set(lower, {
          id: safeId,
          name: elName,
          emoji:
            typeof rawEl.emoji === 'string' && rawEl.emoji.trim()
              ? rawEl.emoji.trim().slice(0, 16)
              : '✨',
          category: sanitizeCategoryValue(rawEl.category),
          lore: typeof rawEl.lore === 'string' ? rawEl.lore.trim().slice(0, 240) : '',
          depth,
          ...(parents ? { parents } : {}),
          ...(typeof rawEl.isFirstDiscovery === 'boolean'
            ? { isFirstDiscovery: rawEl.isFirstDiscovery }
            : {}),
          discoveredAt: sanitizeIsoDate(rawEl.discoveredAt, now),
          ...(typeof rawEl.discoveredBy === 'string' && rawEl.discoveredBy.trim()
            ? { discoveredBy: rawEl.discoveredBy.trim().slice(0, 32) }
            : {}),
          ...(imageUrl ? { imageUrl } : {}),
          ...(videoUrl ? { videoUrl } : {}),
        });
        elCount += 1;
      }
    }

    const elements =
      elementsByLower.size > PRIMORDIAL_ELEMENTS.length || hasElements
        ? [...elementsByLower.values()]
        : buildElementsFromRecipes(recipes, discoveredElements);

    for (const el of elements) {
      const lower = el.name.toLowerCase();
      if (UNSAFE_OBJECT_KEYS.has(lower)) continue;
      if (!discoveredElements[lower]) {
        const nextNum = ++highestDiscoveryNumber;
        discoveredElements[lower] = {
          name: el.name,
          discoveryNumber: nextNum,
          discoveredBy: el.discoveredBy || createdBy,
          discoveredAt: el.discoveredAt || now,
        };
      }
    }

    // 4. Sanitize savedDiscoveries
    const savedDiscoveries: SavedDiscovery[] = [];
    if (Array.isArray(candidate.savedDiscoveries)) {
      for (const rawSaved of candidate.savedDiscoveries.slice(0, 200)) {
        if (!isPlainObject(rawSaved)) continue;
        const elementName =
          typeof rawSaved.elementName === 'string' ? rawSaved.elementName.trim().slice(0, 48) : '';
        if (!elementName) continue;
        const imageUrl = sanitizeSafeImageUrl(
          rawSaved.imageUrl ??
            rawSaved.image_url ??
            rawSaved.imgUrl ??
            rawSaved.img ??
            rawSaved.image,
        );
        const videoUrl = sanitizeSafeVideoUrl(
          rawSaved.videoUrl ?? rawSaved.video_url ?? rawSaved.vidUrl ?? rawSaved.video,
        );
        const parents =
          Array.isArray(rawSaved.parents) &&
          rawSaved.parents.length === 2 &&
          typeof rawSaved.parents[0] === 'string' &&
          typeof rawSaved.parents[1] === 'string'
            ? ([
                rawSaved.parents[0].trim().slice(0, 64),
                rawSaved.parents[1].trim().slice(0, 64),
              ] as [string, string])
            : undefined;
        savedDiscoveries.push({
          id: `saved-${crypto.randomUUID()}`,
          elementName,
          emoji:
            typeof rawSaved.emoji === 'string' && rawSaved.emoji.trim()
              ? rawSaved.emoji.trim().slice(0, 8)
              : '✨',
          category: sanitizeCategoryValue(rawSaved.category),
          customTitle:
            typeof rawSaved.customTitle === 'string' && rawSaved.customTitle.trim()
              ? rawSaved.customTitle.trim().slice(0, 64)
              : elementName,
          note: typeof rawSaved.note === 'string' ? rawSaved.note.trim().slice(0, 240) : '',
          ...(parents ? { parents } : {}),
          crafterName:
            typeof rawSaved.crafterName === 'string' && rawSaved.crafterName.trim()
              ? rawSaved.crafterName.trim().slice(0, 32)
              : 'Anonymous',
          isFirstDiscovery: Boolean(rawSaved.isFirstDiscovery),
          createdAt: sanitizeIsoDate(rawSaved.createdAt, now),
          ...(imageUrl ? { imageUrl } : {}),
          ...(videoUrl ? { videoUrl } : {}),
        });
      }
    }

    // 5. Sanitize communityShares
    const communityShares: CommunityShare[] = [];
    if (Array.isArray(candidate.communityShares)) {
      for (const rawShare of candidate.communityShares.slice(0, 250)) {
        if (!isPlainObject(rawShare)) continue;
        const elementName =
          typeof rawShare.elementName === 'string' ? rawShare.elementName.trim().slice(0, 48) : '';
        if (!elementName) continue;
        const parents =
          Array.isArray(rawShare.parents) &&
          rawShare.parents.length === 2 &&
          typeof rawShare.parents[0] === 'string' &&
          typeof rawShare.parents[1] === 'string'
            ? ([
                rawShare.parents[0].trim().slice(0, 64),
                rawShare.parents[1].trim().slice(0, 64),
              ] as [string, string])
            : undefined;
        const shareImageUrl = sanitizeSafeImageUrl(
          rawShare.imageUrl ??
            rawShare.image_url ??
            rawShare.imgUrl ??
            rawShare.img ??
            rawShare.image,
        );
        const shareVideoUrl = sanitizeSafeVideoUrl(
          rawShare.videoUrl ?? rawShare.video_url ?? rawShare.vidUrl ?? rawShare.video,
        );
        const stars =
          typeof rawShare.stars === 'number' && Number.isFinite(rawShare.stars)
            ? Math.max(0, Math.min(1_000_000, Math.floor(rawShare.stars)))
            : 1;
        communityShares.push({
          id: `share-${crypto.randomUUID()}`,
          elementName,
          emoji:
            typeof rawShare.emoji === 'string' && rawShare.emoji.trim()
              ? rawShare.emoji.trim().slice(0, 8)
              : '✨',
          category: sanitizeCategoryValue(rawShare.category),
          title:
            typeof rawShare.title === 'string' && rawShare.title.trim()
              ? rawShare.title.trim().slice(0, 64)
              : elementName,
          note: typeof rawShare.note === 'string' ? rawShare.note.trim().slice(0, 240) : '',
          ...(parents ? { parents } : {}),
          crafterName:
            typeof rawShare.crafterName === 'string' && rawShare.crafterName.trim()
              ? rawShare.crafterName.trim().slice(0, 32)
              : 'Anonymous',
          isFirstDiscovery: Boolean(rawShare.isFirstDiscovery),
          stars,
          createdAt: sanitizeIsoDate(rawShare.createdAt, now),
          ...(shareImageUrl ? { imageUrl: shareImageUrl } : {}),
          ...(shareVideoUrl ? { videoUrl: shareVideoUrl } : {}),
        });
      }
    }

    // 6. Sanitize recentGlobalDiscoveries
    const recentGlobalDiscoveries: GlobalDiscoveryNotification[] = [];
    if (Array.isArray(candidate.recentGlobalDiscoveries)) {
      for (const rawNotif of candidate.recentGlobalDiscoveries.slice(0, 30)) {
        if (!isPlainObject(rawNotif)) continue;
        const elementName =
          typeof rawNotif.elementName === 'string' ? rawNotif.elementName.trim().slice(0, 64) : '';
        if (
          !elementName ||
          !Array.isArray(rawNotif.parents) ||
          rawNotif.parents.length !== 2 ||
          typeof rawNotif.parents[0] !== 'string' ||
          typeof rawNotif.parents[1] !== 'string'
        ) {
          continue;
        }
        const discoveryNumber =
          typeof rawNotif.discoveryNumber === 'number' &&
          Number.isFinite(rawNotif.discoveryNumber) &&
          rawNotif.discoveryNumber >= 1
            ? Math.floor(rawNotif.discoveryNumber)
            : highestDiscoveryNumber;
        recentGlobalDiscoveries.push({
          id: `global-${crypto.randomUUID()}`,
          elementName,
          emoji:
            typeof rawNotif.emoji === 'string' && rawNotif.emoji.trim()
              ? rawNotif.emoji.trim().slice(0, 16)
              : '✨',
          category: sanitizeCategoryValue(rawNotif.category),
          parents: [
            rawNotif.parents[0].trim().slice(0, 64),
            rawNotif.parents[1].trim().slice(0, 64),
          ],
          crafterName:
            typeof rawNotif.crafterName === 'string' && rawNotif.crafterName.trim()
              ? rawNotif.crafterName.trim().slice(0, 32)
              : 'Crafter',
          discoveryNumber,
          discoveredAt: sanitizeIsoDate(rawNotif.discoveredAt, now),
        });
      }
    }

    const candidateNext =
      typeof candidate.nextDiscoveryNumber === 'number' &&
      Number.isFinite(candidate.nextDiscoveryNumber)
        ? Math.floor(candidate.nextDiscoveryNumber)
        : 5;
    const nextDiscoveryNumber = Math.max(5, candidateNext, highestDiscoveryNumber + 1);

    const record: UniverseRecord = {
      id,
      name,
      description,
      createdBy,
      createdAt,
      elements,
      recipes,
      discoveredElements,
      savedDiscoveries,
      communityShares,
      recentGlobalDiscoveries,
      nextDiscoveryNumber,
    };

    this.data.universes[id] = record;
    this.scheduleSave();
    return record;
  }

  public getElements(universeId?: string | null): ElementItem[] {
    return this.getUniverse(universeId).elements;
  }

  public getRecipe(
    universeId: string | null | undefined,
    elementA: string,
    elementB: string,
  ): RecipeRecord | undefined {
    const u = this.getUniverse(universeId);
    const key = canonicalRecipeKey(elementA, elementB);
    return u.recipes[key];
  }

  public ensureElementUnlocked(
    universeId: string | null | undefined,
    params: {
      name: string;
      emoji: string;
      category: ElementCategory;
      lore: string;
      parents?: [string, string];
      discoveredBy: string;
    },
  ): {
    element: ElementItem;
    isFirstInUniverse: boolean;
    discoveryNumber: number;
    globalNotification?: GlobalDiscoveryNotification;
  } {
    const u = this.getUniverse(universeId);
    const normResult = params.name.trim().toLowerCase();
    const existingElement = u.elements.find((e) => e.name.toLowerCase() === normResult);
    const existingMeta = u.discoveredElements[normResult];

    if (existingElement && existingMeta) {
      return {
        element: existingElement,
        isFirstInUniverse: false,
        discoveryNumber: existingMeta.discoveryNumber,
      };
    }

    const now = new Date().toISOString();
    const isFirstInUniverse = !existingMeta;
    const discoveryNumber = existingMeta?.discoveryNumber ?? u.nextDiscoveryNumber++;

    if (!existingMeta) {
      u.discoveredElements[normResult] = {
        name: params.name,
        discoveryNumber,
        discoveredBy: params.discoveredBy,
        discoveredAt: now,
      };
    }

    const parentA = params.parents
      ? u.elements.find((e) => e.name.toLowerCase() === params.parents![0].toLowerCase())
      : undefined;
    const parentB = params.parents
      ? u.elements.find((e) => e.name.toLowerCase() === params.parents![1].toLowerCase())
      : undefined;

    const newElement: ElementItem = existingElement ?? {
      id: `el-${normResult.replace(/[^a-z0-9]+/g, '-')}-${discoveryNumber}`,
      name: params.name,
      emoji: params.emoji,
      category: params.category,
      lore: params.lore,
      depth: Math.max(parentA?.depth ?? 0, parentB?.depth ?? 0) + 1,
      parents: params.parents,
      isFirstDiscovery: isFirstInUniverse,
      discoveredAt: now,
      discoveredBy: params.discoveredBy,
    };

    if (!existingElement) {
      u.elements.push(newElement);
    }

    let globalNotification: GlobalDiscoveryNotification | undefined;
    if (isFirstInUniverse && params.parents) {
      globalNotification = {
        id: `global-${crypto.randomUUID()}`,
        elementName: params.name,
        emoji: params.emoji,
        category: params.category,
        parents: params.parents,
        crafterName: params.discoveredBy,
        discoveryNumber,
        discoveredAt: now,
      };
      u.recentGlobalDiscoveries.unshift(globalNotification);
      if (u.recentGlobalDiscoveries.length > 30) {
        u.recentGlobalDiscoveries = u.recentGlobalDiscoveries.slice(0, 30);
      }
    }

    this.scheduleSave();
    return {
      element: newElement,
      isFirstInUniverse,
      discoveryNumber,
      globalNotification,
    };
  }

  public recordRecipe(
    universeId: string | null | undefined,
    params: {
      ingredientA: string;
      ingredientB: string;
      result: {
        name: string;
        emoji: string;
        category: ElementCategory;
        lore: string;
      };
      discoveredBy: string;
    },
  ): {
    recipe: RecipeRecord;
    element: ElementItem;
    isNewElementToUniverse: boolean;
    isFirstGlobalDiscovery: boolean;
    globalNotification?: GlobalDiscoveryNotification;
  } {
    const u = this.getUniverse(universeId);
    const key = canonicalRecipeKey(params.ingredientA, params.ingredientB);
    const existingRecipe = u.recipes[key];

    const hadElementBefore = u.elements.some(
      (e) => e.name.toLowerCase() === (existingRecipe?.result.name ?? params.result.name).toLowerCase(),
    );

    if (existingRecipe) {
      const unlocked = this.ensureElementUnlocked(u.id, {
        name: existingRecipe.result.name,
        emoji: existingRecipe.result.emoji,
        category: existingRecipe.result.category,
        lore: existingRecipe.result.lore,
        parents: [params.ingredientA, params.ingredientB],
        discoveredBy: params.discoveredBy,
      });

      return {
        recipe: existingRecipe,
        element: unlocked.element,
        isNewElementToUniverse: !hadElementBefore,
        isFirstGlobalDiscovery: unlocked.isFirstInUniverse,
        globalNotification: unlocked.globalNotification,
      };
    }

    const unlocked = this.ensureElementUnlocked(u.id, {
      name: params.result.name,
      emoji: params.result.emoji,
      category: params.result.category,
      lore: params.result.lore,
      parents: [params.ingredientA, params.ingredientB],
      discoveredBy: params.discoveredBy,
    });

    const recipe: RecipeRecord = {
      key,
      ingredientA: params.ingredientA,
      ingredientB: params.ingredientB,
      result: params.result,
      discoveredBy: params.discoveredBy,
      discoveredAt: new Date().toISOString(),
      discoveryNumber: unlocked.discoveryNumber,
    };

    u.recipes[key] = recipe;
    this.scheduleSave();

    return {
      recipe,
      element: unlocked.element,
      isNewElementToUniverse: !hadElementBefore,
      isFirstGlobalDiscovery: unlocked.isFirstInUniverse,
      globalNotification: unlocked.globalNotification,
    };
  }

  public getStats(universeId?: string | null) {
    const u = this.getUniverse(universeId);
    return {
      totalGlobalRecipes: Object.keys(u.recipes).length,
      totalGlobalElements: u.elements.length,
    };
  }

  public getElementLineage(universeId: string | null | undefined, elementName: string): LineageNode {
    const u = this.getUniverse(universeId);
    const primordialMap = new Map(
      PRIMORDIAL_ELEMENTS.map((p) => [p.name.toLowerCase(), p]),
    );

    const recipes = Object.values(u.recipes).sort(
      (a, b) => a.discoveryNumber - b.discoveryNumber,
    );

    const depthMap = new Map<string, number>();
    const bestRecipeByResult = new Map<string, RecipeRecord>();
    const metaByName = new Map<string, { name: string; emoji: string; category: ElementCategory }>();

    for (const p of PRIMORDIAL_ELEMENTS) {
      const key = p.name.toLowerCase();
      depthMap.set(key, 0);
      metaByName.set(key, { name: p.name, emoji: p.emoji, category: p.category });
    }

    for (const el of u.elements) {
      const key = el.name.toLowerCase();
      if (!metaByName.has(key)) {
        metaByName.set(key, { name: el.name, emoji: el.emoji, category: el.category });
      }
    }

    for (const r of recipes) {
      const key = r.result.name.toLowerCase();
      if (!metaByName.has(key)) {
        metaByName.set(key, {
          name: r.result.name,
          emoji: r.result.emoji,
          category: r.result.category,
        });
      }
    }

    let changed = true;
    let passes = 0;
    while (changed && passes < 24) {
      changed = false;
      passes += 1;
      for (const r of recipes) {
        const dA = depthMap.get(r.ingredientA.toLowerCase());
        const dB = depthMap.get(r.ingredientB.toLowerCase());
        if (dA === undefined || dB === undefined) continue;
        const targetKey = r.result.name.toLowerCase();
        const nextDepth = Math.max(dA, dB) + 1;
        const currentDepth = depthMap.get(targetKey);
        if (currentDepth === undefined || nextDepth < currentDepth) {
          depthMap.set(targetKey, nextDepth);
          bestRecipeByResult.set(targetKey, r);
          changed = true;
        }
      }
    }

    for (const r of recipes) {
      const targetKey = r.result.name.toLowerCase();
      if (!bestRecipeByResult.has(targetKey)) {
        bestRecipeByResult.set(targetKey, r);
      }
    }

    const buildNode = (name: string, branchVisited: Set<string>, depth: number): LineageNode => {
      const lower = name.trim().toLowerCase();
      const primordial = primordialMap.get(lower);
      if (primordial) {
        return {
          name: primordial.name,
          emoji: primordial.emoji,
          category: primordial.category,
          isPrimordial: true,
        };
      }

      const meta = metaByName.get(lower) ?? {
        name: name.trim(),
        emoji: '✨',
        category: 'Concept' as ElementCategory,
      };

      const recipe = bestRecipeByResult.get(lower);
      if (!recipe || branchVisited.has(lower) || depth >= 10) {
        return {
          name: meta.name,
          emoji: meta.emoji,
          category: meta.category,
          isPrimordial: false,
        };
      }

      const nextVisited = new Set(branchVisited);
      nextVisited.add(lower);

      return {
        name: meta.name,
        emoji: meta.emoji,
        category: meta.category,
        isPrimordial: false,
        parents: [
          buildNode(recipe.ingredientA, nextVisited, depth + 1),
          buildNode(recipe.ingredientB, nextVisited, depth + 1),
        ],
      };
    };

    return buildNode(elementName, new Set<string>(), 0);
  }

  public getSavedDiscoveries(universeId?: string | null): SavedDiscovery[] {
    return this.getUniverse(universeId).savedDiscoveries;
  }

  public addSavedDiscovery(
    universeId: string | null | undefined,
    input: {
      elementName: string;
      emoji: string;
      category: ElementCategory;
      customTitle: string;
      note: string;
      parents?: [string, string];
      crafterName: string;
      isFirstDiscovery: boolean;
      imageUrl?: string;
      videoUrl?: string;
    },
  ): SavedDiscovery {
    const u = this.getUniverse(universeId);
    const entry: SavedDiscovery = {
      id: `saved-${crypto.randomUUID()}`,
      elementName: input.elementName.slice(0, 48),
      emoji: input.emoji.slice(0, 8) || '✨',
      category: input.category,
      customTitle: (input.customTitle || input.elementName).slice(0, 64),
      note: input.note.slice(0, 240),
      parents: input.parents,
      crafterName: input.crafterName.slice(0, 32) || 'Anonymous',
      isFirstDiscovery: Boolean(input.isFirstDiscovery),
      createdAt: new Date().toISOString(),
      ...(input.imageUrl ? { imageUrl: input.imageUrl } : {}),
      ...(input.videoUrl ? { videoUrl: input.videoUrl } : {}),
    };
    u.savedDiscoveries.unshift(entry);
    if (u.savedDiscoveries.length > 200) {
      u.savedDiscoveries = u.savedDiscoveries.slice(0, 200);
    }
    this.scheduleSave();
    return entry;
  }

  public updateElementImage(
    universeId: string | null | undefined,
    identifier: { id?: string; name?: string },
    imageUrl?: string,
  ): ElementItem | null {
    const u = this.getUniverse(universeId);
    const normName = identifier.name?.trim().toLowerCase();
    const target = u.elements.find(
      (el) =>
        (identifier.id && el.id === identifier.id) ||
        (normName && el.name.toLowerCase() === normName),
    );
    if (!target) return null;

    if (imageUrl) {
      target.imageUrl = imageUrl;
    } else {
      delete target.imageUrl;
    }
    this.scheduleSave();
    return target;
  }

  public updateElementVideo(
    universeId: string | null | undefined,
    identifier: { id?: string; name?: string },
    videoUrl?: string,
  ): ElementItem | null {
    const u = this.getUniverse(universeId);
    const normName = identifier.name?.trim().toLowerCase();
    const target = u.elements.find(
      (el) =>
        (identifier.id && el.id === identifier.id) ||
        (normName && el.name.toLowerCase() === normName),
    );
    if (!target) return null;

    if (videoUrl) {
      target.videoUrl = videoUrl;
    } else {
      delete target.videoUrl;
    }
    this.scheduleSave();
    return target;
  }

  public updateSavedImage(
    universeId: string | null | undefined,
    id: string,
    imageUrl?: string,
  ): SavedDiscovery | null {
    const u = this.getUniverse(universeId);
    const target = u.savedDiscoveries.find((item) => item.id === id);
    if (!target) return null;

    if (imageUrl) {
      target.imageUrl = imageUrl;
    } else {
      delete target.imageUrl;
    }
    this.scheduleSave();
    return target;
  }

  public updateSavedVideo(
    universeId: string | null | undefined,
    id: string,
    videoUrl?: string,
  ): SavedDiscovery | null {
    const u = this.getUniverse(universeId);
    const target = u.savedDiscoveries.find((item) => item.id === id);
    if (!target) return null;

    if (videoUrl) {
      target.videoUrl = videoUrl;
    } else {
      delete target.videoUrl;
    }
    this.scheduleSave();
    return target;
  }

  public deleteSavedDiscovery(universeId: string | null | undefined, id: string): boolean {
    const u = this.getUniverse(universeId);
    const before = u.savedDiscoveries.length;
    u.savedDiscoveries = u.savedDiscoveries.filter((item) => item.id !== id);
    if (u.savedDiscoveries.length !== before) {
      this.scheduleSave();
      return true;
    }
    return false;
  }

  public getCommunityShares(universeId?: string | null): CommunityShare[] {
    return this.getUniverse(universeId).communityShares;
  }

  public getRecentGlobalDiscoveries(universeId?: string | null): GlobalDiscoveryNotification[] {
    return this.getUniverse(universeId).recentGlobalDiscoveries;
  }

  public addCommunityShare(
    universeId: string | null | undefined,
    input: {
      elementName: string;
      emoji: string;
      category: ElementCategory;
      title: string;
      note: string;
      parents?: [string, string];
      crafterName: string;
      isFirstDiscovery: boolean;
      imageUrl?: string;
      videoUrl?: string;
    },
  ): CommunityShare {
    const u = this.getUniverse(universeId);
    const share: CommunityShare = {
      id: `share-${crypto.randomUUID()}`,
      elementName: input.elementName.slice(0, 48),
      emoji: input.emoji.slice(0, 8) || '✨',
      category: input.category,
      title: (input.title || input.elementName).slice(0, 64),
      note: input.note.slice(0, 240),
      parents: input.parents,
      crafterName: input.crafterName.slice(0, 32) || 'Anonymous',
      isFirstDiscovery: Boolean(input.isFirstDiscovery),
      stars: 1,
      createdAt: new Date().toISOString(),
      ...(input.imageUrl ? { imageUrl: input.imageUrl } : {}),
      ...(input.videoUrl ? { videoUrl: input.videoUrl } : {}),
    };
    u.communityShares.unshift(share);
    if (u.communityShares.length > 250) {
      u.communityShares = u.communityShares.slice(0, 250);
    }
    this.scheduleSave();
    return share;
  }

  public starCommunityShare(
    universeId: string | null | undefined,
    id: string,
    delta: 1 | -1,
  ): CommunityShare | null {
    const u = this.getUniverse(universeId);
    const item = u.communityShares.find((s) => s.id === id);
    if (!item) return null;
    item.stars = Math.max(0, item.stars + delta);
    this.scheduleSave();
    return item;
  }
}

export const store = new CatalystStore();
