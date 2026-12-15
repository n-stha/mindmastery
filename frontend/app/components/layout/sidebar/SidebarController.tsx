import {
  IconLayoutSidebarLeftCollapse,
  IconLayoutSidebarLeftExpand,
} from "@tabler/icons-react";

type SidebarControllerProps = {
  isOpen: boolean;
  onToggle: () => void;
};

const SidebarController = ({ isOpen, onToggle }: SidebarControllerProps) => (
  <button
    type="button"
    onClick={onToggle}
    aria-label={isOpen ? "Close sidebar" : "Open sidebar"}
    aria-expanded={isOpen}
    className="btn btn-square btn-ghost shrink-0 rounded-none"
  >
    {isOpen ? (
      <IconLayoutSidebarLeftCollapse size={20} />
    ) : (
      <IconLayoutSidebarLeftExpand size={20} />
    )}
  </button>
);

export default SidebarController;
