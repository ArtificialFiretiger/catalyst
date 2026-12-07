import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Plus, X } from 'lucide-react';
import type { ElementItem, LineageNode } from '../types/game';
import { isSafeHttpUrl } from '../utils/url';
import { EmbeddedVideoPlayer } from './EmbeddedVideoPlayer';

interface ElementDetailsModalProps {
  open: boolean;
  universeId: string;
  element: ElementItem | null;
  allElements: ElementItem[];
  onClose: () => void;
  onSendToWorkbench: (el: ElementItem) => void;
}

interface SynthesisStep {
  step: number;
  leftName: string;
  leftEmoji: string;
  rightName: string;
  rightEmoji: string;
  resultName: string;
  resultEmoji: string;
}

function buildFallbackTree(
  el: ElementItem,
  byName: Map<string, ElementItem>,
  visited = new Set<string>(),
  depth = 0,
): LineageNode {
  const lower = el.name.toLowerCase();
  const isPrimordial = el.depth === 0 || el.category === 'Primordial';

  if (isPrimordial || !el.parents || visited.has(lower) || depth >= 10) {
    return {
      name: el.name,
      emoji: el.emoji,
      category: el.category,
      isPrimordial,
    };
  }

  const nextVisited = new Set(visited);
  nextVisited.add(lower);

  const resolveParent = (parentName: string): LineageNode => {
    const found = byName.get(parentName.toLowerCase());
    if (found) {
      return buildFallbackTree(found, byName, nextVisited, depth + 1);
    }
    return {
      name: parentName,
      emoji: '✨',
      category: 'Concept',
      isPrimordial: ['water', 'fire', 'earth', 'wind'].includes(parentName.toLowerCase()),
    };
  };

  return {
    name: el.name,
    emoji: el.emoji,
    category: el.category,
    isPrimordial: false,
    parents: [resolveParent(el.parents[0]), resolveParent(el.parents[1])],
  };
}

function extractSteps(root: LineageNode): SynthesisStep[] {
  const steps: SynthesisStep[] = [];
  const seenResults = new Set<string>();

  function walk(node: LineageNode) {
    if (!node.parents) return;
    const [left, right] = node.parents;
    walk(left);
    walk(right);

    const key = node.name.toLowerCase();
    if (!seenResults.has(key)) {
      seenResults.add(key);
      steps.push({
        step: steps.length + 1,
        leftName: left.name,
        leftEmoji: left.emoji,
        rightName: right.name,
        rightEmoji: right.emoji,
        resultName: node.name,
        resultEmoji: node.emoji,
      });
    }
  }

  walk(root);
  return steps;
}

function countTreeNodes(node: LineageNode): number {
  if (!node.parents) return 1;
  return 1 + countTreeNodes(node.parents[0]) + countTreeNodes(node.parents[1]);
}

interface TreeBranchProps {
  node: LineageNode;
  depth: number;
  isRoot?: boolean;
  onSpawnNode: (node: LineageNode) => void;
}

