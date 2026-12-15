import axios from "axios";

import { apiClient } from "./client";

export type ChatSource = {
  file_id: string;
  filename: string;
  chunk_index: number;
  distance: number;
};

export type ChatResponse = {
  message: string;
  sources: ChatSource[];
};

export type StoredMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources: ChatSource[];
};

export type StreamHandlers = {
  onToken: (text: string) => void;
  onDone?: (sources: ChatSource[]) => void;
  onError?: (detail: string) => void;
};

export type ChatErrorCode =
  | "network"
  | "not_found"
  | "invalid_request"
  | "rate_limited"
  | "llm_auth"
  | "llm_timeout"
  | "llm_unavailable"
  | "llm_rejected"
  | "llm_error"
  | "database"
  | "empty_response"
  | "stream_interrupted"
  | "bad_response"
  | "internal"
  | "unknown";

export const CHAT_ERROR_MESSAGES: Record<ChatErrorCode, string> = {
  network: "Can't reach the server. Check your connection and try again.",
  not_found: "This topic couldn't be found. Try reloading the page.",
  invalid_request: "That message couldn't be processed. Try rewording it.",
  rate_limited: "You're sending requests too quickly. Wait a moment and try again.",
  llm_auth: "The AI service rejected the server's credentials. This needs a fix on the server.",
  llm_timeout: "The AI took too long to respond. Please try again.",
  llm_unavailable: "The AI service is unreachable right now. Please try again shortly.",
  llm_rejected: "The AI couldn't handle that request. Try shortening or rewording it.",
  llm_error: "The AI service returned an error. Please try again.",
  database: "Your message couldn't be saved. Please try again.",
  empty_response: "The AI returned an empty answer. Please ask again.",
  stream_interrupted: "The response was cut off before it finished. Please try again.",
  bad_response: "The server sent a response that couldn't be read. Please try again.",
  internal: "Something unexpected went wrong on the server. Please try again.",
  unknown: "Something unexpected went wrong in the app. Please try again.",
};

export class ChatError extends Error {
  code: ChatErrorCode;

  constructor(code: ChatErrorCode, detail?: string) {
    super(detail ?? code);
    this.name = "ChatError";
    this.code = code;
  }
}

const toCode = (code?: string): ChatErrorCode =>
  code && code in CHAT_ERROR_MESSAGES ? (code as ChatErrorCode) : "internal";

const codeFromStatus = (status: number): ChatErrorCode => {
  if (status === 404) return "not_found";
  if (status === 400 || status === 422) return "invalid_request";
  if (status === 429) return "rate_limited";
  return "internal";
};

const errorFromResponse = (status: number, body: unknown): ChatError => {
  const detail = (body as { detail?: unknown } | null)?.detail;

  if (detail && typeof detail === "object" && !Array.isArray(detail) && "code" in detail) {
    const { code, message } = detail as { code?: string; message?: string };
    return new ChatError(toCode(code), message);
  }

  return new ChatError(
    codeFromStatus(status),
    typeof detail === "string" ? detail : `HTTP ${status}`,
  );
};

const isAbort = (error: unknown) =>
  error instanceof DOMException && error.name === "AbortError";

export const fetchMessages = async (publicId: string): Promise<StoredMessage[]> => {
  const { data } = await apiClient.get<StoredMessage[]>(`/topics/${publicId}/messages`);
  return data;
};

export const sendChatMessage = async (
  publicId: string,
  message: string,
): Promise<ChatResponse> => {
  try {
    const { data } = await apiClient.post<ChatResponse>(`/topics/${publicId}/chat`, {
      message,
    });
    return data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      if (!error.response) throw new ChatError("network", error.message);
      throw errorFromResponse(error.response.status, error.response.data);
    }
    throw error;
  }
};

export const streamChatMessage = async (
  publicId: string,
  message: string,
  handlers: StreamHandlers,
  signal?: AbortSignal,
): Promise<void> => {
  let response: Response;

  try {
    response = await fetch(`${apiClient.defaults.baseURL}/topics/${publicId}/chat/stream`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify({ message }),
      signal,
    });
  } catch (error) {
    if (isAbort(error)) throw error;
    throw new ChatError("network", error instanceof Error ? error.message : undefined);
  }

  if (!response.ok) {
    throw errorFromResponse(response.status, await response.json().catch(() => null));
  }

  if (!response.body) {
    throw new ChatError("bad_response", "Response had no body");
  }

  let finished = false;

  try {
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += value;
      const frames = buffer.split("\n\n");
      buffer = frames.pop() ?? "";

      for (const frame of frames) {
        let event = "message";
        let data = "";

        for (const line of frame.split("\n")) {
          if (line.startsWith("event: ")) event = line.slice(7);
          else if (line.startsWith("data: ")) data += line.slice(6);
        }

        if (!data) continue;

        let payload: {
          text?: string;
          sources?: ChatSource[];
          code?: string;
          detail?: string;
        };

        try {
          payload = JSON.parse(data);
        } catch (error) {
          console.error("Bad SSE frame", frame, error);
          throw new ChatError("bad_response", "Malformed SSE frame");
        }

        if (event === "token") handlers.onToken(payload.text ?? "");
        else if (event === "done") {
          finished = true;
          handlers.onDone?.(payload.sources ?? []);
        } else if (event === "error") {
          console.error("Stream error event", payload);
          handlers.onError?.(payload.detail ?? "Unknown error");
          throw new ChatError(toCode(payload.code), payload.detail);
        }
      }
    }
  } catch (error) {
    if (error instanceof ChatError || isAbort(error)) throw error;
    throw new ChatError("stream_interrupted", error instanceof Error ? error.message : undefined);
  }

  if (!finished) {
    throw new ChatError("stream_interrupted", "Stream ended before the done event");
  }
};