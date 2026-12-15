import { useState } from "react";
import { useTopics } from "../../context/TopicsContext";
import TopicLinks from "./TopicLinks";
import TopicsHeader from "./TopicsHeader";

type EmptyStateInput = {
  isLoading: boolean;
  loadError: boolean;
  isSearching: boolean;
  totalCount: number;
  visibleCount: number;
};

const getEmptyMessage = ({
  isLoading,
  loadError,
  isSearching,
  totalCount,
  visibleCount,
}: EmptyStateInput): string | null => {
  if (isLoading) return "Loading...";
  if (loadError) return "Couldn't load topics";
  if (isSearching && visibleCount === 0) return "No topics found";
  if (totalCount === 0) return "No topics yet";
  return null;
};

const TopicsSection = () => {
  const { topics, isLoading, loadError, refetchTopics } = useTopics();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredTopics = normalizedQuery
    ? topics.filter(({ name }) => name.toLowerCase().includes(normalizedQuery))
    : topics;

  const closeSearch = () => {
    setSearchOpen(false);
    setSearchQuery("");
  };

  const emptyMessage = getEmptyMessage({
    isLoading,
    loadError,
    isSearching: normalizedQuery !== "",
    totalCount: topics.length,
    visibleCount: filteredTopics.length,
  });

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col border-t border-base-300">
      <TopicsHeader
        searchOpen={searchOpen}
        searchQuery={searchQuery}
        onSearchOpen={() => setSearchOpen(true)}
        onSearchClose={closeSearch}
        onSearchQueryChange={setSearchQuery}
      />

      <ul className="menu min-h-0 w-full min-w-0 flex-1 flex-nowrap overflow-y-auto overflow-x-hidden">
        <TopicLinks topics={filteredTopics} />

        {emptyMessage && (
          <li className="flex flex-col items-center gap-2 px-3 py-4 text-center text-sm text-base-content/50">
            <span>{emptyMessage}</span>

            {loadError && (
              <button
                type="button"
                className="btn btn-outline btn-xs"
                onClick={() => void refetchTopics()}
                disabled={isLoading}
              >
                Retry
              </button>
            )}
          </li>
        )}
      </ul>
    </section>
  );
};

export default TopicsSection;
