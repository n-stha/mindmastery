import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router";

import { getTopic } from "../api";

import TopicHeader from "../components/TopicHeader";
import FilesPanel from "../components/FilesPanel";
import ResizeHandle from "../components/ResizeHandler";
import ChatPanel from "../components/ChatPanel";
import StudyTools from "../components/StudyTools";

import type { Message, ActiveView, TopicResponse } from "../types";

const MIN_FILES_WIDTH = 25;
const MAX_FILES_WIDTH = 75;
const DEFAULT_FILES_WIDTH = 40;
const STORAGE_KEY_FILES_OPEN = "mindmastery:filesOpen";
const STORAGE_KEY_FILES_WIDTH = "mindmastery:filesWidth";

const getInitialFilesOpen = (): boolean => {
  if (typeof window === "undefined") return true;
  const saved = window.localStorage.getItem(STORAGE_KEY_FILES_OPEN);
  return saved === null ? true : saved === "true";
};

const getInitialFilesWidth = (): number => {
  if (typeof window === "undefined") return DEFAULT_FILES_WIDTH;
  const saved = Number(window.localStorage.getItem(STORAGE_KEY_FILES_WIDTH));
  if (Number.isNaN(saved) || saved < MIN_FILES_WIDTH || saved > MAX_FILES_WIDTH) {
    return DEFAULT_FILES_WIDTH;
  }
  return saved;
};

const TopicPage = () => {
  const { id } = useParams();

  const [topic, setTopic] = useState<TopicResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [activeView, setActiveView] = useState<ActiveView | null>(null);
  const [filesOpen, setFilesOpen] = useState(getInitialFilesOpen);
  const [filesWidth, setFilesWidth] = useState(getInitialFilesWidth);
  const [messagesByTopic, setMessagesByTopic] = useState<
    Record<string, Message[]>
  >({});

  const topicMessages = id ? (messagesByTopic[id] ?? []) : [];

  const workspaceRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!id) return;

    let cancelled = false;

    const loadTopic = async () => {
      setTopic(null);
      setError(null);

      try {
        const result = await getTopic(id);

        if (!cancelled) setTopic(result);
      } catch {
        if (!cancelled) setError("Couldn't load this topic.");
      }
    };

    void loadTopic();

    return () => {
      cancelled = true;
    };
  }, [id, reloadToken]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY_FILES_OPEN, String(filesOpen));
  }, [filesOpen]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY_FILES_WIDTH, String(filesWidth));
  }, [filesWidth]);

  const toggleFiles = () => setFilesOpen((open) => !open);

  const handleSendMessage = (message: Message) => {
    if (!id) return;

    setMessagesByTopic((current) => ({
      ...current,
      [id]: [...(current[id] ?? []), message],
    }));
  };

  if (!id || error) {
    return (
      <main className="flex h-dvh items-center justify-center bg-base-200 p-6">
        <div role="alert" className="alert alert-error max-w-md">
          <span>{error ?? "No topic selected."}</span>

          {id && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setReloadToken((token) => token + 1)}
            >
              Try again
            </button>
          )}
        </div>
      </main>
    );
  }

  if (!topic) {
    return (
      <main className="flex h-dvh items-center justify-center bg-base-200">
        <span
          className="loading loading-spinner loading-lg"
          aria-label="Loading topic"
        />
      </main>
    );
  }

return (
  <main className="flex h-[calc(100dvh-2rem)] min-h-0 flex-col overflow-hidden bg-base-200">
    <div className="shrink-0">
      <TopicHeader
        name={topic.name}
        activeView={activeView}
        onViewChange={setActiveView}
        filesOpen={filesOpen}
        onFilesToggle={toggleFiles}
      />
    </div>

    <div
      ref={workspaceRef}
      className="flex min-h-0 flex-1 overflow-hidden"
    >
      <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
        <ChatPanel publicId={topic.public_id} />
      </div>

      {filesOpen && (
        <>
          <ResizeHandle
            value={filesWidth}
            min={MIN_FILES_WIDTH}
            max={MAX_FILES_WIDTH}
            onChange={setFilesWidth}
            containerRef={workspaceRef}
          />

          <div
            className="flex h-full min-h-0 shrink-0 overflow-hidden"
            style={{ width: `${filesWidth}%` }}
          >
            <FilesPanel
              width={filesWidth}
              onClose={() => setFilesOpen(false)}
            />
          </div>
        </>
      )}
    </div>

    <div className="shrink-0">
      <StudyTools
        topicId={topic.public_id}
        activeView={activeView}
        onClose={() => setActiveView(null)}
      />
    </div>
  </main>
);
};

export default TopicPage;