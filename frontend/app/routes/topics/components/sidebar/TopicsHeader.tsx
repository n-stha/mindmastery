import { IconSearch, IconX } from "@tabler/icons-react";

type TopicsHeaderProps = {
  searchOpen: boolean;
  searchQuery: string;
  onSearchOpen: () => void;
  onSearchClose: () => void;
  onSearchQueryChange: (query: string) => void;
};

const TopicsHeader = ({
  searchOpen,
  searchQuery,
  onSearchOpen,
  onSearchClose,
  onSearchQueryChange,
}: TopicsHeaderProps) => (
  <div className="flex h-10 shrink-0 items-center gap-2 px-3">
    {searchOpen ? (
      <>
        <IconSearch size={16} className="shrink-0 opacity-60" />
        <input
          type="search"
          autoFocus
          placeholder="Search topics..."
          aria-label="Search topics"
          className="min-w-0 flex-1 border-0 bg-transparent p-0 text-sm outline-none focus:border-0 focus:outline-none focus:ring-0"
          value={searchQuery}
          onChange={(e) => onSearchQueryChange(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && onSearchClose()}
        />
      </>
    ) : (
      <span className="whitespace-nowrap text-xs font-bold uppercase tracking-[0.16em] text-base-content/60">
        Topics
      </span>
    )}

    <button
      type="button"
      className="btn btn-ghost btn-square btn-sm -mr-1 ml-auto shrink-0"
      aria-label={searchOpen ? "Close search" : "Search topics"}
      aria-expanded={searchOpen}
      onClick={searchOpen ? onSearchClose : onSearchOpen}
    >
      {searchOpen ? <IconX size={16} /> : <IconSearch size={16} />}
    </button>
  </div>
);

export default TopicsHeader;
