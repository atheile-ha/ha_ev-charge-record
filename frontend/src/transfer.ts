import type { TextKey } from "./i18n";

// The file travels in one WebSocket message, which the server refuses above
// 4 MiB by closing the connection. Larger files are not read at all.
export const TRANSFER_MAX_BYTES = 3_500_000;

export function isTooLarge(size: number): boolean {
  return size > TRANSFER_MAX_BYTES;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function exportFilename(now: Date): string {
  return `ev-charging-export-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
}

// The file as it is written: compact, so it takes the space the server counted.
export function serializeExport(data: Record<string, unknown>): string {
  return JSON.stringify(data);
}

export type ParsedImportFile = { ok: true; data: Record<string, unknown> } | { ok: false };

// The content of a chosen file as the object the server checks. Whether it is
// an export of this integration is the server's decision.
export function parseImportText(text: string): ParsedImportFile {
  try {
    const value: unknown = JSON.parse(text);
    if (typeof value === "object" && value !== null && !Array.isArray(value)) {
      return { ok: true, data: value as Record<string, unknown> };
    }
  } catch {
    // Not JSON.
  }
  return { ok: false };
}

const ERROR_TEXTS: Record<string, TextKey> = {
  transfer_disabled: "transfer_error_disabled",
  transfer_not_loaded: "transfer_error_not_loaded",
  transfer_too_large: "transfer_error_too_large",
  transfer_invalid_format: "transfer_error_invalid_format",
  transfer_newer_schema: "transfer_error_newer_schema",
  transfer_invalid_content: "transfer_error_invalid_content",
  transfer_duplicate_id: "transfer_error_duplicate_id",
  transfer_session_running: "transfer_error_session_running",
  transfer_failed: "transfer_error_failed",
};

// The text for a refused export or import, by the error code of the server.
export function transferErrorKey(error: unknown): TextKey {
  const code = (error as { code?: unknown } | null)?.code;
  return (typeof code === "string" && ERROR_TEXTS[code]) || "transfer_error_unknown";
}
