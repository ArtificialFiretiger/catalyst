import { useCallback, useMemo, useState } from 'react';
import { CommunityView } from './components/CommunityView';
import { CreateUniverseModal } from './components/CreateUniverseModal';
import { EncyclopediaView } from './components/EncyclopediaView';
import { HowToPlayModal } from './components/HowToPlayModal';
import { SaveShareModal } from './components/SaveShareModal';
import { type ActiveTab, TopBar } from './components/TopBar';
import { UniversesView } from './components/UniversesView';
import { Workbench } from './components/Workbench';
import { useRealtimeSync } from './hooks/useRealtimeSync';
import type { CanvasNode, ElementItem, SavedDiscovery } from './types/game';

const STORAGE_STARS_KEY = 'catalyst_starred_shares_v1';

export default function App() {
  const {
    universeId,
    currentUniverse,
    universes,
    elements,
    setElements,
    savedDiscoveries,
    setSavedDiscoveries,
    communityShares,
    recentGlobalDiscoveries,
    onlineCrafters,
    totalGlobalRecipes,
    sessionCrafterName: crafterName,
    connected,
    switchUniverse,
    createUniverse,
    importUniverse,
    updateSessionCrafterName,
  } = useRealtimeSync();

  const [activeTab, setActiveTab] = useState<ActiveTab>('workbench');

  const [canvasNodesByUniverse, setCanvasNodesByUniverse] = useState<Record<string, CanvasNode[]>>(
    {},
  );
  const canvasNodes = useMemo(
    () => (universeId ? canvasNodesByUniverse[universeId] ?? [] : []),
    [canvasNodesByUniverse, universeId],
  );

  const setCanvasNodes = useCallback<React.Dispatch<React.SetStateAction<CanvasNode[]>>>(
    (updater) => {
      if (!universeId) return;
      setCanvasNodesByUniverse((prev) => {
        const current = prev[universeId] ?? [];
        const next = typeof updater === 'function' ? updater(current) : updater;
        return { ...prev, [universeId]: next };
      });
    },
    [universeId],
  );

  const [starredIds, setStarredIds] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_STARS_KEY);
      if (raw) {
        const arr = JSON.parse(raw) as string[];
        if (Array.isArray(arr)) return new Set(arr);
      }
    } catch {
      // Ignore
    }
    return new Set();
  });

  const [howToPlayOpen, setHowToPlayOpen] = useState(false);
  const [createUniverseOpen, setCreateUniverseOpen] = useState(false);
  const [encyclopediaFocus, setEncyclopediaFocus] = useState<{
    elementName: string;
    nonce: number;
  } | null>(null);
  const [saveModalState, setSaveModalState] = useState<{
    open: boolean;
    element: ElementItem | null;
    mode: 'save' | 'share' | 'both';
  }>({
    open: false,
    element: null,
    mode: 'both',
  });

  const handleChangeCrafterName = useCallback(
    (name: string) => {
      void updateSessionCrafterName(name);
    },
    [updateSessionCrafterName],
  );

  const handleElementDiscovered = useCallback(
    (el: ElementItem, isFirstGlobal: boolean) => {
      setElements((prev) => {
        const existing = prev.find((item) => item.name.toLowerCase() === el.name.toLowerCase());
        if (existing) {
          if (isFirstGlobal && !existing.isFirstDiscovery) {
            return prev.map((item) =>
              item.name.toLowerCase() === el.name.toLowerCase()
                ? { ...item, isFirstDiscovery: true }
                : item,
            );
          }
          return prev;
        }
        return [...prev, el];
      });
    },
    [setElements],
  );

  const addElementToBoard = useCallback(
    (el: ElementItem) => {
      setElements((prev) => {
        if (prev.some((item) => item.name.toLowerCase() === el.name.toLowerCase())) {
          return prev;
        }
        return [...prev, el];
      });

      const node: CanvasNode = {
        instanceId: `node-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        elementName: el.name,
        emoji: el.emoji,
        category: el.category,
        x: 180 + Math.random() * 240,
        y: 140 + Math.random() * 180,
        isNew: true,
        isFirstDiscovery: el.isFirstDiscovery,
      };
      setCanvasNodes((prev) => [...prev, node]);
    },
    [setCanvasNodes, setElements],
  );

  const sendElementToWorkbench = useCallback(
    (el: ElementItem) => {
      addElementToBoard(el);
      setActiveTab('workbench');
    },
    [addElementToBoard],
  );

  const handleOpenInEncyclopedia = useCallback((elementName: string) => {
    setEncyclopediaFocus({ elementName, nonce: Date.now() });
    setActiveTab('encyclopedia');
  }, []);

  const handleToggleStar = useCallback(
    async (id: string) => {
      const alreadyStarred = starredIds.has(id);
      const delta = alreadyStarred ? -1 : 1;

      setStarredIds((prev) => {
        const next = new Set(prev);
        if (alreadyStarred) {
          next.delete(id);
        } else {
          next.add(id);
        }
        try {
          localStorage.setItem(STORAGE_STARS_KEY, JSON.stringify([...next]));
        } catch {
          // Ignore
        }
        return next;
      });

      try {
        await fetch(`/api/community/${encodeURIComponent(id)}/star`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ universeId, delta }),
        });
      } catch (err) {
        console.error('Failed to star community share:', err);
      }
    },
    [starredIds, universeId],
  );

  const handleDeleteSaved = useCallback(
    async (id: string) => {
      setSavedDiscoveries((prev) => prev.filter((item) => item.id !== id));
      try {
        const query = universeId ? `?universeId=${encodeURIComponent(universeId)}` : '';
        await fetch(`/api/saved/${encodeURIComponent(id)}${query}`, { method: 'DELETE' });
      } catch (err) {
        console.error('Failed to delete saved discovery:', err);
      }
    },
    [setSavedDiscoveries, universeId],
  );

  const handleSaveShareSubmit = useCallback(
    async (payload: {
      element: ElementItem;
      title: string;
      note: string;
      crafterName: string;
      saveToVault: boolean;
      shareToCommunity: boolean;
    }) => {
      if (payload.crafterName && payload.crafterName !== crafterName) {
        await updateSessionCrafterName(payload.crafterName);
      }

      if (payload.saveToVault) {
        const res = await fetch('/api/saved', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            universeId,
            elementName: payload.element.name,
            emoji: payload.element.emoji,
            category: payload.element.category,
            customTitle: payload.title,
            note: payload.note,
            parents: payload.element.parents,
            crafterName: payload.crafterName,
            isFirstDiscovery: Boolean(payload.element.isFirstDiscovery),
            imageUrl: payload.element.imageUrl,
            videoUrl: payload.element.videoUrl,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to save discovery.');
        setSavedDiscoveries((prev) => [data.saved, ...prev]);
      }

      if (payload.shareToCommunity) {
        const res = await fetch('/api/community/share', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            universeId,
            elementName: payload.element.name,
            emoji: payload.element.emoji,
            category: payload.element.category,
            title: payload.title,
            note: payload.note,
            parents: payload.element.parents,
            crafterName: payload.crafterName,
            isFirstDiscovery: Boolean(payload.element.isFirstDiscovery),
            imageUrl: payload.element.imageUrl,
            videoUrl: payload.element.videoUrl,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to share to community.');
      }
    },
    [crafterName, setSavedDiscoveries, universeId, updateSessionCrafterName],
  );

  const handleJoinUniverse = useCallback(
    async (targetUniverseId: string) => {
      await switchUniverse(targetUniverseId);
      setActiveTab('workbench');
    },
    [switchUniverse],
  );

  const handleCreateUniverse = useCallback(
    async (input: {
      name: string;
      description: string;
      createdBy: string;
      joinImmediately: boolean;
    }) => {
      if (input.createdBy && input.createdBy !== crafterName) {
        await updateSessionCrafterName(input.createdBy);
      }
      await createUniverse(input);
      if (input.joinImmediately) {
        setActiveTab('workbench');
      }
    },
    [crafterName, createUniverse, updateSessionCrafterName],
  );

  const handleUpdateElementImage = useCallback(
    async (el: ElementItem, imageUrl: string) => {
      const res = await fetch(`/api/elements/${encodeURIComponent(el.id)}/image`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          universeId,
          elementName: el.name,
          imageUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update image URL.');
      }
      const updated = data.element as ElementItem;
      setElements((prev) =>
        prev.map((item) =>
          item.id === updated.id || item.name.toLowerCase() === updated.name.toLowerCase()
            ? updated
            : item,
        ),
      );
    },
    [setElements, universeId],
  );

  const handleUpdateSavedImage = useCallback(
    async (item: SavedDiscovery, imageUrl: string) => {
      const res = await fetch(`/api/saved/${encodeURIComponent(item.id)}/image`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          universeId,
          imageUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update image URL.');
      }
      const updated = data.saved as SavedDiscovery;
      setSavedDiscoveries((prev) =>
        prev.map((entry) => (entry.id === updated.id ? updated : entry)),
      );
    },
    [setSavedDiscoveries, universeId],
  );

  const handleUpdateElementVideo = useCallback(
    async (el: ElementItem, videoUrl: string) => {
      const res = await fetch(`/api/elements/${encodeURIComponent(el.id)}/video`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          universeId,
          elementName: el.name,
          videoUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update video URL.');
      }
      const updated = data.element as ElementItem;
      setElements((prev) =>
        prev.map((item) =>
          item.id === updated.id || item.name.toLowerCase() === updated.name.toLowerCase()
            ? updated
            : item,
        ),
      );
    },
    [setElements, universeId],
  );

  const handleUpdateSavedVideo = useCallback(
    async (item: SavedDiscovery, videoUrl: string) => {
      const res = await fetch(`/api/saved/${encodeURIComponent(item.id)}/video`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          universeId,
          videoUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update video URL.');
      }
      const updated = data.saved as SavedDiscovery;
      setSavedDiscoveries((prev) =>
        prev.map((entry) => (entry.id === updated.id ? updated : entry)),
      );
    },
    [setSavedDiscoveries, universeId],
  );

  const savedNames = useMemo(
    () => new Set(savedDiscoveries.map((s) => s.elementName.toLowerCase())),
    [savedDiscoveries],
  );

  const ownedElementNames = useMemo(
    () => new Set(elements.map((e) => e.name.toLowerCase())),
    [elements],
  );

  const activeUniverseName = currentUniverse?.name ?? 'Genesis';

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-slate-50 text-slate-900">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenHowToPlay={() => setHowToPlayOpen(true)}
        onOpenSaveShare={() =>
          setSaveModalState({
            open: true,
            element: elements[elements.length - 1] ?? null,
            mode: 'both',
          })
        }
      />

      {activeTab === 'workbench' && (
        <Workbench
          universeId={universeId}
          universeName={activeUniverseName}
          elements={elements}
          savedNames={savedNames}
          canvasNodes={canvasNodes}
          setCanvasNodes={setCanvasNodes}
          crafterName={crafterName}
          onChangeCrafterName={handleChangeCrafterName}
          onlineCrafters={onlineCrafters}
          wsConnected={connected}
          recentGlobalDiscoveries={recentGlobalDiscoveries}
          onElementDiscovered={handleElementDiscovered}
          onQuickSave={(el) =>
            setSaveModalState({ open: true, element: el, mode: 'save' })
          }
          onQuickShare={(el) =>
            setSaveModalState({ open: true, element: el, mode: 'share' })
          }
          onOpenEncyclopedia={handleOpenInEncyclopedia}
        />
      )}

      {activeTab === 'encyclopedia' && (
        <EncyclopediaView
          universeId={universeId}
          universeName={activeUniverseName}
          elements={elements}
          savedDiscoveries={savedDiscoveries}
          focusTarget={encyclopediaFocus}
          onSendToWorkbench={sendElementToWorkbench}
          onAddToBoard={addElementToBoard}
          onOpenSaveModal={(el) =>
            setSaveModalState({ open: true, element: el, mode: 'save' })
          }
          onOpenShareModal={(el) =>
            setSaveModalState({ open: true, element: el, mode: 'share' })
          }
          onDeleteSaved={handleDeleteSaved}
          onUpdateElementImage={handleUpdateElementImage}
          onUpdateSavedImage={handleUpdateSavedImage}
          onUpdateElementVideo={handleUpdateElementVideo}
          onUpdateSavedVideo={handleUpdateSavedVideo}
        />
      )}

      {activeTab === 'community' && (
        <CommunityView
          universeId={universeId}
          universeName={activeUniverseName}
          allElements={elements}
          communityShares={communityShares}
          recentGlobalDiscoveries={recentGlobalDiscoveries}
          onlineCrafters={onlineCrafters}
          totalGlobalRecipes={totalGlobalRecipes}
          wsConnected={connected}
          starredIds={starredIds}
          ownedElementNames={ownedElementNames}
          onToggleStar={handleToggleStar}
          onImportToWorkbench={sendElementToWorkbench}
          onOpenPublishModal={() =>
            setSaveModalState({
              open: true,
              element: elements[elements.length - 1] ?? null,
              mode: 'share',
            })
          }
        />
      )}

      {activeTab === 'universes' && (
        <UniversesView
          universes={universes}
          activeUniverseId={universeId}
          onJoinUniverse={handleJoinUniverse}
          onOpenWorkbench={() => setActiveTab('workbench')}
          onOpenCreateModal={() => setCreateUniverseOpen(true)}
          onImportUniverse={importUniverse}
        />
      )}

      <CreateUniverseModal
        open={createUniverseOpen}
        crafterName={crafterName}
        onClose={() => setCreateUniverseOpen(false)}
        onCreate={handleCreateUniverse}
      />

      <SaveShareModal
        open={saveModalState.open}
        elements={elements}
        initialElement={saveModalState.element}
        initialMode={saveModalState.mode}
        crafterName={crafterName}
        onClose={() => setSaveModalState((s) => ({ ...s, open: false }))}
        onSubmit={handleSaveShareSubmit}
      />

      <HowToPlayModal open={howToPlayOpen} onClose={() => setHowToPlayOpen(false)} />
    </div>
  );
}
