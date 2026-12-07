import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CommunityShare,
  ElementItem,
  GlobalDiscoveryNotification,
  SavedDiscovery,
  ServerWsEvent,
  UniverseSummary,
} from '../types/game';

const STORAGE_UNIVERSE_KEY = 'catalyst_active_universe_v1';

interface BootstrapPayload {
  universeId: string;
  universe: UniverseSummary;
  session?: {
    crafterName: string;
  };
  elements: ElementItem[];
  savedDiscoveries: SavedDiscovery[];
  communityShares: CommunityShare[];
  recentGlobalDiscoveries: GlobalDiscoveryNotification[];
  universes: UniverseSummary[];
  onlineCrafters: number;
  totalGlobalRecipes: number;
  totalGlobalElements: number;
}

export function useRealtimeSync() {
  const [universeId, setUniverseId] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_UNIVERSE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [currentUniverse, setCurrentUniverse] = useState<UniverseSummary | null>(null);
  const [universes, setUniverses] = useState<UniverseSummary[]>([]);
  const [elements, setElements] = useState<ElementItem[]>([]);
  const [savedDiscoveries, setSavedDiscoveries] = useState<SavedDiscovery[]>([]);
  const [communityShares, setCommunityShares] = useState<CommunityShare[]>([]);
  const [recentGlobalDiscoveries, setRecentGlobalDiscoveries] = useState<GlobalDiscoveryNotification[]>([]);
  const [onlineCrafters, setOnlineCrafters] = useState<number>(1);
  const [totalGlobalRecipes, setTotalGlobalRecipes] = useState<number>(0);
  const [sessionCrafterName, setSessionCrafterName] = useState<string>('Crafter');
  const [connected, setConnected] = useState<boolean>(false);
  const [bootstrapped, setBootstrapped] = useState<boolean>(false);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const attemptRef = useRef<number>(0);
  const mountedRef = useRef<boolean>(true);
  const activeUniverseRef = useRef<string>(universeId);
  activeUniverseRef.current = universeId;

  const applyBootstrap = useCallback((data: BootstrapPayload) => {
    setUniverseId(data.universeId);
    activeUniverseRef.current = data.universeId;
    try {
      localStorage.setItem(STORAGE_UNIVERSE_KEY, data.universeId);
    } catch {
      // Ignore storage errors
    }
    setCurrentUniverse(data.universe);
    setUniverses(data.universes ?? []);
    setElements(data.elements ?? []);
    setSavedDiscoveries(data.savedDiscoveries ?? []);
    setCommunityShares(data.communityShares ?? []);
    setRecentGlobalDiscoveries(data.recentGlobalDiscoveries ?? []);
    setOnlineCrafters(Math.max(1, data.onlineCrafters ?? 1));
    setTotalGlobalRecipes(data.totalGlobalRecipes ?? 0);
    if (data.session?.crafterName) {
      setSessionCrafterName(data.session.crafterName);
    }
    setBootstrapped(true);
  }, []);

  const fetchBootstrap = useCallback(
    async (targetUniverseId?: string) => {
      try {
        const query = targetUniverseId
          ? `?universeId=${encodeURIComponent(targetUniverseId)}`
          : '';
        const res = await fetch(`/api/bootstrap${query}`, { credentials: 'include' });
        if (!res.ok) return;
        const data = (await res.json()) as BootstrapPayload;
        if (!mountedRef.current) return;
        applyBootstrap(data);
      } catch (err) {
        console.error('Bootstrap fetch error:', err);
        if (mountedRef.current) {
          setBootstrapped(true);
        }
      }
    },
    [applyBootstrap],
  );

  const switchUniverse = useCallback(
    async (targetUniverseId: string) => {
      setUniverseId(targetUniverseId);
      activeUniverseRef.current = targetUniverseId;
      try {
        localStorage.setItem(STORAGE_UNIVERSE_KEY, targetUniverseId);
      } catch {
        // Ignore
      }

      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({ type: 'universe:join', universeId: targetUniverseId }),
        );
      }
      await fetchBootstrap(targetUniverseId);
    },
    [fetchBootstrap],
  );

  const createUniverse = useCallback(
    async (input: {
      name: string;
      description: string;
      createdBy: string;
      joinImmediately?: boolean;
    }): Promise<UniverseSummary> => {
      const res = await fetch('/api/universes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: input.name,
          description: input.description,
          createdBy: input.createdBy,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not create universe.');
      }
      const created = data.universe as UniverseSummary;
      setUniverses((prev) => {
        if (prev.some((u) => u.id === created.id)) return prev;
        return [created, ...prev];
      });
      if (input.joinImmediately) {
        await switchUniverse(created.id);
      }
      return created;
    },
    [switchUniverse],
  );

  const importUniverse = useCallback(async (rawJson: unknown): Promise<UniverseSummary> => {
    const res = await fetch('/api/universes/import', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify(rawJson),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Could not import universe JSON.');
    }
    const imported = data.universe as UniverseSummary;
    setUniverses((prev) => {
      if (prev.some((u) => u.id === imported.id)) return prev;
      return [imported, ...prev];
    });
    return imported;
  }, []);

  const updateSessionCrafterName = useCallback(
    async (rawName: string): Promise<string> => {
      const trimmed = rawName.trim().slice(0, 32);
      if (!trimmed) return sessionCrafterName;
      setSessionCrafterName(trimmed);
      try {
        const res = await fetch('/api/session', {
          method: 'PATCH',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: JSON.stringify({ crafterName: trimmed }),
        });
        if (res.ok) {
          const data = (await res.json()) as { session?: { crafterName?: string } };
          if (data.session?.crafterName) {
            setSessionCrafterName(data.session.crafterName);
            return data.session.crafterName;
          }
        }
      } catch (err) {
        console.error('Failed to update session crafter name:', err);
      }
      return trimmed;
    },
    [sessionCrafterName],
  );

  useEffect(() => {
    mountedRef.current = true;
    void fetchBootstrap(activeUniverseRef.current || undefined);

    function connectWs() {
      if (!mountedRef.current) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const query = activeUniverseRef.current
        ? `?universeId=${encodeURIComponent(activeUniverseRef.current)}`
        : '';
      const url = `${protocol}//${window.location.host}/ws${query}`;

      try {
        const ws = new WebSocket(url);
        wsRef.current = ws;

        ws.onopen = () => {
          if (!mountedRef.current) return;
          attemptRef.current = 0;
          setConnected(true);
        };

        ws.onmessage = (event) => {
          if (!mountedRef.current) return;
          try {
            const parsed = JSON.parse(event.data as string) as ServerWsEvent;
            switch (parsed.type) {
              case 'init': {
                if (
                  activeUniverseRef.current &&
                  parsed.payload.universeId !== activeUniverseRef.current
                ) {
                  // Ignore stale init if client already switched
                  break;
                }
                setUniverseId(parsed.payload.universeId);
                activeUniverseRef.current = parsed.payload.universeId;
                setCurrentUniverse(parsed.payload.universe);
                setUniverses(parsed.payload.universes);
                setElements(parsed.payload.elements);
                setSavedDiscoveries(parsed.payload.savedDiscoveries);
                setCommunityShares(parsed.payload.communityShares);
                setRecentGlobalDiscoveries(parsed.payload.recentGlobalDiscoveries);
                setOnlineCrafters(Math.max(1, parsed.payload.onlineCrafters));
                setTotalGlobalRecipes(parsed.payload.totalGlobalRecipes);
                setBootstrapped(true);
                break;
              }
              case 'presence:update': {
                if (parsed.payload.universeId === activeUniverseRef.current) {
                  setOnlineCrafters(Math.max(1, parsed.payload.onlineCrafters));
                }
                setUniverses((prev) =>
                  prev.map((u) =>
                    u.id === parsed.payload.universeId
                      ? { ...u, onlineCrafters: parsed.payload.onlineCrafters }
                      : u,
                  ),
                );
                break;
              }
              case 'element:discovered': {
                if (parsed.payload.universeId !== activeUniverseRef.current) break;
                const incoming = parsed.payload.element;
                setElements((prev) => {
                  if (prev.some((e) => e.name.toLowerCase() === incoming.name.toLowerCase())) {
                    return prev;
                  }
                  return [...prev, incoming];
                });
                break;
              }
              case 'community:shared': {
                if (parsed.payload.universeId !== activeUniverseRef.current) break;
                const incoming = parsed.payload.share;
                setCommunityShares((prev) => {
                  if (prev.some((item) => item.id === incoming.id)) {
                    return prev;
                  }
                  return [incoming, ...prev];
                });
                break;
              }
              case 'community:starred': {
                if (parsed.payload.universeId !== activeUniverseRef.current) break;
                const { id, stars } = parsed.payload;
                setCommunityShares((prev) =>
                  prev.map((item) => (item.id === id ? { ...item, stars } : item)),
                );
                break;
              }
              case 'discovery:global': {
                if (parsed.payload.universeId !== activeUniverseRef.current) break;
                const incoming = parsed.payload.notification;
                setTotalGlobalRecipes((c) => c + 1);
                setRecentGlobalDiscoveries((prev) => {
                  if (prev.some((d) => d.id === incoming.id)) {
                    return prev;
                  }
                  return [incoming, ...prev].slice(0, 30);
                });
                break;
              }
              case 'universe:created': {
                const created = parsed.payload;
                setUniverses((prev) => {
                  if (prev.some((u) => u.id === created.id)) return prev;
                  return [created, ...prev];
                });
                break;
              }
              case 'universe:stats': {
                const updated = parsed.payload;
                setUniverses((prev) =>
                  prev.map((u) => (u.id === updated.id ? { ...u, ...updated } : u)),
                );
                if (updated.id === activeUniverseRef.current) {
                  setCurrentUniverse((prev) => (prev ? { ...prev, ...updated } : updated));
                }
                break;
              }
              case 'element:updated': {
                if (parsed.payload.universeId !== activeUniverseRef.current) break;
                const updatedEl = parsed.payload.element;
                setElements((prev) =>
                  prev.map((el) =>
                    el.id === updatedEl.id ||
                    el.name.toLowerCase() === updatedEl.name.toLowerCase()
                      ? updatedEl
                      : el,
                  ),
                );
                break;
              }
              case 'saved:updated': {
                if (parsed.payload.universeId !== activeUniverseRef.current) break;
                const updatedSaved = parsed.payload.saved;
                setSavedDiscoveries((prev) =>
                  prev.map((item) => (item.id === updatedSaved.id ? updatedSaved : item)),
                );
                break;
              }
            }
          } catch (err) {
            console.error('WebSocket message parse error:', err);
          }
        };

        ws.onclose = () => {
          if (!mountedRef.current) return;
          setConnected(false);
          const delay = Math.min(10000, 1000 * Math.pow(1.6, attemptRef.current));
          attemptRef.current += 1;
          reconnectTimerRef.current = window.setTimeout(connectWs, delay);
        };

        ws.onerror = () => {
          ws.close();
        };
      } catch {
        setConnected(false);
      }
    }

    connectWs();

    return () => {
      mountedRef.current = false;
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      wsRef.current?.close();
    };
  }, [fetchBootstrap]);

  return {
    universeId,
    currentUniverse,
    universes,
    elements,
    setElements,
    savedDiscoveries,
    setSavedDiscoveries,
    communityShares,
    setCommunityShares,
    recentGlobalDiscoveries,
    onlineCrafters,
    totalGlobalRecipes,
    setTotalGlobalRecipes,
    sessionCrafterName,
    connected,
    bootstrapped,
    switchUniverse,
    createUniverse,
    importUniverse,
    updateSessionCrafterName,
  };
}
