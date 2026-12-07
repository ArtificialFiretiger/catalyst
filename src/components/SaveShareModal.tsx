import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { ElementItem } from '../types/game';

interface SaveShareModalProps {
  open: boolean;
  elements: ElementItem[];
  initialElement: ElementItem | null;
  initialMode: 'save' | 'share' | 'both';
  crafterName: string;
  onClose: () => void;
  onSubmit: (payload: {
    element: ElementItem;
    title: string;
    note: string;
    crafterName: string;
    saveToVault: boolean;
    shareToCommunity: boolean;
  }) => Promise<void>;
}

export function SaveShareModal({
  open,
  elements,
  initialElement,
  initialMode,
  crafterName,
  onClose,
  onSubmit,
}: SaveShareModalProps) {
  const [selectedName, setSelectedName] = useState<string>('');
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [author, setAuthor] = useState(crafterName);
  const [saveToVault, setSaveToVault] = useState(true);
  const [shareToCommunity, setShareToCommunity] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    if (!wasOpenRef.current) {
      wasOpenRef.current = true;
      const defaultEl = initialElement ?? elements[elements.length - 1] ?? elements[0];
      setSelectedName(defaultEl?.name ?? '');
      setTitle(defaultEl?.name ?? '');
      setNote(defaultEl?.lore ?? '');
      setAuthor(crafterName);
      setSaveToVault(initialMode === 'save' || initialMode === 'both');
      setShareToCommunity(initialMode === 'share' || initialMode === 'both');
      setError(null);
    }
  }, [open, initialElement, initialMode, elements, crafterName]);

  if (!open) return null;

  const selectedElement =
    elements.find((e) => e.name === selectedName) ?? elements[0];

  const handleElementChange = (name: string) => {
    setSelectedName(name);
    const found = elements.find((e) => e.name === name);
    if (found) {
      setTitle(found.name);
      setNote(found.lore);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedElement) return;
    if (!saveToVault && !shareToCommunity) {
      setError('Select at least one destination (Save to Vault or Share to Community).');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        element: selectedElement,
        title: title.trim() || selectedElement.name,
        note: note.trim(),
        crafterName: author.trim() || crafterName || 'Crafter',
        saveToVault,
        shareToCommunity,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save discovery.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="save-share-title"
        className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h2 id="save-share-title" className="font-display text-lg font-semibold text-slate-900">
            Save &amp; Share Discovery
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="element-select" className="block text-xs font-semibold text-slate-700">
              Discovered Element
            </label>
            <select
              id="element-select"
              value={selectedName}
              onChange={(e) => handleElementChange(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {[...elements].reverse().map((el) => (
                <option key={el.id} value={el.name}>
                  {el.emoji} {el.name} ({el.category})
                </option>
              ))}
            </select>
            {selectedElement?.parents && (
              <p className="text-xs text-slate-500 font-mono">
                Recipe: {selectedElement.parents[0]} + {selectedElement.parents[1]}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="discovery-title" className="block text-xs font-semibold text-slate-700">
                Custom Showcase Title
              </label>
              <input
                id="discovery-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={64}
                placeholder="Name your creation..."
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="crafter-handle" className="block text-xs font-semibold text-slate-700">
                Crafter Name
              </label>
              <input
                id="crafter-handle"
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                maxLength={32}
                placeholder="Your handle"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="discovery-note" className="block text-xs font-semibold text-slate-700">
              Discovery Note
            </label>
            <textarea
              id="discovery-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              maxLength={240}
              placeholder="Add a note about how you discovered this or why it's interesting..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <label className="flex-1 flex items-center gap-2.5 p-3 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer">
              <input
                type="checkbox"
                checked={saveToVault}
                onChange={(e) => setSaveToVault(e.target.checked)}
                className="w-4 h-4 accent-blue-600 rounded"
              />
              <span className="text-xs font-medium text-slate-800">
                Save to Personal Vault
              </span>
            </label>

            <label className="flex-1 flex items-center gap-2.5 p-3 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer">
              <input
                type="checkbox"
                checked={shareToCommunity}
                onChange={(e) => setShareToCommunity(e.target.checked)}
                className="w-4 h-4 accent-blue-600 rounded"
              />
              <span className="text-xs font-medium text-slate-800">
                Share Live to Community
              </span>
            </label>
          </div>

          {error && <p className="text-xs text-red-600 font-medium">{error}</p>}

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !selectedElement}
              className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
            >
              {submitting ? 'Publishing...' : 'Confirm'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
