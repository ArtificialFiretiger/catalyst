import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';

interface CreateUniverseModalProps {
  open: boolean;
  crafterName: string;
  onClose: () => void;
  onCreate: (input: {
    name: string;
    description: string;
    createdBy: string;
    joinImmediately: boolean;
  }) => Promise<void>;
}

export function CreateUniverseModal({
  open,
  crafterName,
  onClose,
  onCreate,
}: CreateUniverseModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [createdBy, setCreatedBy] = useState(crafterName);
  const [joinImmediately, setJoinImmediately] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName('');
    setDescription('');
    setCreatedBy(crafterName);
    setJoinImmediately(true);
    setError(null);
  }, [open, crafterName]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter a name for the universe.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onCreate({
        name: trimmed,
        description: description.trim(),
        createdBy: createdBy.trim() || 'Crafter',
        joinImmediately,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create universe.');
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
        aria-labelledby="create-universe-title"
        className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h2 id="create-universe-title" className="font-display text-lg font-semibold text-slate-900">
            Create a New Universe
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
          <p className="text-sm text-slate-600 leading-relaxed">
            A unique UUID will be assigned and this universe will be added to the gallery with its
            own Encyclopedia, Community feed, and shared ingredient library.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="universe-name" className="block text-xs font-semibold text-slate-700">
                Universe Name
              </label>
              <input
                id="universe-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={48}
                placeholder="e.g. Solar Workshop"
                autoFocus
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="universe-creator" className="block text-xs font-semibold text-slate-700">
                Creator Name
              </label>
              <input
                id="universe-creator"
                type="text"
                value={createdBy}
                onChange={(e) => setCreatedBy(e.target.value)}
                maxLength={32}
                placeholder="Your handle"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="universe-desc" className="block text-xs font-semibold text-slate-700">
              Description
            </label>
            <textarea
              id="universe-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              maxLength={160}
              placeholder="Describe the theme or crafting focus for players joining this universe..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
            />
          </div>

          <label className="flex items-center gap-2.5 p-3 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer">
            <input
              type="checkbox"
              checked={joinImmediately}
              onChange={(e) => setJoinImmediately(e.target.checked)}
              className="w-4 h-4 accent-blue-600 rounded"
            />
            <span className="text-xs font-medium text-slate-800">
              Join this universe immediately after creation
            </span>
          </label>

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
              disabled={submitting}
              className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
            >
              {submitting ? 'Creating...' : 'Create Universe'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
