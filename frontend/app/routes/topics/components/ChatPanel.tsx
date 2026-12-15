import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent, KeyboardEvent } from "react";
import {
  IconMessageCircle,
  IconPaperclip,
  IconX,
  IconSend,
} from "@tabler/icons-react";

import { useChat } from "../hooks/useChat";
import MarkdownMessage from "~/components/chat/MarkdownMessage";

type Props = {
  publicId: string;
};

const MAX_COMPOSER_HEIGHT = 192;

const ChatPanel = ({ publicId }: Props) => {
  const { messages, isSending, send } = useChat(publicId);
  const [draft, setDraft] = useState("");
  const [attachments, setAttachments] = useState<File[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const firstScroll = useRef(true);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;

    element.scrollTo({
      top: element.scrollHeight,
      behavior: firstScroll.current ? "auto" : "smooth",
    });
    firstScroll.current = false;
  }, [messages]);

  useEffect(() => {
    const element = textareaRef.current;
    if (!element) return;

    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, MAX_COMPOSER_HEIGHT)}px`;
  }, [draft]);

  const handleFileSelection = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.currentTarget.files ?? []);

    if (selected.length > 0) {
      setAttachments((current) => [...current, ...selected]);
    }

    event.currentTarget.value = "";
  };

  const removeAttachment = (indexToRemove: number) => {
    setAttachments((current) =>
      current.filter((_, index) => index !== indexToRemove),
    );
  };

  const sendMessage = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const text = draft.trim();

    if (!text || isSending) return;

    const attachmentText = attachments.length
      ? `Attached: ${attachments.map((file) => file.name).join(", ")}`
      : "";

    void send(text, [text, attachmentText].filter(Boolean).join("\n"));

    setDraft("");
    setAttachments([]);
  };

  const handleComposerKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key !== "Enter" ||
      event.shiftKey ||
      event.nativeEvent.isComposing
    ) {
      return;
    }

    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  };

  return (
    <section
      className="flex min-h-0 min-w-0 h-full overflow-hidden flex-col bg-base-100"
      style={{ flex: "1 1 0%" }}
    >
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto"
        aria-live="polite"
        aria-relevant="additions"
      >
        <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col gap-6 px-4 py-6 sm:px-6">
          {messages.length === 0 ? (
            <div className="m-auto max-w-sm text-center">
              <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-base-200">
                <IconMessageCircle
                  size={30}
                  className="text-base-content/60"
                />
              </div>

              <h2 className="text-lg font-semibold">
                What would you like to work on?
              </h2>

              <p className="mt-2 text-sm leading-6 text-base-content/60">
                Ask a question or attach study materials to your message.
              </p>
            </div>
          ) : (
            messages.map((message) =>
              message.sender === "user" ? (
                <article
                  key={message.id}
                  aria-label="You"
                  className="ml-auto max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-base-200 px-4 py-2.5"
                >
                  {message.text}
                </article>
              ) : (
                <article key={message.id} aria-label="Assistant">
                  {message.text ? (
                    <MarkdownMessage>{message.text}</MarkdownMessage>
                  ) : (
                    isSending && (
                      <span className="loading loading-dots loading-sm" />
                    )
                  )}
                </article>
              ),
            )
          )}
        </div>
      </div>

      <form onSubmit={sendMessage} className="shrink-0 px-4 pb-4 sm:px-6 sm:pb-6">
        <div className="mx-auto w-full max-w-3xl">
          <div className="rounded-box border border-base-300 bg-base-100 p-2 shadow-sm transition-colors focus-within:border-primary">
            {attachments.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-2 px-1">
                {attachments.map((file, index) => (
                  <span
                    key={`${file.name}-${file.lastModified}-${index}`}
                    className="badge badge-ghost h-auto max-w-full gap-1 py-2"
                  >
                    <IconPaperclip size={13} />
                    <span className="max-w-40 truncate">{file.name}</span>

                    <button
                      type="button"
                      className="btn btn-ghost btn-xs btn-circle"
                      aria-label={`Remove ${file.name}`}
                      onClick={() => removeAttachment(index)}
                    >
                      <IconX size={13} />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              aria-label="Attach chat files"
              onChange={handleFileSelection}
            />

            <textarea
              ref={textareaRef}
              rows={1}
              className="textarea textarea-ghost min-h-12 w-full resize-none bg-transparent px-2 py-2 focus:outline-none"
              placeholder="Message..."
              aria-label="Write a message"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={handleComposerKeyDown}
            />

            <div className="flex items-center justify-between">
              <button
                type="button"
                className="btn btn-ghost btn-sm btn-circle"
                aria-label="Attach files"
                title="Attach files"
                onClick={() => fileInputRef.current?.click()}
              >
                <IconPaperclip size={20} />
              </button>

              <button
                type="submit"
                className="btn btn-primary btn-sm btn-circle"
                aria-label="Send message"
                disabled={!draft.trim() || isSending}
              >
                <IconSend size={18} />
              </button>
            </div>
          </div>

          <p className="mt-2 text-center text-xs text-base-content/50">
            Enter to send, Shift+Enter for a new line
          </p>
        </div>
      </form>
    </section>
  );
};

export default ChatPanel;