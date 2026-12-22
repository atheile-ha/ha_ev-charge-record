import { LitElement, css, html, nothing, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";
import { exportData, importData } from "./api";
import type { TextKey, Translate } from "./i18n";
import { sharedStyles } from "./styles";
import {
  exportFilename,
  isTooLarge,
  parseImportText,
  serializeExport,
  transferErrorKey,
} from "./transfer";
import type { HomeAssistant, TransferSummary } from "./types";

// Export and import of the configuration and the sessions. Shown only to
// administrators and only while the backup switch is on.
export class EvChargingTransfer extends LitElement {
  @property({ attribute: false }) public hass?: HomeAssistant;
  @property({ attribute: false }) public t?: Translate;

  @state() private _busy = false;
  @state() private _error: TextKey | null = null;
  @state() private _done: TextKey | null = null;
  @state() private _summary: TransferSummary | null = null;
  private _pending: Record<string, unknown> | null = null;

  static override styles = [
    sharedStyles,
    css`
      section {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 10px;
        padding: 16px 0;
        border-bottom: 1px solid var(--ev-line);
      }
      h3 {
        margin: 0;
        font-size: 1.1em;
      }
      p {
        margin: 0;
      }
      .notice {
        padding: 10px 12px;
        border-left: 4px solid var(--warning-color, #ff9800);
        background: color-mix(in srgb, var(--warning-color, #ff9800) 12%, transparent);
        border-radius: 4px;
      }
      .error {
        color: var(--error-color, #db4437);
      }
      ul {
        margin: 0;
        padding-left: 20px;
      }
      .actions {
        display: flex;
        gap: 8px;
      }
      button:disabled {
        opacity: 0.5;
        cursor: default;
      }
    `,
  ];

  protected override render(): TemplateResult | typeof nothing {
    const t = this.t;
    if (!t) {
      return nothing;
    }
    return html`
      <section>
        <h3>${t("transfer_export_heading")}</h3>
        <p class="notice">${t("transfer_export_notice")}</p>
        <button class="text" ?disabled=${this._busy} @click=${() => void this._export()}>
          ${t("transfer_export_button")}
        </button>
      </section>
      <section>
        <h3>${t("transfer_import_heading")}</h3>
        <p class="muted">${t("transfer_import_hint")}</p>
        <input
          type="file"
          accept="application/json,.json"
          ?disabled=${this._busy}
          @change=${(event: Event) => void this._choose(event)}
        />
        ${this._summary ? this._renderSummary(t, this._summary) : nothing}
      </section>
      ${this._error ? html`<p class="error" role="alert">${t(this._error)}</p>` : nothing}
      ${this._done ? html`<p role="status" aria-live="polite">${t(this._done)}</p>` : nothing}
    `;
  }

  private _renderSummary(t: Translate, summary: TransferSummary): TemplateResult {
    return html`
      <h3>${t("transfer_summary_heading")}</h3>
      <ul>
        <li>${t("transfer_summary_wallboxes", { count: summary.wallboxes })}</li>
        <li>${t("transfer_summary_vehicles", { count: summary.vehicles })}</li>
        <li>${t("transfer_summary_sessions", { count: summary.sessions })}</li>
        ${summary.sessions_by_year.map(
          (entry) =>
            html`<li>${t("transfer_summary_year", { year: entry.year, count: entry.count })}</li>`,
        )}
      </ul>
      <p class="notice">${t("transfer_summary_replace", { count: summary.replaced_sessions })}</p>
      ${summary.unresolved_roles > 0
        ? html`<p class="notice">
            ${t("transfer_summary_unresolved", { count: summary.unresolved_roles })}
          </p>`
        : nothing}
      <div class="actions">
        <button class="text" ?disabled=${this._busy} @click=${() => void this._confirm()}>
          ${t("transfer_confirm_button")}
        </button>
        <button class="text" ?disabled=${this._busy} @click=${() => this._cancel()}>
          ${t("transfer_cancel_button")}
        </button>
      </div>
    `;
  }

  private _reset(): void {
    this._error = null;
    this._done = null;
    this._summary = null;
    this._pending = null;
  }

  private async _export(): Promise<void> {
    const hass = this.hass;
    if (!hass || this._busy) {
      return;
    }
    this._reset();
    this._busy = true;
    try {
      const data = await exportData(hass);
      const blob = new Blob([serializeExport(data)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = exportFilename(new Date());
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      this._done = "transfer_export_done";
    } catch (error) {
      this._error = transferErrorKey(error);
    } finally {
      this._busy = false;
    }
  }

  // Reads the chosen file and asks the server what importing it would do.
  private async _choose(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    const hass = this.hass;
    this._reset();
    if (!file || !hass) {
      return;
    }
    if (isTooLarge(file.size)) {
      this._error = "transfer_error_too_large";
      input.value = "";
      return;
    }
    this._busy = true;
    try {
      const parsed = parseImportText(await file.text());
      if (!parsed.ok) {
        this._error = "transfer_error_invalid_format";
        return;
      }
      this._summary = await importData(hass, parsed.data, false);
      this._pending = parsed.data;
    } catch (error) {
      this._error = transferErrorKey(error);
    } finally {
      this._busy = false;
      input.value = "";
    }
  }

  private async _confirm(): Promise<void> {
    const hass = this.hass;
    const pending = this._pending;
    if (!hass || !pending || this._busy) {
      return;
    }
    this._busy = true;
    this._error = null;
    try {
      await importData(hass, pending, true);
      this._summary = null;
      this._pending = null;
      this._done = "transfer_import_done";
      this.dispatchEvent(new CustomEvent("ev-data-replaced", { bubbles: true, composed: true }));
    } catch (error) {
      this._error = transferErrorKey(error);
    } finally {
      this._busy = false;
    }
  }

  private _cancel(): void {
    this._reset();
  }
}
