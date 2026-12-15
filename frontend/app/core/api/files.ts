import { apiClient } from "~/core/api/client";

const TOPICS_PATH = "/topics";

export const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024;

export const ALLOWED_EXTENSIONS = [
  ".pdf", ".doc", ".docx", ".txt", ".md", ".rtf",
  ".ppt", ".pptx", ".xls", ".xlsx", ".csv",
  ".png", ".jpg", ".jpeg", ".webp", ".gif",
] as const;

export const FILE_ACCEPT = ALLOWED_EXTENSIONS.join(",");

export const validateFile = (file: File): string | null => {
  const dot = file.name.lastIndexOf(".");
  const extension = dot >= 0 ? file.name.slice(dot).toLowerCase() : "";

  if (!(ALLOWED_EXTENSIONS as readonly string[]).includes(extension)) {
    return extension
      ? `Unsupported file type (${extension})`
      : "Unsupported file type";
  }
  if (file.size === 0) return "File is empty";
  if (file.size > MAX_FILE_SIZE_BYTES) return "File is larger than 25 MB";

  return null;
};

export type DocumentRead = {
  id: string;
  filename: string;
  filetype: string;
  size: number;
  uploaded_at: string;
};

const filesBase = (publicId: string) =>
  `${TOPICS_PATH}/${encodeURIComponent(publicId)}/files`;

export const listFiles = async (
  publicId: string,
  signal?: AbortSignal,
): Promise<DocumentRead[]> => {
  const { data } = await apiClient.get<DocumentRead[]>(filesBase(publicId), {
    signal,
  });
  return data;
};

export const uploadFile = async (
  publicId: string,
  file: File,
): Promise<DocumentRead> => {
  const form = new FormData();
  form.append("file", file);

  // The client defaults to application/json, so override it for this request.
  // axios/the browser fills in the multipart boundary.
  const { data } = await apiClient.post<DocumentRead>(
    filesBase(publicId),
    form,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  return data;
};

export const deleteFile = async (
  publicId: string,
  fileId: string,
): Promise<void> => {
  await apiClient.delete(`${filesBase(publicId)}/${encodeURIComponent(fileId)}`);
};

// view/download are plain browser navigations, so they need absolute URLs.
// NOTE: if your API needs an Authorization header, these links won't send it;
// switch to fetching a blob via apiClient in that case.
const absolute = (path: string) =>
  `${(apiClient.defaults.baseURL ?? "").replace(/\/$/, "")}${path}`;

export const fileViewUrl = (publicId: string, fileId: string) =>
  absolute(`${filesBase(publicId)}/${encodeURIComponent(fileId)}/view`);

export const fileDownloadUrl = (publicId: string, fileId: string) =>
  absolute(`${filesBase(publicId)}/${encodeURIComponent(fileId)}/download`);