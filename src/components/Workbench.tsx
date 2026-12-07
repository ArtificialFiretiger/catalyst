import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Bookmark,
  Check,
  Copy,
  RotateCcw,
  Search,
  Share2,
  Trash2,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { CanvasNode, ElementItem, GlobalDiscoveryNotification } from '../types/game';
import { buildImagePrompt, copyTextToClipboard } from '../utils/prompt';
import { soundFx } from '../utils/sound';

interface ReactionBanner {
  id: string;
  ingredientA: string;
  ingredientB: string;
  result: ElementItem;
  isNewToPlayer: boolean;
  isFirstGlobal: boolean;
  discoveryNumber: number;
}

interface WorkbenchProps {
  universeId: string;
  universeName: string;
  elements: ElementItem[];
  savedNames: Set<string>;
  canvasNodes: CanvasNode[];
  setCanvasNodes: React.Dispatch<React.SetStateAction<CanvasNode[]>>;
  crafterName: string;
  onChangeCrafterName: (name: string) => void;
  onlineCrafters: number;
  wsConnected: boolean;
  recentGlobalDiscoveries: GlobalDiscoveryNotification[];
  onElementDiscovered: (el: ElementItem, isFirstGlobal: boolean) => void;
  onQuickSave: (el: ElementItem) => void;
  onQuickShare: (el: ElementItem) => void;
  onOpenEncyclopedia: (elementName: string) => void;
}

type SidebarFilter = 'all' | 'firsts' | 'saved';
type SidebarSort = 'recent' | 'alpha';

const COMBINE_RADIUS_PX = 82;

