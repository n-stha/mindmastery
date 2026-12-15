import { useState } from "react";
import type { KeyboardEvent, PointerEvent, RefObject } from "react";
import { IconGripVertical } from "@tabler/icons-react";

type Props = {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  containerRef: RefObject<HTMLDivElement | null>;
};

const ResizeHandle = ({
  value,
  min,
  max,
  onChange,
  containerRef,
}: Props) => {
  const [dragging, setDragging] = useState(false);

  const updateWidth = (clientX: number) => {
    const bounds = containerRef.current?.getBoundingClientRect();

    if (!bounds || bounds.width === 0) return;

    const next = ((bounds.right - clientX) / bounds.width) * 100;

    onChange(Math.min(max, Math.max(min, next)));
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
    updateWidth(event.clientX);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (dragging) updateWidth(event.clientX);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;

    event.preventDefault();

    const delta = event.key === "ArrowLeft" ? 2 : -2;
    onChange(Math.min(max, Math.max(min, value + delta)));
  };

  return (
    <div
      role="separator"
      aria-label="Resize chat and files panels"
      aria-orientation="vertical"
      aria-valuenow={Math.round(value)}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuetext={`${Math.round(value)}% files panel width`}
      tabIndex={0}
      className={`group relative z-10 -mx-1 flex w-2 shrink-0 touch-none cursor-col-resize items-center justify-center outline-none hover:bg-primary/10 focus-visible:bg-primary/10 ${
        dragging ? "bg-primary/20" : ""
      }`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={() => setDragging(false)}
      onPointerCancel={() => setDragging(false)}
      onLostPointerCapture={() => setDragging(false)}
      onKeyDown={handleKeyDown}
    >
      <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-base-300 group-hover:bg-primary group-focus-visible:bg-primary" />

      <div className="z-10 flex h-10 w-4 items-center justify-center rounded-full border border-base-300 bg-base-100 text-base-content/50 shadow-sm group-hover:text-primary">
        <IconGripVertical size={14} />
      </div>
    </div>
  );
};

export default ResizeHandle;