function TreeBranch({ node, depth, isRoot = false, onSpawnNode }: TreeBranchProps) {
  const [expanded, setExpanded] = useState(depth < 4);
  const hasParents = Boolean(node.parents && node.parents.length === 2);

  return (
    <div className="relative">
      <div className="flex items-center gap-2 py-1">
        {hasParents ? (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? `Collapse ${node.name}` : `Expand ${node.name}`}
            className="w-6 h-6 shrink-0 inline-flex items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:text-slate-900 hover:border-slate-300 transition-colors cursor-pointer"
          >
            {expanded ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" />
            )}
          </button>
        ) : (
          <span className="w-6 h-6 shrink-0 inline-flex items-center justify-center text-slate-300 font-mono text-xs">
            •
          </span>
        )}

        <div
          className={`flex-1 min-w-0 flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl border transition-colors ${
            isRoot
              ? 'bg-blue-50/70 border-blue-200'
              : node.isPrimordial
                ? 'bg-slate-50 border-slate-200'
                : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-lg leading-none shrink-0">{node.emoji}</span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-display font-semibold text-sm text-slate-900 truncate">
                  {node.name}
                </span>
                <span className="text-xs text-slate-500 truncate">
                  {node.isPrimordial ? 'Primordial' : node.category}
                </span>
              </div>
              {hasParents && node.parents && (
                <p className="text-xs font-mono text-slate-500 truncate">
                  {node.parents[0].emoji} {node.parents[0].name} + {node.parents[1].emoji}{' '}
                  {node.parents[1].name}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSpawnNode(node)}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title={`Add ${node.name} to workbench`}
          >
            <Plus className="w-3 h-3" />
            <span>Spawn</span>
          </button>
        </div>
      </div>

      {hasParents && expanded && node.parents && (
        <div className="ml-3 pl-5 border-l border-slate-200 space-y-1.5 my-1">
          <div className="relative">
            <span
              aria-hidden="true"
              className="absolute -left-5 top-5 w-4 h-px bg-slate-200"
            />
            <TreeBranch node={node.parents[0]} depth={depth + 1} onSpawnNode={onSpawnNode} />
          </div>

          <div className="pl-2 text-[11px] font-mono font-semibold text-slate-400 select-none">
            + combined with
          </div>

          <div className="relative">
            <span
              aria-hidden="true"
              className="absolute -left-5 top-5 w-4 h-px bg-slate-200"
            />
            <TreeBranch node={node.parents[1]} depth={depth + 1} onSpawnNode={onSpawnNode} />
          </div>
        </div>
      )}
    </div>
  );
}

export function ElementDetailsModal({
  open,
  universeId,
  element,
  allElements,
  onClose,
  onSendToWorkbench,
}: ElementDetailsModalProps) {
  const [tree, setTree] = useState<LineageNode | null>(null);
  const [loading, setLoading] = useState(false);
  const [viewTab, setViewTab] = useState<'tree' | 'steps'>('tree');
  const [imageFailed, setImageFailed] = useState(false);

  const elementsByName = useMemo(() => {
    const map = new Map<string, ElementItem>();
    for (const el of allElements) {
      map.set(el.name.toLowerCase(), el);
    }
    return map;
  }, [allElements]);

  useEffect(() => {
    if (!open || !element) {
      setTree(null);
      return;
    }

    let cancelled = false;
    const fallback = buildFallbackTree(element, elementsByName);
    setTree(fallback);
    setLoading(true);
    setViewTab('tree');
    setImageFailed(false);

    const query = universeId ? `?universeId=${encodeURIComponent(universeId)}` : '';
    fetch(`/api/lineage/${encodeURIComponent(element.name)}${query}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { tree?: LineageNode } | null) => {
        if (cancelled || !data?.tree) return;
        const serverCount = countTreeNodes(data.tree);
        const localCount = countTreeNodes(fallback);
        if (serverCount >= localCount) {
          setTree(data.tree);
        }
      })
      .catch(() => {
        // Keep local fallback tree
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, universeId, element, elementsByName]);

  if (!open || !element) return null;

  const steps = tree ? extractSteps(tree) : [];

  const handleSpawnNode = (node: LineageNode) => {
    const existing = elementsByName.get(node.name.toLowerCase());
    if (existing) {
      onSendToWorkbench(existing);
    } else {
      onSendToWorkbench({
        id: `lineage-${node.name.toLowerCase()}-${Date.now()}`,
        name: node.name,
        emoji: node.emoji,
        category: node.category,
        lore: `Spawned from the ${element.name} creation tree.`,
        depth: node.isPrimordial ? 0 : 1,
        discoveredAt: new Date().toISOString(),
      });
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="element-details-title"
        className="w-full max-w-2xl max-h-[86vh] bg-white border border-slate-200 rounded-xl shadow-lg flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-3xl leading-none shrink-0">{element.emoji}</span>
            <div className="min-w-0">
              <h2
                id="element-details-title"
                className="font-display text-xl font-bold text-slate-900 truncate"
              >
                {element.name}
              </h2>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 mt-0.5">
                <span>{element.category}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">Tier {element.depth}</span>
                {element.isFirstDiscovery && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-emerald-700">First Discovery</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {isSafeHttpUrl(element.imageUrl) && !imageFailed && (
            <div className="aspect-[16/9] w-full max-h-64 overflow-hidden rounded-lg bg-slate-100">
              <img
                src={element.imageUrl}
                alt={element.name}
                referrerPolicy="no-referrer"
                onError={() => setImageFailed(true)}
                className="w-full h-full object-cover"
              />
            </div>
          )}
          <EmbeddedVideoPlayer
            videoUrl={element.videoUrl}
            title={element.name}
            emoji={element.emoji}
            maxHeightClass="max-h-64"
            hideOnError
          />
          <p className="text-sm text-slate-600 leading-relaxed">{element.lore}</p>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Creation Tree
              </h3>
              <p className="text-xs text-slate-500">
                {steps.length === 0
                  ? 'Primordial origin element.'
                  : `${steps.length} synthesis ${steps.length === 1 ? 'step' : 'steps'} from origin elements`}
                {loading ? ' · Updating...' : ''}
              </p>
            </div>

            {steps.length > 0 && (
              <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg self-start">
                <button
                  type="button"
                  onClick={() => setViewTab('tree')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    viewTab === 'tree'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Tree View
                </button>
                <button
                  type="button"
                  onClick={() => setViewTab('steps')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    viewTab === 'steps'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Step-by-Step ({steps.length})
                </button>
              </div>
            )}
          </div>

          {tree && (
            viewTab === 'tree' ? (
              <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-4">
                <TreeBranch node={tree} depth={0} isRoot onSpawnNode={handleSpawnNode} />
              </div>
            ) : (
              <ol className="space-y-2">
                {steps.map((s) => (
                  <li
                    key={`${s.step}-${s.resultName}`}
                    className="flex items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
                        {String(s.step).padStart(2, '0')}
                      </span>
                      <span className="truncate text-slate-700">
                        {s.leftEmoji} {s.leftName}{' '}
                        <span className="text-slate-400 font-mono">+</span> {s.rightEmoji}{' '}
                        {s.rightName}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 font-display font-semibold text-slate-900 shrink-0">
                      <span className="text-slate-400 font-mono font-normal">→</span>
                      <span>{s.resultEmoji}</span>
                      <span>{s.resultName}</span>
                    </div>
                  </li>
                ))}
              </ol>
            )
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              onSendToWorkbench(element);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Use on Board</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
