import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";

const MENU_GAP = 4;
const VIEWPORT_PADDING = 8;

type MenuPosition = { top: number; left: number };

type AnchoredMenuProps = {
  anchorRect: DOMRect;
  ignoreRef?: RefObject<HTMLElement | null>;
  onClose: () => void;
  className?: string;
  children: ReactNode;
};

const AnchoredMenu = ({
  anchorRect,
  ignoreRef,
  onClose,
  className = "menu z-50 w-32 rounded bg-base-100 p-1 shadow",
  children,
}: AnchoredMenuProps) => {
  const [pos, setPos] = useState<MenuPosition | null>(null);
  const menuRef = useRef<HTMLUListElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useLayoutEffect(() => {
    if (!menuRef.current) return;

    const { width, height } = menuRef.current.getBoundingClientRect();

    let top = anchorRect.bottom + MENU_GAP;
    if (top + height > window.innerHeight - VIEWPORT_PADDING) {
      top = anchorRect.top - height - MENU_GAP;
    }
    top = Math.max(
      VIEWPORT_PADDING,
      Math.min(top, window.innerHeight - height - VIEWPORT_PADDING),
    );

    let left = anchorRect.right - width;
    left = Math.max(
      VIEWPORT_PADDING,
      Math.min(left, window.innerWidth - width - VIEWPORT_PADDING),
    );

    setPos({ top, left });
  }, [anchorRect]);

  useEffect(() => {
    const close = () => onCloseRef.current();

    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        !ignoreRef?.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        close();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [ignoreRef]);

  return createPortal(
    <ul
      ref={menuRef}
      role="menu"
      style={{
        position: "fixed",
        top: pos?.top ?? 0,
        left: pos?.left ?? 0,
        visibility: pos ? "visible" : "hidden",
      }}
      className={className}
    >
      {children}
    </ul>,
    document.body,
  );
};

export default AnchoredMenu;
