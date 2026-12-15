import {
  IconFileText,
  IconCards,
  IconFolder,
  IconX,
} from "@tabler/icons-react";

import type { ActiveView } from "../types";

type Props = {
  activeView: ActiveView | null;
  onViewChange: (view: ActiveView | null) => void;
  filesOpen: boolean;
  onFilesToggle: () => void;
};

const tools = [
  { id: "quiz", label: "Quiz", Icon: IconFileText },
  { id: "flashcards", label: "Flashcards", Icon: IconCards },
] as const;

const TopicToolbar = ({
  activeView,
  onViewChange,
  filesOpen,
  onFilesToggle,
}: Props) => (
  <nav
    aria-label="Topic navigation"
    className="flex shrink-0 justify-end border-b border-base-300 bg-base-100 px-4 py-3 sm:px-6"
  >
    <div className="flex flex-wrap items-center justify-end gap-2">
      {tools.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          className={`btn btn-sm gap-2 ${
            activeView === id ? "btn-primary" : "btn-outline"
          }`}
          aria-pressed={activeView === id}
          onClick={() => onViewChange(activeView === id ? null : id)}
        >
          <Icon size={17} />
          {label}
        </button>
      ))}

      <button
        type="button"
        className={`btn btn-sm gap-2 ${
          filesOpen ? "btn-primary" : "btn-outline"
        }`}
        aria-pressed={filesOpen}
        aria-expanded={filesOpen}
        onClick={onFilesToggle}
      >
        {filesOpen ? <IconX size={17} /> : <IconFolder size={18} />}

        {filesOpen ? "Close Files" : "Files"}
      </button>
    </div>
  </nav>
);

export default TopicToolbar;