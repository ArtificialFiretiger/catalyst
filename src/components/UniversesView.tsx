import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Check, Copy, Download, Plus, Search, Upload, X } from 'lucide-react';
import type { UniverseSummary } from '../types/game';

interface UniversesViewProps {
  universes: UniverseSummary[];
  activeUniverseId: string;
  onJoinUniverse: (universeId: string) => void;
  onOpenWorkbench: () => void;
  onOpenCreateModal: () => void;
  onImportUniverse: (rawJson: unknown) => Promise<UniverseSummary>;
}

const MAX_IMPORT_BYTES = 4 * 1024 * 1024;

export function UniversesView({
  universes,
  activeUniverseId,
  onJoinUniverse,
  onOpenWorkbench,
  onOpenCreateModal,
  onImportUniverse,
}: UniversesViewProps) {
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importedUniverse, setImportedUniverse] = useState<UniverseSummary | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeUniverse = universes.find((u) => u.id === activeUniverseId);

  const filteredUniverses = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return universes;
    return universes.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.description.toLowerCase().includes(q) ||
        u.createdBy.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q),
    );
  }, [universes, search]);

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return '';
    }
  };

  const handleCopyUuid = (id: string) => {
    void navigator.clipboard?.writeText(id);
    setCopiedId(id);
    window.setTimeout(() => {
      setCopiedId((cur) => (cur === id ? null : cur));
    }, 1600);
  };

  const handleExportUniverse = async (u: UniverseSummary) => {
    setFeedbackError(null);
    setExportingId(u.id);
    try {
      const res = await fetch(`/api/universes/${encodeURIComponent(u.id)}/export`);
      if (!res.ok) {
        let message = 'Could not export universe.';
        try {
          const errBody = (await res.json()) as { error?: string };
          if (errBody?.error) message = errBody.error;
        } catch {
          // Ignore non-JSON error body
        }
        throw new Error(message);
      }

      const blob = await res.blob();
      const disposition = res.headers.get('Content-Disposition') || '';
      const filenameMatch = disposition.match(/filename="([^"]+)"/i);
      const slug =
        u.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '') || 'universe';
      const filename = filenameMatch?.[1] || `catalyst-universe-${slug}.json`;

      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'Could not export universe.');
    } finally {
      setExportingId((cur) => (cur === u.id ? null : cur));
    }
  };

  const handleImportButtonClick = () => {
    setFeedbackError(null);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setFeedbackError(null);
    setImportedUniverse(null);

    if (file.size > MAX_IMPORT_BYTES) {
      setFeedbackError('Universe JSON file must be 4 MB or smaller.');
      return;
    }

    setImporting(true);
    try {
      const text = await file.text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        throw new Error('Could not parse JSON file. Make sure it is valid JSON.');
      }
      const created = await onImportUniverse(parsed);
      setImportedUniverse(created);
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'Could not import universe JSON.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-6">
          <div className="space-y-1.5">
            <h1 className="font-display text-3xl font-bold text-slate-900 text-balance">
              Universes
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500 font-mono tabular-nums">
              <span>
                {universes.length} {universes.length === 1 ? 'universe' : 'universes'}
              </span>
              {activeUniverse && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-sans text-slate-700">
                    Active: <strong className="font-semibold">{activeUniverse.name}</strong>
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Import universe JSON file"
            />
            <button
              type="button"
              onClick={handleImportButtonClick}
              disabled={importing}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <Upload className="w-4 h-4" />
              <span>{importing ? 'Importing...' : 'Import JSON'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create Universe</span>
            </button>
          </div>
        </div>

        {/* Feedback banners */}
        {feedbackError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-4 py-3 text-sm"
          >
            <span>{feedbackError}</span>
            <button
              type="button"
              onClick={() => setFeedbackError(null)}
              className="p-1 text-rose-500 hover:text-rose-800 rounded cursor-pointer shrink-0"
              aria-label="Dismiss error"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {importedUniverse && (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-4 py-3 text-sm">
            <span>
              Imported <strong>{importedUniverse.name}</strong> ({importedUniverse.elementCount}{' '}
              ingredients, {importedUniverse.recipeCount} recipes).
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onJoinUniverse(importedUniverse.id)}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                Join Universe
              </button>
              <button
                type="button"
                onClick={() => setImportedUniverse(null)}
                className="p-1 text-emerald-600 hover:text-emerald-900 rounded cursor-pointer"
                aria-label="Dismiss notice"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Search */}
        <div className="flex items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search universes by name, creator, or UUID..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        {/* Gallery Grid */}
        {filteredUniverses.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-500">
            No universes match your search.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredUniverses.map((u) => {
              const isActive = u.id === activeUniverseId;
              const isCopied = copiedId === u.id;
              const isExporting = exportingId === u.id;
              return (
                <article
                  key={u.id}
                  className={`bg-white rounded-xl p-5 flex flex-col justify-between gap-4 border transition-colors ${
                    isActive
                      ? 'border-blue-600 ring-1 ring-blue-600/20'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="font-display text-lg font-semibold text-slate-900 truncate">
                        {u.name}
                      </h2>
                      {isActive && (
                        <span className="text-xs font-semibold text-emerald-700 shrink-0 pt-0.5">
                          Active
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      <span>by {u.createdBy}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDate(u.createdAt)}</span>
                      {typeof u.onlineCrafters === 'number' && u.onlineCrafters > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums text-emerald-700">
                            {u.onlineCrafters} live
                          </span>
                        </>
                      )}
                    </div>

                    <p className="text-sm text-slate-600 leading-relaxed">{u.description}</p>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="font-mono text-[11px] text-slate-400 truncate">
                        UUID: {u.id}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyUuid(u.id)}
                        className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer shrink-0"
                        title="Copy Universe UUID"
                        aria-label={`Copy UUID for ${u.name}`}
                      >
                        {isCopied ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>

                    <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-slate-500 pt-1">
                      <span>{u.elementCount} ingredients</span>
                      <span aria-hidden="true">·</span>
                      <span>{u.recipeCount} recipes</span>
                      <span aria-hidden="true">·</span>
                      <span>{u.shareCount} shares</span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
                    {isActive ? (
                      <button
                        type="button"
                        onClick={onOpenWorkbench}
                        className="flex-1 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Open Workbench
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onJoinUniverse(u.id)}
                        className="flex-1 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Join Universe
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleExportUniverse(u)}
                      disabled={isExporting}
                      title={`Export ${u.name} as JSON`}
                      aria-label={`Export ${u.name} as JSON`}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{isExporting ? 'Exporting...' : 'Export'}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
