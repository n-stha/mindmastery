import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, DragEvent } from "react";
import { useParams } from "react-router";
import { isAxiosError, isCancel } from "axios";
import {
  IconUpload,
  IconCloudUpload,
  IconFileText,
  IconFileTypeCsv,
  IconFileTypeDoc,
  IconFileTypeDocx,
  IconFileTypePdf,
  IconFileTypePpt,
  IconFileTypeTxt,
  IconFileTypeXls,
  IconMarkdown,
  IconPhoto,
  IconX,
  IconEye,
  IconDownload,
  IconAlertCircle,
  IconMaximize,
  IconMinimize,
} from "@tabler/icons-react";
import FileViewer from "./FileViewer";
import {
  FILE_ACCEPT,
  deleteFile,
  fileDownloadUrl,
  fileViewUrl,
  listFiles,
  uploadFile,
  validateFile,
} from "~/core/api/files";
import type { DocumentRead } from "~/core/api/files";
import { useTopics } from "../context/TopicsContext";

type Props = {
  width?: number;
  onClose: () => void;
};

type PendingUpload = {
  key: string;
  name: string;
  size: number;
  status: "uploading" | "error";
  error?: string;
};

type Visual = { Icon: typeof IconFileText; tone: string };

const NEUTRAL = "bg-base-200 text-base-content/70";
const PDF: Visual = { Icon: IconFileTypePdf, tone: "bg-error/10 text-error" };
const WORD = "bg-info/10 text-info";
const SLIDES = "bg-warning/10 text-warning";
const SHEET = "bg-success/10 text-success";
const IMAGE: Visual = { Icon: IconPhoto, tone: "bg-secondary/10 text-secondary" };

const VISUALS: Record<string, Visual> = {
  ".pdf": PDF,
  ".doc": { Icon: IconFileTypeDoc, tone: WORD },
  ".docx": { Icon: IconFileTypeDocx, tone: WORD },
  ".rtf": { Icon: IconFileText, tone: WORD },
  ".txt": { Icon: IconFileTypeTxt, tone: NEUTRAL },
  ".md": { Icon: IconMarkdown, tone: NEUTRAL },
  ".ppt": { Icon: IconFileTypePpt, tone: SLIDES },
  ".pptx": { Icon: IconFileTypePpt, tone: SLIDES },
  ".xls": { Icon: IconFileTypeXls, tone: SHEET },
  ".xlsx": { Icon: IconFileTypeXls, tone: SHEET },
  ".csv": { Icon: IconFileTypeCsv, tone: SHEET },
  ".png": IMAGE,
  ".jpg": IMAGE,
  ".jpeg": IMAGE,
  ".webp": IMAGE,
  ".gif": IMAGE,
};

const FALLBACK: Visual = { Icon: IconFileText, tone: NEUTRAL };

const getVisual = (name: string): Visual => {
  const dot = name.lastIndexOf(".");
  const extension = dot >= 0 ? name.slice(dot).toLowerCase() : "";
  return VISUALS[extension] ?? FALLBACK;
};

const FileTile = ({ name }: { name: string }) => {
  const { Icon, tone } = getVisual(name);

  return (
    <div
      className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${tone}`}
      aria-hidden="true"
    >
      <Icon size={22} stroke={1.6} />
    </div>
  );
};

const formatSize = (bytes: number) =>
  bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${(bytes / 1024).toFixed(1)} KB`;

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });

const getErrorMessage = (error: unknown) => {
  if (isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === "string") return detail;
    if (error.message) return error.message;
  }
  return "Something went wrong";
};

const isFileDrag = (event: DragEvent<HTMLElement>) =>
  Array.from(event.dataTransfer?.types ?? []).includes("Files");

