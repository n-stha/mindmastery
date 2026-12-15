import { useEffect, useState } from "react";
import { IconArrowLeft, IconDownload } from "@tabler/icons-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeHighlight from "rehype-highlight";
import rehypeKatex from "rehype-katex";
import hljs from "highlight.js";
import "highlight.js/styles/github-dark.css";

import { fileDownloadUrl, fileViewUrl } from "~/core/api/files";
import type { DocumentRead } from "~/core/api/files";

type Props = {
  publicId: string;
  doc: DocumentRead;
  onBack: () => void;
};

const MARKDOWN_EXTENSIONS = new Set([".md", ".markdown", ".mdx"]);

const CODE_EXTENSIONS: Record<string, string> = {
  ".ts": "typescript",
  ".tsx": "typescript",
  ".js": "javascript",
  ".jsx": "javascript",
  ".mjs": "javascript",
  ".cjs": "javascript",
  ".py": "python",
  ".rs": "rust",
  ".go": "go",
  ".java": "java",
  ".c": "c",
  ".h": "c",
  ".cpp": "cpp",
  ".hpp": "cpp",
  ".cs": "csharp",
  ".rb": "ruby",
  ".php": "php",
  ".sh": "bash",
  ".bash": "bash",
  ".zsh": "bash",
  ".json": "json",
  ".yaml": "yaml",
  ".yml": "yaml",
  ".toml": "ini",
  ".ini": "ini",
  ".xml": "xml",
  ".html": "html",
  ".css": "css",
  ".scss": "scss",
  ".sql": "sql",
  ".txt": "plaintext",
  ".log": "plaintext",
  ".csv": "plaintext",
  ".env": "bash",
};

const getExtension = (filename: string): string => {
  const dot = filename.lastIndexOf(".");
  return dot >= 0 ? filename.slice(dot).toLowerCase() : "";
};

const FileViewer = ({ publicId, doc, onBack }: Props) => {
  const ext = getExtension(doc.filename);
  const isMarkdown = MARKDOWN_EXTENSIONS.has(ext);
  const codeLanguage = CODE_EXTENSIONS[ext];
  const isTextBased = isMarkdown || codeLanguage !== undefined;

  const [content, setContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const viewUrl = fileViewUrl(publicId, doc.id);

  useEffect(() => {
    if (!isTextBased) {
      setContent(null);
      setLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setContent(null);

    fetch(viewUrl, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load file (${res.status})`);
        return res.text();
      })
      .then((text) => {
        setContent(text);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError("Could not load file content.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [viewUrl, isTextBased]);

  const highlightedHtml =
    !isMarkdown && codeLanguage && content !== null
      ? hljs.getLanguage(codeLanguage)
        ? hljs.highlight(content, { language: codeLanguage }).value
        : hljs.highlightAuto(content).value
      : null;

  return (
    <div className="flex h-full min-h-0 w-full flex-1 flex-col bg-base-100">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-base-300 bg-base-200/50 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            className="btn btn-ghost btn-xs gap-1"
            onClick={onBack}
          >
            <IconArrowLeft size={16} />
            Back
          </button>
          <span className="truncate text-sm font-medium">{doc.filename}</span>
        </div>

        <a
          className="btn btn-ghost btn-xs btn-square shrink-0"
          href={fileDownloadUrl(publicId, doc.id)}
          aria-label={`Download ${doc.filename}`}
          title="Download"
        >
          <IconDownload size={16} />
        </a>
      </div>

      {!isTextBased ? (
        <iframe
          src={viewUrl}
          title={doc.filename}
          className="min-h-0 w-full flex-1 border-0 bg-base-100"
        />
      ) : loading ? (
        <div className="flex flex-1 items-center justify-center">
          <span className="loading loading-spinner loading-md" />
        </div>
      ) : error ? (
        <div className="p-6">
          <div role="alert" className="alert alert-error text-sm">
            <span>{error}</span>
          </div>
        </div>
      ) : isMarkdown ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-6">
          <article className="prose prose-sm sm:prose-base max-w-none">
            <ReactMarkdown
              remarkPlugins={[remarkGfm, remarkMath]}
              rehypePlugins={[rehypeHighlight, rehypeKatex]}
            >
              {content ?? ""}
            </ReactMarkdown>
          </article>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto bg-[#0d1117]">
          <pre className="p-4 text-sm leading-relaxed">
            <code
              className={`hljs ${codeLanguage ? `language-${codeLanguage}` : ""}`}
              dangerouslySetInnerHTML={{ __html: highlightedHtml ?? "" }}
            />
          </pre>
        </div>
      )}
    </div>
  );
};

export default FileViewer;
