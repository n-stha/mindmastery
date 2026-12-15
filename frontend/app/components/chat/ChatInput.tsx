import { useRef, useState } from "react";
import type { ReactNode, KeyboardEvent } from "react";

interface ChatInputProps {
  placeholder?: string;
  actions?: ReactNode;
  onSend?: (message: string) => void;
  disabled?: boolean;
}

const ChatInput = ({
  placeholder = "Type here...",
  actions,
  onSend,
  disabled = false,
}: ChatInputProps) => {
  const [message, setMessage] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const resizeTextarea = () => {
    const textarea = textareaRef.current;

    if (!textarea) return;

    textarea.style.height = "auto";

    const lineHeight = parseFloat(
      getComputedStyle(textarea).lineHeight
    );

    const maxHeight = lineHeight * 4;

    textarea.style.height = `${Math.min(
      textarea.scrollHeight,
      maxHeight
    )}px`;

    // Only scroll once we've reached 4 lines
    textarea.style.overflowY =
      textarea.scrollHeight > maxHeight ? "auto" : "hidden";
  };

  const sendMessage = () => {
    const trimmed = message.trim();

    if (!trimmed || disabled) return;

    onSend?.(trimmed);
    setMessage("");

    // Reset height after sending
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
        textareaRef.current.style.overflowY = "hidden";
      }
    });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="w-full rounded-2xl border border-base-300 bg-base-100 p-2 shadow-sm">
      <textarea
        ref={textareaRef}
        className="textarea textarea-ghost min-h-6 w-full resize-none overflow-hidden px-2 py-1 leading-6 focus:outline-none"
        placeholder={placeholder}
        value={message}
        disabled={disabled}
        rows={1}
        onChange={(event) => {
          setMessage(event.target.value);
          resizeTextarea();
        }}
        onKeyDown={handleKeyDown}
      />

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1">
          {actions}
        </div>

        <button
          type="button"
          className="btn btn-primary btn-md btn-circle"
          onClick={sendMessage}
          disabled={disabled || !message.trim()}
          aria-label="Send message"
        >
          ↑
        </button>
      </div>
    </div>
  );
};

export default ChatInput;
