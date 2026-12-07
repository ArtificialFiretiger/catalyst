export type ActiveTab = 'workbench' | 'encyclopedia' | 'community' | 'universes';

interface TopBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenHowToPlay: () => void;
  onOpenSaveShare: () => void;
}

export function TopBar({
  activeTab,
  onSelectTab,
  onOpenHowToPlay,
  onOpenSaveShare,
}: TopBarProps) {
  return (
    <header className="h-14 shrink-0 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-8 z-30">
      {/* Zone 1: Single text element wordmark */}
      <button
        type="button"
        onClick={() => onSelectTab('workbench')}
        className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
      >
        Catalyst
      </button>

      {/* Zone 2: Clean single-line text navigation links */}
      <nav aria-label="Primary" className="flex items-center gap-5 sm:gap-7 overflow-x-auto">
        <button
          type="button"
          onClick={() => onSelectTab('workbench')}
          className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
            activeTab === 'workbench'
              ? 'text-slate-900 border-blue-600'
              : 'text-slate-600 border-transparent hover:text-slate-900'
          }`}
        >
          Workbench
        </button>
        <button
          type="button"
          onClick={() => onSelectTab('encyclopedia')}
          className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
            activeTab === 'encyclopedia'
              ? 'text-slate-900 border-blue-600'
              : 'text-slate-600 border-transparent hover:text-slate-900'
          }`}
        >
          Encyclopedia
        </button>
        <button
          type="button"
          onClick={() => onSelectTab('community')}
          className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
            activeTab === 'community'
              ? 'text-slate-900 border-blue-600'
              : 'text-slate-600 border-transparent hover:text-slate-900'
          }`}
        >
          Community
        </button>
        <button
          type="button"
          onClick={() => onSelectTab('universes')}
          className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
            activeTab === 'universes'
              ? 'text-slate-900 border-blue-600'
              : 'text-slate-600 border-transparent hover:text-slate-900'
          }`}
        >
          Universes
        </button>
        <button
          type="button"
          onClick={onOpenHowToPlay}
          className="hidden sm:inline-block py-1 text-sm font-medium text-slate-600 hover:text-slate-900 border-b-2 border-transparent transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          How to Play
        </button>
      </nav>

      {/* Zone 3: Single primary action */}
      <div className="shrink-0">
        <button
          type="button"
          onClick={onOpenSaveShare}
          className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.98] rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          Save &amp; Share
        </button>
      </div>
    </header>
  );
}
