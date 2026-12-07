import { X } from 'lucide-react';

interface HowToPlayModalProps {
  open: boolean;
  onClose: () => void;
}

export function HowToPlayModal({ open, onClose }: HowToPlayModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="how-to-play-title"
        className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="how-to-play-title" className="font-display text-lg font-semibold text-slate-900">
            How to Play Catalyst
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-sm text-slate-600">
          <div className="space-y-1">
            <h3 className="font-display font-semibold text-slate-900">01. Spawn &amp; Combine</h3>
            <p>
              Click or drag any element from the library onto the workbench. Drop one element onto
              another to synthesize a brand new concept.
            </p>
          </div>

          <div className="space-y-1">
            <h3 className="font-display font-semibold text-slate-900">02. Rapid Chaining</h3>
            <p>
              Double-click any tile on the board to duplicate it instantly. Right-click or drag a
              tile onto Clear Board to remove it.
            </p>
          </div>

          <div className="space-y-1">
            <h3 className="font-display font-semibold text-slate-900">03. Global First Discoveries</h3>
            <p>
              If you are the first player ever to forge a specific concept, it is marked as a First
              Global Discovery and announced live to connected crafters.
            </p>
          </div>

          <div className="space-y-1">
            <h3 className="font-display font-semibold text-slate-900">04. Save &amp; Share Live</h3>
            <p>
              Save standout creations with custom titles and notes in your Vault, publish them to
              the real-time Community feed, and import other players&apos; discoveries to your own
              board.
            </p>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
            >
              Back to Workbench
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
