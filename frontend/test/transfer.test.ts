import { describe, expect, it } from "vitest";
import {
  TRANSFER_MAX_BYTES,
  exportFilename,
  isTooLarge,
  parseImportText,
  serializeExport,
  transferErrorKey,
} from "../src/transfer";
import en from "../../custom_components/ev_charging/translations/en.json";

describe("exportFilename", () => {
  it("names the file after the local date", () => {
    expect(exportFilename(new Date(2026, 0, 5, 23, 30))).toBe("ev-charging-export-2026-01-05.json");
  });
});

describe("isTooLarge", () => {
  it("refuses a file above the limit only", () => {
    expect(isTooLarge(TRANSFER_MAX_BYTES)).toBe(false);
    expect(isTooLarge(TRANSFER_MAX_BYTES + 1)).toBe(true);
  });

  it("stays below the 4 MiB the server accepts in one message", () => {
    expect(TRANSFER_MAX_BYTES).toBeLessThan(4 * 1024 * 1024);
  });
});

describe("parseImportText", () => {
  it("returns the object of a JSON file", () => {
    expect(parseImportText('{"format":"x"}')).toEqual({ ok: true, data: { format: "x" } });
  });

  it("rejects text that is not JSON and JSON that is not an object", () => {
    expect(parseImportText("not json")).toEqual({ ok: false });
    expect(parseImportText("[1,2]")).toEqual({ ok: false });
    expect(parseImportText("null")).toEqual({ ok: false });
    expect(parseImportText('"text"')).toEqual({ ok: false });
  });
});

describe("serializeExport", () => {
  it("writes compact JSON that reads back unchanged", () => {
    const data = { format: "ev_charging_export", sessions: { "2026": [] } };
    expect(serializeExport(data)).toBe('{"format":"ev_charging_export","sessions":{"2026":[]}}');
    expect(JSON.parse(serializeExport(data))).toEqual(data);
  });
});

describe("transferErrorKey", () => {
  const texts = en.selector.panel.options as Record<string, string>;

  it("maps every code of the server to a text that exists", () => {
    for (const code of [
      "transfer_disabled",
      "transfer_not_loaded",
      "transfer_too_large",
      "transfer_invalid_format",
      "transfer_newer_schema",
      "transfer_invalid_content",
      "transfer_duplicate_id",
      "transfer_session_running",
      "transfer_failed",
    ]) {
      const key = transferErrorKey({ code, message: "x" });
      expect(key).not.toBe("transfer_error_unknown");
      expect(texts[key]).toBeTruthy();
    }
  });

  it("falls back to a general text for anything else", () => {
    expect(transferErrorKey({ code: "unknown_error" })).toBe("transfer_error_unknown");
    expect(transferErrorKey(new Error("x"))).toBe("transfer_error_unknown");
    expect(transferErrorKey(null)).toBe("transfer_error_unknown");
    expect(texts.transfer_error_unknown).toBeTruthy();
  });
});