const FilesPanel = ({ width, onClose }: Props) => {
  const { id: publicId } = useParams<{ id: string }>();
  const { refetchTopics } = useTopics();
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);

  const [documents, setDocuments] = useState<DocumentRead[]>([]);
  const [pending, setPending] = useState<PendingUpload[]>([]);
  const [deleting, setDeleting] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [viewingDoc, setViewingDoc] = useState<DocumentRead | null>(null);

  useEffect(() => {
    if (!publicId) return;

    const controller = new AbortController();
    setLoading(true);
    setLoadError(null);
    setDocuments([]);
    setPending([]);

    listFiles(publicId, controller.signal)
      .then(setDocuments)
      .catch((error: unknown) => {
        if (isCancel(error)) return;
        setLoadError(getErrorMessage(error));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [publicId, reloadToken]);

  const selectFiles = () => inputRef.current?.click();

  const startUpload = async (publicIdValue: string, file: File) => {
    const key = crypto.randomUUID();

    setPending((current) => [
      { key, name: file.name, size: file.size, status: "uploading" },
      ...current,
    ]);

    try {
      const document = await uploadFile(publicIdValue, file);
      setDocuments((current) => [document, ...current]);
      setPending((current) => current.filter((item) => item.key !== key));
      void refetchTopics();
    } catch (error) {
      setPending((current) =>
        current.map((item) =>
          item.key === key
            ? { ...item, status: "error", error: getErrorMessage(error) }
            : item,
        ),
      );
    }
  };

  // Shared by the file picker and drag-and-drop.
  const queueFiles = (selected: File[]) => {
    if (!publicId || selected.length === 0) return;

    setActionError(null);

    selected.forEach((file) => {
      const problem = validateFile(file);

      if (problem) {
        setPending((current) => [
          {
            key: crypto.randomUUID(),
            name: file.name,
            size: file.size,
            status: "error",
            error: problem,
          },
          ...current,
        ]);
        return;
      }

      void startUpload(publicId, file);
    });
  };

  const handleFileSelection = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    queueFiles(selected);
  };

  const handleDragEnter = (event: DragEvent<HTMLElement>) => {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    dragDepth.current += 1;
    setDragActive(true);
  };

  const handleDragOver = (event: DragEvent<HTMLElement>) => {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  };

  const handleDragLeave = (event: DragEvent<HTMLElement>) => {
    if (!isFileDrag(event)) return;
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragActive(false);
  };

  const handleDrop = (event: DragEvent<HTMLElement>) => {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    dragDepth.current = 0;
    setDragActive(false);
    queueFiles(Array.from(event.dataTransfer.files));
  };

  const dismissPending = (key: string) =>
    setPending((current) => current.filter((item) => item.key !== key));

  const removeFile = async (fileId: string) => {
    if (!publicId) return;

    setActionError(null);
    setDeleting((current) => new Set(current).add(fileId));

    try {
      await deleteFile(publicId, fileId);
      setDocuments((current) => current.filter((doc) => doc.id !== fileId));
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setDeleting((current) => {
        const next = new Set(current);
        next.delete(fileId);
        return next;
      });
    }
  };

  const hasItems = documents.length > 0 || pending.length > 0;
  const error = loadError ?? actionError;
  const subtitle =
    documents.length > 0
      ? `${documents.length} ${documents.length === 1 ? "file" : "files"}`
      : "Your study materials for this topic.";

  return (
    <section
      className={`flex min-h-0 min-w-0 flex-col bg-base-200 ${
        fullscreen ? "fixed inset-0 z-50" : "relative"
      }`}
      style={
        fullscreen
          ? undefined
          : { flex: "1 1 0%", width: "100%" }
      }
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={FILE_ACCEPT}
        className="hidden"
        aria-label="Choose workspace files"
        onChange={handleFileSelection}
      />

      {viewingDoc && publicId ? (
        <FileViewer
          publicId={publicId}
          doc={viewingDoc}
          onBack={() => setViewingDoc(null)}
        />
      ) : (
        <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col px-4 py-4 sm:px-6 sm:py-6">
          <div className="mb-4 flex shrink-0 flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold">Files</h2>
            <p className="text-sm text-base-content/60">{subtitle}</p>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              className="btn btn-primary btn-sm mr-1 gap-2"
              onClick={selectFiles}
              disabled={!publicId}
            >
              <IconUpload size={18} />
              Upload files
            </button>

            <button
              type="button"
              className="btn btn-ghost btn-sm btn-square"
              title={fullscreen ? "Exit fullscreen" : "Fullscreen files"}
              aria-label={fullscreen ? "Exit fullscreen files" : "Fullscreen files"}
              aria-pressed={fullscreen}
              onClick={() => setFullscreen((current) => !current)}
            >
              {fullscreen ? (
                <IconMinimize size={18} />
              ) : (
                <IconMaximize size={18} />
              )}
            </button>

            <button
              type="button"
              className="btn btn-ghost btn-sm btn-square"
              aria-label="Close files"
              onClick={onClose}
            >
              <IconX size={18} />
            </button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          {error && (
            <div
              role="alert"
              className="alert alert-error mb-3 shrink-0 py-2 text-sm"
            >
              <IconAlertCircle size={18} />
              <span className="min-w-0 flex-1">{error}</span>
              {loadError ? (
                <button
                  type="button"
                  className="btn btn-ghost btn-xs"
                  onClick={() => setReloadToken((token) => token + 1)}
                >
                  Retry
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-ghost btn-xs btn-square"
                  aria-label="Dismiss error"
                  onClick={() => setActionError(null)}
                >
                  <IconX size={16} />
                </button>
              )}
            </div>
          )}

          {loading ? (
            <div className="flex flex-1 items-center justify-center py-12">
              <span
                className="loading loading-spinner loading-md"
                aria-label="Loading files"
              />
            </div>
          ) : !hasItems ? (
            <div className="flex min-h-64 flex-1 flex-col items-center justify-center rounded-box border border-dashed border-base-300 px-6 py-12 text-center">
              <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-base-100">
                <IconCloudUpload
                  size={30}
                  className="text-base-content/60"
                />
              </div>

              <h3 className="text-lg font-semibold">
                Add your study materials
              </h3>

              <p className="mt-2 max-w-xs text-sm leading-6 text-base-content/60">
                Drag files here or choose them from your computer. PDF, Word,
                slides, spreadsheets, text and images up to 25 MB.
              </p>

              <button
                type="button"
                className="btn btn-outline btn-sm mt-5 gap-2"
                onClick={selectFiles}
                disabled={!publicId}
              >
                <IconUpload size={17} />
                Upload files
              </button>
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {pending.map((item) => (
                <li
                  key={item.key}
                  className={`flex items-center gap-3 rounded-box bg-base-100 p-3 shadow-sm ${
                    item.status === "error" ? "ring-1 ring-error/40" : ""
                  }`}
                >
                  <FileTile name={item.name} />

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium" title={item.name}>
                      {item.name}
                    </p>

                    {item.status === "uploading" ? (
                      <p className="text-xs text-base-content/60">
                        Uploading {formatSize(item.size)}
                      </p>
                    ) : (
                      <p
                        className="truncate text-xs text-error"
                        title={item.error}
                      >
                        {item.error ?? "Upload failed"}
                      </p>
                    )}
                  </div>

                  {item.status === "uploading" ? (
                    <span
                      className="loading loading-spinner loading-xs"
                      aria-label={`Uploading ${item.name}`}
                    />
                  ) : (
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs btn-square"
                      aria-label={`Dismiss ${item.name}`}
                      onClick={() => dismissPending(item.key)}
                    >
                      <IconX size={16} />
                    </button>
                  )}
                </li>
              ))}

              {documents.map((doc) => {
                const isDeleting = deleting.has(doc.id);

                return (
                  <li
                    key={doc.id}
                    className="flex items-center gap-3 rounded-box bg-base-100 p-3 shadow-sm"
                  >
                    <FileTile name={doc.filename} />

                    <div className="min-w-0 flex-1">
                      <p
                        className="truncate text-sm font-medium"
                        title={doc.filename}
                      >
                        {doc.filename}
                      </p>

                      <p className="flex gap-2 text-xs text-base-content/60">
                        <span>{formatSize(doc.size)}</span>
                        <span>{formatDate(doc.uploaded_at)}</span>
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center">
                      {publicId && (
                        <>
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs btn-square"
                            onClick={() => setViewingDoc(doc)}
                            aria-label={`View ${doc.filename}`}
                            title="View"
                          >
                            <IconEye size={16} />
                          </button>

                          <a
                            className="btn btn-ghost btn-xs btn-square"
                            href={fileDownloadUrl(publicId, doc.id)}
                            aria-label={`Download ${doc.filename}`}
                            title="Download"
                          >
                            <IconDownload size={16} />
                          </a>
                        </>
                      )}

                      <button
                        type="button"
                        className="btn btn-ghost btn-xs btn-square"
                        aria-label={`Remove ${doc.filename}`}
                        title="Remove"
                        disabled={isDeleting}
                        onClick={() => void removeFile(doc.id)}
                      >
                        {isDeleting ? (
                          <span className="loading loading-spinner loading-xs" />
                        ) : (
                          <IconX size={16} />
                        )}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        </div>
      )}

      {dragActive && (
        <div
          className="pointer-events-none absolute inset-0 z-10 m-3 flex items-center justify-center rounded-box border-2 border-dashed border-primary bg-primary/10"
          aria-hidden="true"
        >
          <p className="font-medium text-primary">Drop files to upload</p>
        </div>
      )}
    </section>
  );
};

export default FilesPanel;