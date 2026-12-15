import { useEffect, useState } from "react";
import { NavLink } from "react-router";
import { IconFlame } from "@tabler/icons-react";
import { apiClient } from "~/core/api/client";
import NewTopicButton from "~/routes/topics/components/sidebar/NewTopicButton";
import TopicsSection from "~/routes/topics/components/sidebar/TopicsSection";
import SidebarController from "./SidebarController";
import SidebarNav from "./SidebarNav";

type SidebarProps = {
  onToggle: () => void;
};

type StreakResponse = {
  current_streak: number;
  longest_streak: number;
};

const Sidebar = ({ onToggle }: SidebarProps) => {
  const [streak, setStreak] = useState<StreakResponse | null>(null);

  useEffect(() => {
    let cancelled = false;

    apiClient
      .get<StreakResponse>("/stats/streak")
      .then((res) => {
        if (!cancelled) setStreak(res.data);
      })
      .catch(() => {
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <aside className="fixed inset-y-0 left-0 z-40 flex w-64 flex-col overflow-hidden border-r border-base-300 bg-base-200">
      <div className="flex h-12 w-full shrink-0 items-center justify-between overflow-hidden border-b border-base-300 pr-3">
        <div className="flex h-full min-w-0 items-center">
          <div className="flex size-12 shrink-0 items-center justify-center">
            <SidebarController isOpen onToggle={onToggle} />
          </div>
          <NavLink
            to="/"
            aria-label="Home"
            className="flex h-full min-w-0 items-center overflow-hidden whitespace-nowrap font-semibold"
          >
            MindMastery
          </NavLink>
        </div>

        <div
          className={`badge badge-sm shrink-0 gap-1 font-semibold ${
            streak && streak.current_streak > 0
              ? "badge-warning badge-soft"
              : "badge-ghost text-base-content/50"
          }`}
          title={
            streak
              ? `Current streak: ${streak.current_streak}d · Longest: ${streak.longest_streak}d`
              : "Study streak"
          }
        >
          <IconFlame size={15} />
          <span>{streak?.current_streak ?? 0}</span>
        </div>
      </div>

      <div className="shrink-0">
        <SidebarNav>
          <NewTopicButton />
        </SidebarNav>
      </div>

      {/* Topics fill the remaining space and scroll on their own */}
      <TopicsSection />
    </aside>
  );
};

export default Sidebar;