export function Workbench({
  universeId,
  universeName,
  elements,
  savedNames,
  canvasNodes,
  setCanvasNodes,
  crafterName,
  onChangeCrafterName,
  onlineCrafters,
  wsConnected,
  recentGlobalDiscoveries,
  onElementDiscovered,
  onQuickSave,
  onQuickShare,
  onOpenEncyclopedia,
}: WorkbenchProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sidebarFilter, setSidebarFilter] = useState<SidebarFilter>('all');
  const [sidebarSort, setSidebarSort] = useState<SidebarSort>('recent');
  const [muted, setMuted] = useState(soundFx.muted);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(crafterName);

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [hoverTargetId, setHoverTargetId] = useState<string | null>(null);
  const [overTrash, setOverTrash] = useState(false);
  const [reactionBanner, setReactionBanner] = useState<ReactionBanner | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [undoStack, setUndoStack] = useState<CanvasNode[][]>([]);
  const [sidebarOpenMobile, setSidebarOpenMobile] = useState(true);
  const [copiedNodeId, setCopiedNodeId] = useState<string | null>(null);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const trashRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    instanceId: string;
    startPointerX: number;
    startPointerY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  const nodesRef = useRef(canvasNodes);
  nodesRef.current = canvasNodes;

  const elementsByName = useMemo(() => {
    const map = new Map<string, ElementItem>();
    for (const el of elements) {
      map.set(el.name.toLowerCase(), el);
    }
    return map;
  }, [elements]);

  const filteredElements = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = elements.filter((el) => {
      if (q && !el.name.toLowerCase().includes(q) && !el.category.toLowerCase().includes(q)) {
        return false;
      }
      if (sidebarFilter === 'firsts' && !el.isFirstDiscovery) return false;
      if (sidebarFilter === 'saved' && !savedNames.has(el.name.toLowerCase())) return false;
      return true;
    });

    if (sidebarSort === 'alpha') {
      list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    } else {
      list = [...list].sort(
        (a, b) => new Date(b.discoveredAt).getTime() - new Date(a.discoveredAt).getTime(),
      );
    }
    return list;
  }, [elements, searchQuery, sidebarFilter, sidebarSort, savedNames]);

  const firstDiscoveryCount = useMemo(
    () => elements.filter((el) => el.isFirstDiscovery).length,
    [elements],
  );

  const pushUndo = useCallback((snapshot: CanvasNode[]) => {
    setUndoStack((prev) => [snapshot, ...prev].slice(0, 15));
  }, []);

  const spawnElement = useCallback(
    (el: ElementItem, clientX?: number, clientY?: number): string => {
      const rect = canvasRef.current?.getBoundingClientRect();
      let x = 220;
      let y = 180;
      if (rect) {
        if (typeof clientX === 'number' && typeof clientY === 'number') {
          x = Math.max(24, Math.min(rect.width - 210, clientX - rect.left - 80));
          y = Math.max(24, Math.min(rect.height - 96, clientY - rect.top - 32));
        } else {
          const jitterX = (Math.random() - 0.5) * 180;
          const jitterY = (Math.random() - 0.5) * 140;
          x = Math.max(24, Math.min(rect.width - 210, rect.width / 2 - 90 + jitterX));
          y = Math.max(24, Math.min(rect.height - 96, rect.height / 2 - 32 + jitterY));
        }
      }

      const instanceId = `node-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const newNode: CanvasNode = {
        instanceId,
        elementName: el.name,
        emoji: el.emoji,
        category: el.category,
        x,
        y,
        isNew: true,
        isFirstDiscovery: el.isFirstDiscovery,
      };
      setCanvasNodes((prev) => [...prev, newNode]);
      soundFx.playSpawn();
      return instanceId;
    },
    [setCanvasNodes],
  );

  const findOverlapTarget = useCallback(
    (draggedId: string, x: number, y: number): string | null => {
      let bestId: string | null = null;
      let bestDist = COMBINE_RADIUS_PX;

      for (const node of nodesRef.current) {
        if (node.instanceId === draggedId || node.isCombining) continue;
        const dx = node.x - x;
        const dy = node.y - y;
        const dist = Math.hypot(dx, dy);
        if (dist < bestDist) {
          bestDist = dist;
          bestId = node.instanceId;
        }
      }
      return bestId;
    },
    [],
  );

  const isPointerOverTrash = useCallback((clientX: number, clientY: number): boolean => {
    const trashEl = trashRef.current;
    if (!trashEl) return false;
    const rect = trashEl.getBoundingClientRect();
    return (
      clientX >= rect.left - 12 &&
      clientX <= rect.right + 12 &&
      clientY >= rect.top - 12 &&
      clientY <= rect.bottom + 12
    );
  }, []);

  const performCombine = useCallback(
    async (draggedNode: CanvasNode, targetNode: CanvasNode) => {
      setErrorMsg(null);
      const snapshot = nodesRef.current;
      pushUndo(snapshot);

      const spawnX = (draggedNode.x + targetNode.x) / 2;
      const spawnY = (draggedNode.y + targetNode.y) / 2;

      setCanvasNodes((prev) =>
        prev
          .filter((n) => n.instanceId !== draggedNode.instanceId)
          .map((n) =>
            n.instanceId === targetNode.instanceId
              ? { ...n, x: spawnX, y: spawnY, isCombining: true }
              : n,
          ),
      );

      try {
        const res = await fetch('/api/combine', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            universeId,
            elementA: draggedNode.elementName,
            elementB: targetNode.elementName,
            crafterName,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Could not combine elements.');
        }

        const existingEl = elementsByName.get(String(data.result.name).toLowerCase());
        const parentDepthA = elementsByName.get(draggedNode.elementName.toLowerCase())?.depth ?? 0;
        const parentDepthB = elementsByName.get(targetNode.elementName.toLowerCase())?.depth ?? 0;

        const forgedItem: ElementItem = {
          id: existingEl?.id ?? `el-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: data.result.name,
          emoji: data.result.emoji,
          category: data.result.category,
          lore: data.result.lore,
          depth: Math.max(parentDepthA, parentDepthB) + 1,
          parents: [draggedNode.elementName, targetNode.elementName],
          isFirstDiscovery: Boolean(data.isFirstGlobalDiscovery || existingEl?.isFirstDiscovery),
          discoveredAt: new Date().toISOString(),
          discoveredBy: crafterName,
        };

        const isNewToPlayer = !existingEl;
        onElementDiscovered(forgedItem, Boolean(data.isFirstGlobalDiscovery));

        if (data.isFirstGlobalDiscovery) {
          soundFx.playFirstGlobal();
        } else {
          soundFx.playCombine(isNewToPlayer);
        }

        setCanvasNodes((prev) =>
          prev.map((n) =>
            n.instanceId === targetNode.instanceId
              ? {
                  ...n,
                  elementName: forgedItem.name,
                  emoji: forgedItem.emoji,
                  category: forgedItem.category,
                  isCombining: false,
                  isNew: true,
                  isFirstDiscovery: forgedItem.isFirstDiscovery,
                }
              : n,
          ),
        );

        setReactionBanner({
          id: `${Date.now()}`,
          ingredientA: draggedNode.elementName,
          ingredientB: targetNode.elementName,
          result: forgedItem,
          isNewToPlayer,
          isFirstGlobal: Boolean(data.isFirstGlobalDiscovery),
          discoveryNumber: data.discoveryNumber ?? 0,
        });
      } catch (err) {
        soundFx.playError();
        setErrorMsg(err instanceof Error ? err.message : 'Combination failed.');
        setCanvasNodes(snapshot);
      }
    },
    [universeId, crafterName, elementsByName, onElementDiscovered, pushUndo, setCanvasNodes],
  );

  useEffect(() => {
    function handlePointerMove(e: PointerEvent) {
      const drag = dragStateRef.current;
      if (!drag) return;

      const dx = e.clientX - drag.startPointerX;
      const dy = e.clientY - drag.startPointerY;
      if (!drag.moved && Math.hypot(dx, dy) > 3) {
        drag.moved = true;
      }

      const rect = canvasRef.current?.getBoundingClientRect();
      const maxX = rect ? Math.max(8, rect.width - 200) : 1200;
      const maxY = rect ? Math.max(8, rect.height - 84) : 800;

      const nextX = Math.max(8, Math.min(maxX, drag.origX + dx));
      const nextY = Math.max(8, Math.min(maxY, drag.origY + dy));

      setCanvasNodes((prev) =>
        prev.map((n) => (n.instanceId === drag.instanceId ? { ...n, x: nextX, y: nextY } : n)),
      );

      const targetId = findOverlapTarget(drag.instanceId, nextX, nextY);
      setHoverTargetId(targetId);
      setOverTrash(isPointerOverTrash(e.clientX, e.clientY));
    }

    function handlePointerUp(e: PointerEvent) {
      const drag = dragStateRef.current;
      if (!drag) return;

      dragStateRef.current = null;
      const draggedNode = nodesRef.current.find((n) => n.instanceId === drag.instanceId);

      setDraggingId(null);
      setHoverTargetId(null);
      setOverTrash(false);

      if (!draggedNode) return;

      if (isPointerOverTrash(e.clientX, e.clientY)) {
        pushUndo(nodesRef.current);
        setCanvasNodes((prev) => prev.filter((n) => n.instanceId !== draggedNode.instanceId));
        soundFx.playRemove();
        return;
      }

      const targetId = findOverlapTarget(draggedNode.instanceId, draggedNode.x, draggedNode.y);
      if (targetId) {
        const targetNode = nodesRef.current.find((n) => n.instanceId === targetId);
        if (targetNode) {
          void performCombine(draggedNode, targetNode);
        }
      }
    }

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [findOverlapTarget, isPointerOverTrash, performCombine, pushUndo, setCanvasNodes]);

  const handleNodePointerDown = (e: React.PointerEvent, node: CanvasNode) => {
    if (e.button === 2 || node.isCombining) return;
    e.preventDefault();
    e.stopPropagation();

    soundFx.playPickup();
    setDraggingId(node.instanceId);
    dragStateRef.current = {
      instanceId: node.instanceId,
      startPointerX: e.clientX,
      startPointerY: e.clientY,
      origX: node.x,
      origY: node.y,
      moved: false,
    };

    // Bring dragged node to front
    setCanvasNodes((prev) => {
      const target = prev.find((n) => n.instanceId === node.instanceId);
      if (!target) return prev;
      return [...prev.filter((n) => n.instanceId !== node.instanceId), target];
    });
  };

  const handleLibraryPointerDown = (e: React.PointerEvent, el: ElementItem) => {
    if (e.button !== 0) return;
    const startX = e.clientX;
    const startY = e.clientY;
    let spawnedId: string | null = null;

    const onMove = (moveEvt: PointerEvent) => {
      const dist = Math.hypot(moveEvt.clientX - startX, moveEvt.clientY - startY);
      if (!spawnedId && dist > 10) {
        const rect = canvasRef.current?.getBoundingClientRect();
        if (rect && moveEvt.clientX >= rect.left) {
          spawnedId = spawnElement(el, moveEvt.clientX, moveEvt.clientY);
          const created = nodesRef.current.find((n) => n.instanceId === spawnedId);
          setDraggingId(spawnedId);
          dragStateRef.current = {
            instanceId: spawnedId,
            startPointerX: moveEvt.clientX,
            startPointerY: moveEvt.clientY,
            origX: created?.x ?? moveEvt.clientX - rect.left - 60,
            origY: created?.y ?? moveEvt.clientY - rect.top - 22,
            moved: true,
          };
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
        }
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleDuplicateNode = (node: CanvasNode) => {
    if (node.isCombining) return;
    const rect = canvasRef.current?.getBoundingClientRect();
    const maxX = rect ? rect.width - 140 : 1000;
    const nextX = Math.min(maxX, node.x + 28);
    const nextY = node.y + 24;
    const copy: CanvasNode = {
      ...node,
      instanceId: `node-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      x: nextX,
      y: nextY,
      isNew: true,
    };
    setCanvasNodes((prev) => [...prev, copy]);
    soundFx.playSpawn();
  };

  const handleRemoveNode = (instanceId: string) => {
    pushUndo(canvasNodes);
    setCanvasNodes((prev) => prev.filter((n) => n.instanceId !== instanceId));
    soundFx.playRemove();
  };

  const handleClearCanvas = () => {
    if (canvasNodes.length === 0) return;
    pushUndo(canvasNodes);
    setCanvasNodes([]);
    soundFx.playRemove();
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const [latest, ...rest] = undoStack;
    setCanvasNodes(latest);
    setUndoStack(rest);
    soundFx.playSpawn();
  };

  const toggleMute = () => {
    soundFx.muted = !muted;
    setMuted(soundFx.muted);
  };

  const saveCrafterName = () => {
    const trimmed = nameDraft.trim().slice(0, 24) || 'Crafter';
    onChangeCrafterName(trimmed);
    setNameDraft(trimmed);
    setEditingName(false);
  };

  const handleCopyNodePrompt = useCallback(
    (node: CanvasNode) => {
      const meta = elementsByName.get(node.elementName.toLowerCase());
      const prompt = buildImagePrompt({
        name: node.elementName,
        category: meta?.category ?? node.category,
        lore: meta?.lore,
        parents: meta?.parents,
      });
      void copyTextToClipboard(prompt).then(() => {
        setCopiedNodeId(node.instanceId);
        window.setTimeout(() => {
          setCopiedNodeId((cur) => (cur === node.instanceId ? null : cur));
        }, 1500);
      });
    },
    [elementsByName],
  );

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden bg-slate-50">
      {/* Element Library Sidebar */}
      <aside
        className={`${
          sidebarOpenMobile ? 'h-64 lg:h-auto' : 'h-12 lg:h-auto'
        } lg:w-80 xl:w-88 shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col transition-all z-20`}
      >
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="font-display text-sm font-semibold text-slate-900 whitespace-nowrap">
              Element Library
            </h2>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {elements.length}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpenMobile((v) => !v)}
            className="lg:hidden text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap cursor-pointer"
          >
            {sidebarOpenMobile ? 'Collapse' : 'Expand'}
          </button>
        </div>

        <div className={`${sidebarOpenMobile ? 'flex' : 'hidden lg:flex'} flex-col flex-1 min-h-0`}>
          {/* Search & Filter Controls */}
          <div className="p-3 border-b border-slate-100 space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search elements or categories..."
                className="w-full pl-9 pr-8 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
                {(['all', 'firsts', 'saved'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setSidebarFilter(tab)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      sidebarFilter === tab
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab === 'all' ? 'All' : tab === 'firsts' ? 'Firsts' : 'Saved'}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setSidebarSort((s) => (s === 'recent' ? 'alpha' : 'recent'))}
                className="px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap cursor-pointer"
                title="Toggle sort order"
              >
                {sidebarSort === 'recent' ? 'Newest' : 'A–Z'}
              </button>
            </div>
          </div>

          {/* Element Tiles Grid */}
          <div className="flex-1 overflow-y-auto p-3">
            {filteredElements.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500">
                No elements match this filter.
              </div>
            ) : (
              <div className="flex flex-wrap gap-2 content-start">
                {filteredElements.map((el) => (
                  <button
                    key={el.id}
                    type="button"
                    onClick={() => spawnElement(el)}
                    onPointerDown={(e) => handleLibraryPointerDown(e, el)}
                    title={`${el.name} (${el.category}) — Click or drag onto workbench`}
                    className={`group inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg border transition-all select-none cursor-grab active:cursor-grabbing hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                      el.isFirstDiscovery
                        ? 'bg-emerald-50/70 border-emerald-200 text-slate-900 hover:border-emerald-400'
                        : 'bg-white border-slate-200 text-slate-800 hover:border-slate-300 hover:shadow-sm'
                    }`}
                  >
                    <span className="text-base leading-none">{el.emoji}</span>
                    <span className="truncate max-w-[140px]">{el.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Crafter Profile & Quiet Stats Footer */}
          <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2 text-xs text-slate-600">
            {editingName ? (
              <div className="flex items-center gap-1.5 w-full">
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') saveCrafterName();
                    if (e.key === 'Escape') setEditingName(false);
                  }}
                  maxLength={24}
                  autoFocus
                  className="flex-1 min-w-0 px-2 py-1 text-xs bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <button
                  type="button"
                  onClick={saveCrafterName}
                  className="px-2.5 py-1 text-xs font-semibold text-white bg-blue-600 rounded hover:bg-blue-700 cursor-pointer"
                >
                  Save
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setNameDraft(crafterName);
                    setEditingName(true);
                  }}
                  className="inline-flex items-center gap-1.5 text-slate-700 hover:text-slate-900 font-medium truncate cursor-pointer"
                  title="Edit your crafter display name"
                >
                  <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{crafterName}</span>
                </button>
                <div className="flex items-center gap-2 font-mono tabular-nums text-slate-500 shrink-0">
                  <span>{firstDiscoveryCount} firsts</span>
                </div>
              </>
            )}
          </div>
        </div>
      </aside>

      {/* Main Interactive Workbench Canvas */}
      <section className="relative flex-1 min-h-0 overflow-hidden workbench-grid select-none">
        {/* Top-Left Live Discovery Stream Ticker (Unboxed quiet text) */}
        <div className="pointer-events-none absolute top-3 left-4 right-4 flex items-start justify-between gap-4 z-10">
          <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 bg-white/85 backdrop-blur-sm border border-slate-200 px-3 py-1.5 rounded-lg">
            <span
              className={`w-2 h-2 rounded-full ${
                wsConnected ? 'bg-emerald-500' : 'bg-slate-300'
              }`}
            />
            <span className="font-semibold text-slate-900 truncate max-w-[140px]">
              {universeName}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-slate-700">
              {onlineCrafters} {onlineCrafters === 1 ? 'crafter' : 'crafters'} live
            </span>
            {recentGlobalDiscoveries[0] && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate max-w-xs text-slate-600">
                  Latest first: {recentGlobalDiscoveries[0].emoji}{' '}
                  <strong className="font-semibold text-slate-900">
                    {recentGlobalDiscoveries[0].elementName}
                  </strong>{' '}
                  by {recentGlobalDiscoveries[0].crafterName}
                </span>
              </>
            )}
          </div>

          <div className="ml-auto flex items-center gap-2 text-xs font-mono tabular-nums text-slate-500 bg-white/85 backdrop-blur-sm border border-slate-200 px-3 py-1.5 rounded-lg">
            <span>{canvasNodes.length} on board</span>
          </div>
        </div>

        {/* Reaction Result Banner */}
        {reactionBanner && (
          <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20 max-w-md w-[calc(100%-2rem)] bg-white border border-slate-200 shadow-sm rounded-xl px-4 py-3 flex items-center justify-between gap-3 animate-pop-in">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500 mb-0.5">
                <span className="truncate">
                  {reactionBanner.ingredientA} + {reactionBanner.ingredientB}
                </span>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    reactionBanner.isFirstGlobal
                      ? 'font-semibold text-emerald-700'
                      : reactionBanner.isNewToPlayer
                        ? 'font-semibold text-blue-700'
                        : 'text-slate-500'
                  }
                >
                  {reactionBanner.isFirstGlobal
                    ? `First Global Discovery #${reactionBanner.discoveryNumber}`
                    : reactionBanner.isNewToPlayer
                      ? 'New Discovery'
                      : 'Known Recipe'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-lg leading-none">{reactionBanner.result.emoji}</span>
                <span className="font-display font-semibold text-slate-900 truncate">
                  {reactionBanner.result.name}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onQuickSave(reactionBanner.result)}
                className="p-2 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                title="Save discovery"
                aria-label="Save discovery"
              >
                <Bookmark className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onQuickShare(reactionBanner.result)}
                className="p-2 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                title="Share to community"
                aria-label="Share to community"
              >
                <Share2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setReactionBanner(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                aria-label="Dismiss"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Error Toast */}
        {errorMsg && (
          <div className="absolute top-14 right-4 z-30 max-w-sm bg-white border border-red-200 rounded-xl px-4 py-3 shadow-sm flex items-start gap-3">
            <div className="text-xs text-red-700 flex-1">
              <p className="font-semibold">Synthesis error</p>
              <p className="mt-0.5 text-red-600">{errorMsg}</p>
            </div>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label="Close error"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Canvas Play Field */}
        <div ref={canvasRef} className="w-full h-full relative">
          {canvasNodes.length === 0 && (
            <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center pointer-events-none">
              <div className="max-w-sm space-y-2">
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  Drop elements to combine
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Click or drag items from the library onto the board. Overlap any two elements to
                  discover new creations, then save and share them live.
                </p>
              </div>
            </div>
          )}

          {canvasNodes.map((node) => {
            const isDragging = draggingId === node.instanceId;
            const isTarget = hoverTargetId === node.instanceId;
            const isCopied = copiedNodeId === node.instanceId;
            return (
              <div
                key={node.instanceId}
                onPointerDown={(e) => handleNodePointerDown(e, node)}
                onDoubleClick={() => handleDuplicateNode(node)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  handleRemoveNode(node.instanceId);
                }}
                style={{
                  transform: `translate3d(${node.x}px, ${node.y}px, 0)`,
                }}
                className={`group absolute top-0 left-0 flex flex-col gap-1.5 px-3.5 py-2.5 rounded-xl border bg-white text-slate-900 font-medium text-sm transition-shadow touch-none ${
                  node.isCombining
                    ? 'border-blue-600 ring-2 ring-blue-600/20 cursor-wait opacity-85'
                    : isDragging
                      ? 'border-blue-600 shadow-md scale-[1.03] cursor-grabbing z-30'
                      : isTarget
                        ? 'border-blue-600 ring-2 ring-blue-600 bg-blue-50 scale-[1.04] z-20'
                        : node.isFirstDiscovery
                          ? 'border-emerald-300 shadow-sm hover:border-emerald-400 cursor-grab'
                          : 'border-slate-200 shadow-sm hover:border-slate-300 cursor-grab'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-lg leading-none shrink-0">{node.emoji}</span>
                    <span className="whitespace-nowrap">
                      {node.isCombining ? 'Combining...' : node.elementName}
                    </span>
                  </div>
                  {!node.isCombining && (
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onDoubleClick={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveNode(node.instanceId);
                      }}
                      aria-label={`Remove ${node.elementName}`}
                      className="p-0.5 text-slate-400 hover:text-slate-700 rounded transition-colors cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {!node.isCombining && (
                  <div className="pt-1.5 border-t border-slate-100 flex items-center gap-2.5">
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onDoubleClick={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCopyNodePrompt(node);
                      }}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded transition-colors whitespace-nowrap cursor-pointer"
                      title={`Copy image prompt for ${node.elementName}`}
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600" />
                          <span className="text-emerald-700">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy Prompt</span>
                        </>
                      )}
                    </button>
                    <a
                      href="#encyclopedia"
                      onPointerDown={(e) => e.stopPropagation()}
                      onDoubleClick={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onOpenEncyclopedia(node.elementName);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:text-blue-700 hover:underline whitespace-nowrap cursor-pointer"
                      title={`View ${node.elementName} in Encyclopedia`}
                    >
                      <BookOpen className="w-3 h-3" />
                      <span>Encyclopedia</span>
                    </a>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Bottom Docked Workbench Toolbar */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 bg-white border border-slate-200 shadow-sm rounded-xl px-3 py-2">
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            title="Undo last removal or combine"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Undo</span>
          </button>

          <div
            ref={trashRef}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              overTrash
                ? 'bg-red-50 text-red-700 ring-2 ring-red-500'
                : 'text-slate-600 hover:bg-slate-100 cursor-pointer'
            }`}
            onClick={handleClearCanvas}
            title="Click to clear board or drag an element here to remove"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{overTrash ? 'Drop to Remove' : 'Clear Board'}</span>
          </div>

          <div className="w-px h-4 bg-slate-200" aria-hidden="true" />

          <button
            type="button"
            onClick={toggleMute}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            title={muted ? 'Unmute sound effects' : 'Mute sound effects'}
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span>{muted ? 'Muted' : 'Sound'}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
