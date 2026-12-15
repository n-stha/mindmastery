import {
  IconDotsVerticalFilled,
  IconEdit,
  IconTrash,
} from "@tabler/icons-react";
import { useRef, useState, type MouseEvent } from "react";
import { NavLink } from "react-router";
import AnchoredMenu from "~/components/common/AnchoredMenu";
import ConfirmDialog from "~/components/common/ConfirmDialog";
import { useTopics } from "../../context/TopicsContext";
import type { TopicResponse } from "../../types";

type TopicItemProps = {
  topic: TopicResponse;
};

const TopicItem = ({ topic }: TopicItemProps) => {
  const { renameTopic, removeTopic } = useTopics();

  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const itemRef = useRef<HTMLLIElement | null>(null);
  const editDoneRef = useRef(false);

  const isMenuOpen = anchorRect !== null;
  const closeMenu = () => setAnchorRect(null);

  const toggleMenu = (e: MouseEvent<HTMLButtonElement>) => {
    if (isMenuOpen) {
      closeMenu();
      return;
    }
    setAnchorRect(e.currentTarget.getBoundingClientRect());
  };

  const startRename = () => {
    closeMenu();
    editDoneRef.current = false;
    setDraft(topic.name);
    setIsEditing(true);
  };

  const cancelRename = () => {
    if (editDoneRef.current) return;
    editDoneRef.current = true;
    setIsEditing(false);
  };

  const commitRename = async () => {
    if (editDoneRef.current) return;
    editDoneRef.current = true;
    setIsEditing(false);

    const name = draft.trim();
    if (!name || name === topic.name) return;

    try {
      await renameTopic(topic, name);
    } catch (error) {
      console.error("Failed to rename topic:", error);
    }
  };

  const askDelete = () => {
    closeMenu();
    setIsDeleteOpen(true);
  };

  return (
    <li
      ref={itemRef}
      className="relative min-w-0"
      data-tip={isEditing ? undefined : topic.name}
    >
      {isEditing ? (
        <input
          type="text"
          value={draft}
          autoFocus
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => void commitRename()}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void commitRename();
            } else if (e.key === "Escape") {
              e.preventDefault();
              cancelRename();
            }
          }}
          aria-label={`Rename ${topic.name}`}
          className="input input-sm input-bordered w-full min-w-0"
        />
      ) : (
        <>
          <NavLink
            to={`/topic/${topic.public_id}`}
            className={({ isActive }) => `peer ${isActive ? "active" : ""}`}
          >
            <span className="mr-6 block min-w-0 truncate whitespace-nowrap">
              {topic.name}
            </span>
          </NavLink>

          <button
            type="button"
            aria-label={`Options for ${topic.name}`}
            aria-haspopup="menu"
            aria-expanded={isMenuOpen}
            className="absolute right-1 top-1/2 -translate-y-1/2 px-2 text-base-content/70 hover:text-base-content peer-[.active]:text-neutral-content"
            onClick={toggleMenu}
          >
            <IconDotsVerticalFilled size={14} />
          </button>
        </>
      )}

      {anchorRect && (
        <AnchoredMenu
          anchorRect={anchorRect}
          ignoreRef={itemRef}
          onClose={closeMenu}
        >
          <li role="none">
            <button
              type="button"
              role="menuitem"
              className="flex w-full items-center gap-2"
              onClick={startRename}
            >
              <IconEdit size={14} />
              Rename
            </button>
          </li>
          <li role="none">
            <button
              type="button"
              role="menuitem"
              className="flex w-full items-center gap-2 text-error"
              onClick={askDelete}
            >
              <IconTrash size={14} />
              Delete
            </button>
          </li>
        </AnchoredMenu>
      )}

      {isDeleteOpen && (
        <ConfirmDialog
          title="Delete topic?"
          confirmLabel="Delete"
          destructive
          message={
            <>
              <span className="font-semibold break-words">"{topic.name}"</span>{" "}
              will be permanently deleted. This can't be undone.
            </>
          }
          onConfirm={() => removeTopic(topic)}
          onClose={() => setIsDeleteOpen(false)}
        />
      )}
    </li>
  );
};

export default TopicItem;
