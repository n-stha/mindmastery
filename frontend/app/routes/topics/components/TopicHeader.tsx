import {
  IconFileText,
  IconCards,
  IconFolder,
} from "@tabler/icons-react";

import type { ActiveView } from "../types";

type Props = {
  name: string;
  activeView: ActiveView | null;
  onViewChange: (view: ActiveView | null) => void;
  filesOpen: boolean;
  onFilesToggle: () => void;
};

const tools = [
  { id: "quiz", label: "Quiz", Icon: IconFileText },
  { id: "flashcards", label: "Flashcards", Icon: IconCards },
] as const;

const TopicHeader = ({
  name,
  activeView,
  onViewChange,
  filesOpen,
  onFilesToggle,
}: Props) => (
  <header className="shrink-0 border-b border-base-300 bg-base-100">
    <div className="flex items-center gap-3 px-4 py-3 sm:px-6">
      <div
        className="tooltip tooltip-bottom min-w-0 flex-1 text-left"
        data-tip={name}
      >
        <h1 className="truncate text-xl font-semibold">{name}</h1>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <div
          role="group"
          aria-label="Study tools"
          className="join"
        >
          {tools.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              className={`btn btn-sm join-item gap-2 ${
                activeView === id ? "btn-primary" : "btn-outline"
              }`}
              aria-pressed={activeView === id}
              aria-label={label}
              title={label}
              onClick={() => onViewChange(activeView === id ? null : id)}
            >
              <Icon size={17} />
              <span className="hidden md:inline">{label}</span>
            </button>
          ))}
        </div>

        <span className="h-6 w-px bg-base-300" aria-hidden="true" />

        <button
          type="button"
          className={`btn btn-sm gap-2 ${
            filesOpen ? "btn-primary" : "btn-outline"
          }`}
          aria-pressed={filesOpen}
          aria-expanded={filesOpen}
          aria-label="Files"
          title={filesOpen ? "Hide files" : "Show files"}
          onClick={onFilesToggle}
        >
          <IconFolder size={18} />
          <span className="hidden md:inline">Files</span>
        </button>
      </div>
    </div>
  </header>
);

export default TopicHeader;