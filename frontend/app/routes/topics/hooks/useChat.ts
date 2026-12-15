import { useCallback, useEffect, useState } from "react";
import { useTopics } from "../context/TopicsContext";

import {
  CHAT_ERROR_MESSAGES,
  ChatError,
  fetchMessages,
  sendChatMessage,
  streamChatMessage,
} from "~/core/api/chat";
import type { ChatErrorCode } from "~/core/api/chat";
import type { Message } from "../types";

const USE_STREAMING = true;

const describeError = (error: unknown): string => {
  const code: ChatErrorCode = error instanceof ChatError ? error.code : "unknown";
  const base = CHAT_ERROR_MESSAGES[code];

  return import.meta.env.DEV && error instanceof Error
    ? `${base} (${error.message})`
    : base;
};

export const useChat = (publicId: string) => {
  const { refetchTopics } = useTopics();
  const [messages, setMessages] = useState<Message[]>([]);
  const [isSending, setIsSending] = useState(false);

  useEffect(() => {
    let cancelled = false;

    setMessages([]);

    const load = async () => {
      try {
        const history = await fetchMessages(publicId);
        if (cancelled) return;

        setMessages(
          history.map((message) => ({
            id: message.id,
            text: message.content,
            sender: message.role === "user" ? "user" : "assistant",
          })),
        );
      } catch (error) {
        console.error(error);
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [publicId]);

  const updateMessage = useCallback((id: string, text: string) => {
    setMessages((current) =>
      current.map((message) => (message.id === id ? { ...message, text } : message)),
    );
  }, []);

  const send = useCallback(
    async (text: string, displayText: string = text) => {
      const assistantId = crypto.randomUUID();

      setMessages((current) => [
        ...current,
        { id: crypto.randomUUID(), text: displayText, sender: "user" },
        { id: assistantId, text: "", sender: "assistant" },
      ]);
      setIsSending(true);

      let reply = "";

      try {
        if (USE_STREAMING) {
          await streamChatMessage(publicId, text, {
            onToken: (token) => {
              reply += token;
              updateMessage(assistantId, reply);
            },
          });
        } else {
          const data = await sendChatMessage(publicId, text);
          reply = data.message;
          updateMessage(assistantId, reply);
        }
        void refetchTopics();
      } catch (error) {
        console.error("Chat request failed", error);
        const failure = describeError(error);
        updateMessage(assistantId, reply ? `${reply}\n\n${failure}` : failure);
      } finally {
        setIsSending(false);
      }
    },
    [publicId, updateMessage],
  );

  return { messages, isSending, send };
};