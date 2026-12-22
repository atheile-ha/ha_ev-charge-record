import { LitElement, css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";
import { classMap } from "lit/directives/class-map.js";
import {
  checkOverlap,
  closeFollowup,
  resolveFlag,
  correctVehicle,
  createSession,
  deleteSession,
  getTransferStatus,
  listOpenSessions,
  listVehicles,
  listYear,
  mergeSessions,
  updateSession,
  type OverlapQuery,
  type SessionCreate,
} from "./api";
import { onConnectionReady, reconnectPlan } from "./connection";
import {
  EMPTY,
  formatCost,
  formatCostWhole,
  formatDateTime,
  formatDuration,
  formatDurationWhole,
  formatEnergy,
  formatEnergyWhole,
  monthName,
} from "./format";
import { loadTranslate, makeTranslate, type TextKey, type Translate } from "./i18n";
import { vehicleLabel } from "./labels";
import {
  odometerPayload,
  pruneSelection,
  sessionsWithoutOdometer,
  toggleSelection,
} from "./merge";
import {
  EMPTY_FILTERS,
  NO_CARD,
  UNASSIGNED,
  allowedViews,
  applyFilters,
  cardOptions,
  currentYearMonth,
  defaultState,
  effectiveView,
  hasActiveFilter,
  monthlySummaries,
  sessionsOfMonth,
  shiftMonth,
  summarizeYear,
  vehicleOptions,
  yearOptions,
  type Filters,
  type Option,
  type PanelState,
  type ViewId,
} from "./logic";
import { renderSessionBody, sessionBodyStyles } from "./session-body";
import {
  buildUpdatePayload,
  editStyles,
  canAcceptFollowup,
  canConfirmEstimate,
  canResolveFlag,
  fieldsForCorrection,
  fieldsForOpenSession,
  hasUpdatePayload,
  renderEditFields,
  renderVehicleSelect,
  type EditFieldName,
  type EditValues,
} from "./session-edit";
import { sharedStyles } from "./styles";
import type {
  ChargeType,
  HomeAssistant,
  MergeResult,
  MonthStats,
  Session,
  SessionLocation,
  SessionStatus,
  Summary,
  Vehicle,
  YearSummary,
} from "./types";

const REFRESH_INTERVAL_MS = 10 * 60 * 1000;
const NOTICE_DURATION_MS = 4000;

// Pseudo id under which the create-session form tracks its own busy and
// error state, alongside the per-session ids used by the other actions.
const CREATE_KEY = "__create__";

const OVERLAP_ERROR = "session_overlap";

// What a form would overlap, and whether the user accepted that.
interface OverlapState {
  query: string;
  sessions?: Session[];
  confirmed: boolean;
}

const vehicleKey = (id: string): string => `vehicle:${id}`;
const plugEndKey = (id: string): string => `plug_end:${id}`;

function isoOrUndefined(value: string | undefined): string | undefined {
  const date = new Date(value ?? "");
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

const CHEVRON_LEFT = "M15.41,16.58L10.83,12L15.41,7.42L14,6L8,12L14,18L15.41,16.58Z";
const CHEVRON_RIGHT = "M8.59,16.58L13.17,12L8.59,7.42L10,6L16,12L10,18L8.59,16.58Z";

const VIEWS: { id: ViewId; label: TextKey }[] = [
  { id: "overview", label: "view_overview" },
  { id: "detail", label: "view_detail" },
  { id: "correction", label: "view_correction" },
  { id: "transfer", label: "view_transfer" },
];
const LOCATIONS: SessionLocation[] = ["home", "home_no_wallbox", "external"];
const CHARGE_TYPES: ChargeType[] = ["ac", "dc", "unknown"];
const STATUSES: SessionStatus[] = ["complete", "followup_open", "flagged"];

type Metric = "energy" | "cost" | "duration";
const METRICS: { id: Metric; label: TextKey }[] = [
  { id: "energy", label: "total_energy" },
  { id: "cost", label: "total_cost" },
  { id: "duration", label: "total_duration" },
];

function icon(path: string): TemplateResult {
  return html`<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
    <path d=${path} fill="currentColor"></path>
  </svg>`;
}

// The shared body of the panel and of ev-charging-panel-card. It does not know
// which of the two it sits in; both pass the same properties and listen for
// the same event.
export class EvChargingPanelView extends LitElement {
  @property({ attribute: false }) public hass?: HomeAssistant;
  @property({ attribute: false }) public initialState?: Partial<PanelState>;

  @state() private _state?: PanelState;
  @state() private _t?: Translate;
  @state() private _yearSessions?: Session[];
  @state() private _years: number[] = [];
  @state() private _vehicles: Vehicle[] = [];
  @state() private _failed = false;
  @state() private _transferEnabled = false;
  @state() private _metric: Metric = "energy";

  @state() private _openSessions?: Session[];
  @state() private _editingId: string | null = null;
  @state() private _editValues: Record<string, EditValues> = {};
  @state() private _vehicleDraft: Record<string, string> = {};
  @state() private _busyId: string | null = null;
  @state() private _editError: Record<string, string> = {};
  @state() private _creating = false;
  @state() private _createValues: Record<string, string> = {};
  @state() private _notice: string | null = null;
  @state() private _overlaps: Record<string, OverlapState> = {};
  private _noticeTimer?: number;

  @state() private _mergeSelection: string[] = [];
  @state() private _mergeOdometer: Record<string, string> = {};
  @state() private _mergeCheck?: MergeResult;
  @state() private _mergeConfirming = false;
  @state() private _mergeBusy = false;
  @state() private _mergeFailed = false;
  private _mergeYear?: number;
  private _mergeRequest = 0;

  private _started = false;
  private _yearKey?: number;
  private _openRequested = false;
  private _timer?: number;
  private _connectionUnsub?: () => void;

  public override connectedCallback(): void {
    super.connectedCallback();
    this._timer = window.setInterval(() => this._refresh(), REFRESH_INTERVAL_MS);
    if (this.hass) {
      this._watchConnection(this.hass);
    }
  }

  public override disconnectedCallback(): void {
    window.clearInterval(this._timer);
    window.clearTimeout(this._noticeTimer);
    this._connectionUnsub?.();
    this._connectionUnsub = undefined;
    super.disconnectedCallback();
  }

  protected override shouldUpdate(changed: PropertyValues): boolean {
    const onlyHass = changed.size === 1 && changed.has("hass");
    return !(onlyHass && this._state !== undefined);
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (changed.has("hass") && this.hass && this._state === undefined) {
      const initial = this.initialState;
      this._state = {
        ...defaultState(new Date(), this.hass.config.time_zone),
        ...initial,
        filters: { ...EMPTY_FILTERS, ...initial?.filters },
      };
    }
    this._sync();
  }

  private _sync(): void {
    const hass = this.hass;
    const state = this._state;
    if (!hass || !state) {
      return;
    }
    this._watchConnection(hass);
    if (this._mergeYear !== state.year) {
      this._mergeYear = state.year;
      this._resetMerge();
    }
    if (!this._started) {
      this._started = true;
      void this._loadShared(hass, false);
    }
    if (this._yearKey !== state.year) {
      this._yearKey = state.year;
      this._yearSessions = undefined;
      void this._loadYear(hass, state.year, false);
    }
    if (this._view(state) === "correction" && !this._openRequested) {
      this._openRequested = true;
      void this._loadOpenSessions(hass, false);
    }
  }

  private _refresh(): void {
    const hass = this.hass;
    const state = this._state;
    if (!hass || !state || !this._started || this._failed) {
      return;
    }
    void this._loadShared(hass, true);
    void this._loadYear(hass, state.year, true);
    if (this._view(state) === "correction") {
      void this._loadOpenSessions(hass, true);
    }
  }

  private _fail(error: unknown, silent: boolean): void {
    console.error("ev_charging: loading data failed", error);
    if (!silent) {
      this._failed = true;
    }
  }

  private _retry(): void {
    this._failed = false;
    this._started = false;
    this._yearKey = undefined;
    this._openRequested = false;
    this.requestUpdate();
  }

  // Once the connection is back, a failed view starts over and every other
  // view loads its data again, the shown one and those cached before.
  private _watchConnection(hass: HomeAssistant): void {
    if (this._connectionUnsub) {
      return;
    }
    this._connectionUnsub = onConnectionReady(hass, () => this._onReconnect());
  }

  private _onReconnect(): void {
    const hass = this.hass;
    const plan = reconnectPlan({
      started: this._started,
      failed: this._failed,
      year: this._yearKey,
      open: this._openRequested,
    });
    if (plan.kind === "retry") {
      this._retry();
      return;
    }
    if (plan.kind === "none" || !hass) {
      return;
    }
    void this._loadShared(hass, true);
    if (plan.year !== undefined) {
      void this._loadYear(hass, plan.year, true);
    }
    if (plan.open) {
      void this._loadOpenSessions(hass, true);
    }
  }

  private async _loadShared(hass: HomeAssistant, silent: boolean): Promise<void> {
    try {
      this._t = await loadTranslate(hass);
    } catch (error) {
      this._t = makeTranslate({});
      this._fail(error, silent);
      return;
    }
    try {
      this._vehicles = await listVehicles(hass);
    } catch (error) {
      this._fail(error, silent);
    }
    // The backup tab is only offered to administrators; for everyone else
    // the switch is not even asked for.
    if (hass.user?.is_admin === true) {
      try {
        this._transferEnabled = await getTransferStatus(hass);
      } catch {
        this._transferEnabled = false;
      }
    }
  }

  private async _loadYear(hass: HomeAssistant, year: number, silent: boolean): Promise<void> {
    try {
      const result = await listYear(hass, year);
      if (this._yearKey === year) {
        this._yearSessions = result.sessions;
        this._years = result.years;
        const kept = pruneSelection(this._mergeSelection, result.sessions);
        if (kept.length !== this._mergeSelection.length) {
          this._mergeSelection = kept;
          this._mergeConfirming = false;
          void this._checkMerge();
        }
      }
    } catch (error) {
      if (this._yearKey === year) {
        this._fail(error, silent);
      }
    }
  }

  private async _loadOpenSessions(hass: HomeAssistant, silent: boolean): Promise<void> {
    try {
      this._openSessions = await listOpenSessions(hass);
    } catch (error) {
      this._fail(error, silent);
    }
  }

  private _setState(patch: Partial<PanelState>): void {
    if (!this._state) {
      return;
    }
    this._state = { ...this._state, ...patch };
    this.dispatchEvent(new CustomEvent("ev-state-changed", { detail: this._state }));
  }

  private _setFilter(key: keyof Filters, value: string): void {
    if (this._state) {
      this._setState({ filters: { ...this._state.filters, [key]: value } });
    }
  }

  private _shift(delta: number): void {
    if (this._state) {
      this._setState(shiftMonth(this._state.year, this._state.month, delta));
    }
  }

  // The view shown to this user; the correction view only for administrators.
  private _view(state: PanelState): ViewId {
    return effectiveView(state.view, this.hass?.user?.is_admin === true, this._transferEnabled);
  }

  protected override render(): TemplateResult | typeof nothing {
    const state = this._state;
    if (!state || !this.hass) {
      return nothing;
    }
    if (this._failed) {
      return this._renderError(this._t ?? makeTranslate({}));
    }
    const t = this._t;
    if (!t) {
      return html`<div class="spinner" role="progressbar"></div>`;
    }
    if (this._view(state) === "transfer") {
      return html`
        <div class="view">
          ${this._renderTabs(t, state)}
          <ev-charging-transfer
            .hass=${this.hass}
            .t=${t}
            @ev-data-replaced=${() => this._retry()}
          ></ev-charging-transfer>
        </div>
      `;
    }
    return html`
      <div class="view">
        ${this._renderTabs(t, state)}
        ${this._renderFilters(t, state)}
        ${this._renderPeriod(t, state)}
        ${this._view(state) === "overview"
          ? this._renderOverview(t, state)
          : this._view(state) === "detail"
            ? this._renderDetail(t, state)
            : this._renderCorrection(t, state)}
        <p class="hint muted">${t("multi_day_hint")} ${t("estimate_hint")}</p>
        ${this._notice
          ? html`<div class="notice" role="status" aria-live="polite">${this._notice}</div>`
          : nothing}
      </div>
    `;
  }

  private _renderError(t: Translate): TemplateResult {
    return html`<div class="message">
      <span>${t("load_error")}</span>
      <button class="text" @click=${() => this._retry()}>${t("retry")}</button>
    </div>`;
  }

  private _renderTabs(t: Translate, state: PanelState): TemplateResult {
    const shown = this._view(state);
    const allowed = allowedViews(this.hass?.user?.is_admin === true, this._transferEnabled);
    return html`<nav class="tabs">
      ${VIEWS.filter((view) => allowed.includes(view.id)).map(
        (view) => html`<button
          class=${classMap({ tab: true, active: view.id === shown })}
          aria-current=${view.id === shown ? "page" : "false"}
          @click=${() => this._setState({ view: view.id })}
        >
          ${t(view.label)}
        </button>`,
      )}
    </nav>`;
  }

  private _renderPeriod(t: Translate, state: PanelState): TemplateResult {
    const hass = this.hass!;
    const locale = hass.locale.language;
    const current = currentYearMonth(new Date(), hass.config.time_zone);
    const years = yearOptions(this._years, current.year, state.year);
    return html`<div class="period">
      <button class="icon" aria-label=${t("period_previous")} @click=${() => this._shift(-1)}>
        ${icon(CHEVRON_LEFT)}
      </button>
      <select
        aria-label=${t("period_month")}
        @change=${(event: Event) =>
          this._setState({ month: Number((event.target as HTMLSelectElement).value) })}
      >
        ${Array.from({ length: 12 }, (_, index) => index + 1).map(
          (month) =>
            html`<option value=${month} .selected=${month === state.month}>
              ${monthName(month, locale, "long")}
            </option>`,
        )}
      </select>
      <select
        aria-label=${t("period_year")}
        @change=${(event: Event) =>
          this._setState({ year: Number((event.target as HTMLSelectElement).value) })}
      >
        ${years.map(
          (year) => html`<option value=${year} .selected=${year === state.year}>${year}</option>`,
        )}
      </select>
      <button class="icon" aria-label=${t("period_next")} @click=${() => this._shift(1)}>
        ${icon(CHEVRON_RIGHT)}
      </button>
    </div>`;
  }

  private _renderTiles(t: Translate, month: Summary): TemplateResult {
    const hass = this.hass!;
    const locale = hass.locale.language;
    const tiles: [TextKey, string][] = [
      ["total_energy", formatEnergy(month.energy_kwh, locale, month.energy_is_estimate)],
      ["total_cost", formatCost(month.cost, locale, hass.config.currency)],
      ["total_duration", formatDuration(month.charge_duration_min)],
      ["total_sessions", String(month.count)],
      ["open_followups", String(month.open_followups)],
      ["total_not_deliverable", String(month.not_deliverable)],
    ];
    return html`<div class="tiles">
      ${tiles.map(
        ([label, value]) => html`<div class="tile">
          <span class="tile-label muted">${t(label)}</span>
          <span class="tile-value">${value}</span>
        </div>`,
      )}
    </div>`;
  }

  // Sessions of the selected year that pass the filters.
  private _filteredYear(state: PanelState): Session[] {
    return applyFilters(this._yearSessions ?? [], state.filters);
  }

  private _renderOverview(t: Translate, state: PanelState): TemplateResult {
    if (!this._yearSessions) {
      return html`<div class="spinner" role="progressbar"></div>`;
    }
    const filtered = this._filteredYear(state);
    const zone = this.hass!.config.time_zone;
    const months = monthlySummaries(filtered, zone);
    return html`
      ${this._renderTiles(t, months[state.month - 1])}
      ${this._renderChart(t, state, months)}
      ${this._renderYearSummary(t, state, summarizeYear(filtered))}
    `;
  }

  private _metricValue(month: MonthStats): number {
    switch (this._metric) {
      case "cost":
        return month.cost;
      case "duration":
        return month.charge_duration_min;
      default:
        return month.energy_kwh;
    }
  }

  private _formatMetric(month: MonthStats): string {
    const hass = this.hass!;
    const locale = hass.locale.language;
    switch (this._metric) {
      case "cost":
        return formatCostWhole(month.cost, locale, hass.config.currency);
      case "duration":
        return formatDurationWhole(month.charge_duration_min);
      default:
        return formatEnergyWhole(month.energy_kwh, locale, month.energy_is_estimate);
    }
  }

  private _renderChart(t: Translate, state: PanelState, months: MonthStats[]): TemplateResult {
    const locale = this.hass!.locale.language;
    const maximum = Math.max(...months.map((month) => this._metricValue(month)), 0);
    return html`<section class="chart">
      <div class="chart-head">
        <h3>${t("chart_title", { year: state.year })}</h3>
        <label class="metric">
          <span class="muted">${t("chart_metric")}</span>
          <select
            @change=${(event: Event) => {
              this._metric = (event.target as HTMLSelectElement).value as Metric;
            }}
          >
            ${METRICS.map(
              (metric) =>
                html`<option value=${metric.id} .selected=${metric.id === this._metric}>
                  ${t(metric.label)}
                </option>`,
            )}
          </select>
        </label>
      </div>
      <div class="plot">
        ${months.map((month) => {
          const share = maximum > 0 ? (this._metricValue(month) / maximum) * 100 : 0;
          const name = monthName(month.month, locale, "long");
          const value = month.count === 0 ? EMPTY : this._formatMetric(month);
          return html`<button
            class=${classMap({ bar: true, selected: month.month === state.month })}
            title=${`${name}: ${value}`}
            aria-label=${`${name}: ${value}`}
            aria-pressed=${month.month === state.month ? "true" : "false"}
            @click=${() => this._setState({ month: month.month })}
          >
            <span class="fill-area"><span class="fill" style=${`height:${share}%`}></span></span>
            <span class="bar-label muted">${monthName(month.month, locale, "short")}</span>
            <span class="bar-value">${value}</span>
          </button>`;
        })}
      </div>
    </section>`;
  }

  private _renderYearSummary(t: Translate, state: PanelState, summary: YearSummary): TemplateResult {
    const hass = this.hass!;
    const locale = hass.locale.language;
    const scopes: [TextKey, Summary][] = [
      ["scope_total", summary.all],
      ["scope_internal", summary.internal],
      ["scope_external", summary.external],
    ];
    const rows: [TextKey, (scope: Summary) => string][] = [
      ["total_energy", (s) => formatEnergyWhole(s.energy_kwh, locale, s.energy_is_estimate)],
      ["total_cost", (s) => formatCostWhole(s.cost, locale, hass.config.currency)],
      ["total_duration", (s) => formatDurationWhole(s.charge_duration_min)],
      ["total_sessions", (s) => String(s.count)],
    ];
    return html`<section class="year-summary">
      <h3>${t("year_summary_title", { year: state.year })}</h3>
      <table>
        <thead>
          <tr>
            <th></th>
            ${scopes.map(([label]) => html`<th class="num">${t(label)}</th>`)}
          </tr>
        </thead>
        <tbody>
          ${rows.map(
            ([label, format]) => html`<tr>
              <th>${t(label)}</th>
              ${scopes.map(([, scope]) => html`<td class="num">${format(scope)}</td>`)}
            </tr>`,
          )}
        </tbody>
      </table>
    </section>`;
  }

  private _renderFilters(t: Translate, state: PanelState): TemplateResult {
    const sessions = this._yearSessions ?? [];
    const filters = state.filters;
    const vehicles: Option[] = [
      ...vehicleOptions(this._vehicles, sessions),
      { value: UNASSIGNED, label: t("unassigned") },
    ];
    const cards: Option[] = [
      { value: NO_CARD, label: t("filter_no_card") },
      ...cardOptions(
        this._vehicles.flatMap((vehicle) => vehicle.cards),
        sessions,
        filters.card,
      ),
    ];
    return html`<div class="filters">
      ${this._renderFilter(t("filter_vehicle"), "vehicle", vehicles, t)}
      ${this._renderFilter(
        t("filter_location"),
        "location",
        LOCATIONS.map((value) => ({ value, label: t(`location_${value}`) })),
        t,
      )}
      ${this._renderFilter(
        t("filter_charge_type"),
        "chargeType",
        CHARGE_TYPES.map((value) => ({ value, label: t(`charge_type_${value}`) })),
        t,
      )}
      ${this._renderFilter(t("filter_card"), "card", cards, t)}
      ${this._renderFilter(
        t("filter_status"),
        "status",
        STATUSES.map((value) => ({ value, label: t(`status_${value}`) })),
        t,
      )}
      ${hasActiveFilter(filters)
        ? html`<button
            class="text reset"
            @click=${() => this._setState({ filters: { ...EMPTY_FILTERS } })}
          >
            ${t("filter_reset")}
          </button>`
        : nothing}
    </div>`;
  }

  private _renderDetail(t: Translate, state: PanelState): TemplateResult {
    if (!this._yearSessions) {
      return html`<div class="spinner" role="progressbar"></div>`;
    }
    const zone = this.hass!.config.time_zone;
    const ofMonth = sessionsOfMonth(this._yearSessions, state.month, zone);
    const visible = applyFilters(ofMonth, state.filters);
    return html`
      <p class="count muted">
        ${t("filter_count", { shown: visible.length, total: ofMonth.length })}
      </p>
      ${visible.length === 0
        ? html`<div class="message">
            ${ofMonth.length === 0 ? t("no_sessions") : t("no_sessions_filtered")}
          </div>`
        : this._renderTable(visible, t)}
    `;
  }

  // ----------------------------------------------------------- nacherfassung

  private _setDraft(id: string, field: EditFieldName, value: string): void {
    this._editValues = { ...this._editValues, [id]: { ...this._editValues[id], [field]: value } };
  }

  private _setVehicleDraft(id: string, value: string): void {
    this._vehicleDraft = { ...this._vehicleDraft, [id]: value };
    void this._checkOverlap(
      vehicleKey(id),
      value ? { session_id: id, vehicle_id: value } : undefined,
    );
  }

  private _setEditField(id: string, field: EditFieldName, value: string): void {
    this._setDraft(id, field, value);
    if (field === "plug_end") {
      const end = isoOrUndefined(value);
      void this._checkOverlap(plugEndKey(id), end ? { session_id: id, plug_end: end } : undefined);
    }
  }

  // Asks what a form would overlap. Only the answer to the latest request for
  // a form is kept; without a complete request the warning is dropped.
  private async _checkOverlap(key: string, query: OverlapQuery | undefined): Promise<void> {
    if (!query || !this.hass) {
      this._overlaps = EvChargingPanelView._omit(this._overlaps, key);
      return;
    }
    const text = JSON.stringify(query);
    if (this._overlaps[key]?.query === text) {
      return;
    }
    this._overlaps = { ...this._overlaps, [key]: { query: text, confirmed: false } };
    try {
      const sessions = await checkOverlap(this.hass, query);
      if (this._overlaps[key]?.query === text) {
        this._overlaps = {
          ...this._overlaps,
          [key]: { query: text, sessions, confirmed: false },
        };
      }
    } catch (error) {
      // The write checks again itself and rejects an unconfirmed overlap.
      console.error("ev_charging: checking for overlaps failed", error);
      this._overlaps = EvChargingPanelView._omit(this._overlaps, key);
    }
  }

  // Whether saving has to wait: for the answer, or for the confirmation.
  private _overlapBlocks(key: string): boolean {
    const entry = this._overlaps[key];
    if (!entry) {
      return false;
    }
    return entry.sessions === undefined || (entry.sessions.length > 0 && !entry.confirmed);
  }

  private _overlapConfirmed(key: string): boolean {
    const entry = this._overlaps[key];
    return Boolean(entry?.confirmed && entry.sessions?.length);
  }

  private _renderOverlap(key: string, t: Translate): TemplateResult | typeof nothing {
    const entry = this._overlaps[key];
    if (!entry?.sessions?.length) {
      return nothing;
    }
    const locale = this.hass!.locale.language;
    const zone = this.hass!.config.time_zone;
    return html`<div class="overlap" role="alert">
      <span>${t("overlap_warning")}</span>
      <ul>
        ${entry.sessions.map(
          (session) =>
            html`<li>
              ${formatDateTime(session.plug_start, locale, zone)} –
              ${formatDateTime(session.plug_end, locale, zone)}
            </li>`,
        )}
      </ul>
      <label class="edit-row edit-check">
        <input
          type="checkbox"
          .checked=${entry.confirmed}
          @change=${(event: Event) => {
            const confirmed = (event.target as HTMLInputElement).checked;
            this._overlaps = { ...this._overlaps, [key]: { ...entry, confirmed } };
          }}
        />
        <span>${t("overlap_confirm")}</span>
      </label>
    </div>`;
  }

  private static _omit<T>(record: Record<string, T>, id: string): Record<string, T> {
    const next = { ...record };
    delete next[id];
    return next;
  }

  // The server rejected a save: ask again, so the confirmation is offered.
  private _recheckOverlaps(keys: string[]): void {
    for (const key of keys) {
      const query = this._overlaps[key]?.query;
      if (query !== undefined) {
        this._overlaps = EvChargingPanelView._omit(this._overlaps, key);
        void this._checkOverlap(key, JSON.parse(query) as OverlapQuery);
      }
    }
  }

  private async _run(
    id: string,
    action: () => Promise<unknown>,
    reload: () => Promise<void>,
  ): Promise<boolean> {
    this._busyId = id;
    try {
      await action();
      this._editValues = EvChargingPanelView._omit(this._editValues, id);
      this._editError = EvChargingPanelView._omit(this._editError, id);
      if (this._editingId === id) {
        this._editingId = null;
      }
      for (const key of [id, vehicleKey(id), plugEndKey(id)]) {
        this._overlaps = EvChargingPanelView._omit(this._overlaps, key);
      }
      this._showNotice(this._t?.("edit_saved") ?? "");
      await reload();
      return true;
    } catch (error) {
      console.error("ev_charging: session correction failed", error);
      const overlap = (error as { code?: string }).code === OVERLAP_ERROR;
      const text = this._t?.(overlap ? "edit_overlap_error" : "edit_error") ?? "error";
      this._editError = { ...this._editError, [id]: text };
      if (overlap) {
        this._recheckOverlaps([id, vehicleKey(id), plugEndKey(id)]);
      }
      return false;
    } finally {
      this._busyId = null;
    }
  }

  // Shows a short confirmation that disappears on its own.
  private _showNotice(text: string): void {
    window.clearTimeout(this._noticeTimer);
    this._notice = text;
    this._noticeTimer = window.setTimeout(() => {
      this._notice = null;
    }, NOTICE_DURATION_MS);
  }

  private async _saveUpdate(session: Session, reload: () => Promise<void>): Promise<void> {
    const payload = buildUpdatePayload(this._editValues[session.id] ?? {});
    if (Object.keys(payload).length === 0) {
      return;
    }
    if (this._overlapConfirmed(plugEndKey(session.id))) {
      payload.confirm_overlap = true;
    }
    await this._run(session.id, () => updateSession(this.hass!, session.id, payload), reload);
  }

  private async _confirmEstimate(session: Session, reload: () => Promise<void>): Promise<void> {
    await this._run(
      session.id,
      () => updateSession(this.hass!, session.id, { estimate_confirmed: true }),
      reload,
    );
  }

  private async _saveVehicle(session: Session, reload: () => Promise<void>): Promise<void> {
    const vehicleId = this._vehicleDraft[session.id];
    if (!vehicleId) {
      return;
    }
    const confirmed = this._overlapConfirmed(vehicleKey(session.id));
    await this._run(
      session.id,
      () => correctVehicle(this.hass!, session.id, vehicleId, confirmed),
      reload,
    );
  }

  private async _accept(session: Session, reload: () => Promise<void>): Promise<void> {
    await this._run(session.id, () => closeFollowup(this.hass!, session.id), reload);
  }

  private async _resolve(session: Session, reload: () => Promise<void>): Promise<void> {
    await this._run(session.id, () => resolveFlag(this.hass!, session.id), reload);
  }

  private async _remove(session: Session, reload: () => Promise<void>): Promise<void> {
    if (!window.confirm(this._t?.("edit_delete_confirm") ?? "")) {
      return;
    }
    this._editingId = null;
    await this._run(
      session.id,
      async () => {
        await deleteSession(this.hass!, session.id);
      },
      reload,
    );
  }

  // The open follow-ups over all years, independent of the chosen month and
  // the filters, at the top of the correction view.
  private _renderFollowup(t: Translate, reload: () => Promise<void>): TemplateResult {
    const sessions = this._openSessions;
    return html`<section class="followup-section">
      <h3>${t("view_followup")}</h3>
      ${!sessions
        ? html`<div class="spinner" role="progressbar"></div>`
        : sessions.length === 0
          ? html`<div class="message">${t("followup_empty")}</div>`
          : html`<div class="followup-list">
              ${sessions.map((session) => this._renderFollowupRow(session, t, reload))}
            </div>`}
    </section>`;
  }

  private _renderFollowupRow(
    session: Session,
    t: Translate,
    reload: () => Promise<void>,
  ): TemplateResult {
    const hass = this.hass!;
    const locale = hass.locale.language;
    const zone = hass.config.time_zone;
    const fields = fieldsForOpenSession(session);
    const values = this._editValues[session.id] ?? {};
    const busy = this._busyId === session.id;
    const error = this._editError[session.id];
    return html`<div class="followup-row">
      <div class="followup-head">
        <span class=${classMap({ vehicle: true, unassigned: session.vehicle_id === null })}
          >${vehicleLabel(session, t)}</span
        >
        <span class="muted">${formatDateTime(session.plug_start, locale, zone)}</span>
        <span class="chip">${t(`location_${session.location}`)}</span>
        ${session.status === "flagged"
          ? html`<span class="chip alert">${t("status_flagged")}</span>`
          : nothing}
        ${session.identification_conflict
          ? html`<span class="chip alert">${t("flag_identification_conflict")}</span>`
          : nothing}
        ${session.location_conflict
          ? html`<span class="chip alert">${t("flag_location_conflict")}</span>`
          : nothing}
        ${session.overlap_conflict
          ? html`<span class="chip alert">${t("flag_overlap_conflict")}</span>`
          : nothing}
      </div>
      ${session.open_fields.includes("vehicle_id")
        ? html`<div class="edit-vehicle">
            ${renderVehicleSelect(
              this._vehicles,
              this._vehicleDraft[session.id] ?? "",
              (value) => this._setVehicleDraft(session.id, value),
              t,
            )}
            <button
              class="text"
              ?disabled=${busy ||
              !this._vehicleDraft[session.id] ||
              this._overlapBlocks(vehicleKey(session.id))}
              @click=${() => this._saveVehicle(session, reload)}
            >
              ${t("edit_assign_vehicle")}
            </button>
          </div>`
        : nothing}
      ${this._renderOverlap(vehicleKey(session.id), t)}
      ${fields.length > 0
        ? renderEditFields(
            session,
            fields,
            values,
            (field, value) => this._setEditField(session.id, field, value),
            t,
          )
        : nothing}
      ${this._renderOverlap(plugEndKey(session.id), t)}
      <div class="edit-actions">
        ${fields.length > 0
          ? html`<button
              class="text"
              ?disabled=${busy ||
              !hasUpdatePayload(values) ||
              this._overlapBlocks(plugEndKey(session.id))}
              @click=${() => this._saveUpdate(session, reload)}
            >
              ${t("edit_save")}
            </button>`
          : nothing}
        ${this._renderConfirmEstimate(session, t, reload)}
        ${canResolveFlag(session)
          ? html`<button class="text" ?disabled=${busy} @click=${() => this._resolve(session, reload)}>
              ${t("edit_resolve_flag")}
            </button>`
          : nothing}
        ${canAcceptFollowup(session)
          ? html`<button class="text" ?disabled=${busy} @click=${() => this._accept(session, reload)}>
              ${t("edit_accept")}
            </button>`
          : nothing}
        ${error ? html`<span class="edit-message error">${error}</span>` : nothing}
      </div>
    </div>`;
  }

  private _renderConfirmEstimate(
    session: Session,
    t: Translate,
    reload: () => Promise<void>,
  ): TemplateResult | typeof nothing {
    if (!canConfirmEstimate(session)) {
      return nothing;
    }
    const energy = formatEnergy(
      session.energy_kwh,
      this.hass!.locale.language,
      session.energy_is_estimate,
    );
    return html`<button
      class="text"
      ?disabled=${this._busyId === session.id}
      @click=${() => this._confirmEstimate(session, reload)}
    >
      ${t("edit_confirm_estimate", { energy })}
    </button>`;
  }

  // -------------------------------------------------------------- korrektur

  private _toggleEdit(id: string): void {
    this._editingId = this._editingId === id ? null : id;
  }

  private _toggleCreate(): void {
    this._creating = !this._creating;
    if (!this._creating) {
      this._createValues = {};
      this._overlaps = EvChargingPanelView._omit(this._overlaps, CREATE_KEY);
    }
  }

  private async _createNew(reload: () => Promise<void>): Promise<void> {
    const values = this._createValues;
    if (!values.location || !values.plug_start || !values.plug_end) {
      return;
    }
    const fields: SessionCreate = {
      location: values.location as SessionLocation,
      plug_start: new Date(values.plug_start).toISOString(),
      plug_end: new Date(values.plug_end).toISOString(),
    };
    if (values.vehicle_id) fields.vehicle_id = values.vehicle_id;
    if (values.soc_start) fields.soc_start = Number(values.soc_start);
    if (values.soc_end) fields.soc_end = Number(values.soc_end);
    if (values.odometer_km) fields.odometer_km = Number(values.odometer_km);
    if (values.energy_billed_kwh) fields.energy_billed_kwh = Number(values.energy_billed_kwh);
    if (values.charge_type) fields.charge_type = values.charge_type as ChargeType;
    if (values.cost) fields.cost = Number(values.cost);
    if (values.address) fields.address = values.address;
    if (values.note) fields.note = values.note;
    if (values.provider) fields.provider = values.provider;
    if (this._overlapConfirmed(CREATE_KEY)) fields.confirm_overlap = true;
    // A rejected entry stays in the form.
    if (await this._run(CREATE_KEY, () => createSession(this.hass!, fields), reload)) {
      this._creating = false;
      this._createValues = {};
    }
  }

  private _renderCorrection(t: Translate, state: PanelState): TemplateResult {
    if (!this._yearSessions) {
      return html`<div class="spinner" role="progressbar"></div>`;
    }
    const zone = this.hass!.config.time_zone;
    const ofMonth = sessionsOfMonth(this._yearSessions, state.month, zone);
    const visible = applyFilters(ofMonth, state.filters);
    // A change can affect both lists: the follow-ups and the sessions of the month.
    const reload = async (): Promise<void> => {
      await Promise.all([
        this._loadOpenSessions(this.hass!, true),
        this._loadYear(this.hass!, state.year, true),
      ]);
    };
    return html`
      ${this._renderFollowup(t, reload)}
      <div class="edit-actions">
        <button class="text" @click=${() => this._toggleCreate()}>
          ${t("edit_new_session")}
        </button>
      </div>
      ${this._creating ? this._renderCreateForm(t, reload) : nothing}
      ${this._renderMergeBar(t, reload)}
      <p class="count muted">
        ${t("filter_count", { shown: visible.length, total: ofMonth.length })}
      </p>
      ${visible.length === 0
        ? html`<div class="message">
            ${ofMonth.length === 0 ? t("no_sessions") : t("no_sessions_filtered")}
          </div>`
        : this._renderCorrectionTable(visible, t, reload)}
    `;
  }

  private _renderCorrectionTable(
    sessions: Session[],
    t: Translate,
    reload: () => Promise<void>,
  ): TemplateResult {
    return html`<div class="correction-table">
      <div class="head" role="row">
        <span>${t("col_date")}</span>
        <span>${t("filter_vehicle")}</span>
        <span>${t("filter_location")}</span>
        <span>${t("filter_charge_type")}</span>
        <span class="num">${t("total_energy")}</span>
        <span class="num">${t("total_cost")}</span>
        <span class="num">${t("total_duration")}</span>
        <span>${t("filter_status")}</span>
      </div>
      ${sessions.map((session) => this._renderCorrectionRow(session, t, reload))}
    </div>`;
  }

  private _renderCorrectionRow(
    session: Session,
    t: Translate,
    reload: () => Promise<void>,
  ): TemplateResult {
    const editing = this._editingId === session.id;
    const error = this._editError[session.id];
    return html`<div class="correction-item">
      ${this._renderSession(session, t)}
      <div class="edit-actions">
        <label class="merge-select">
          <input
            type="checkbox"
            .checked=${this._mergeSelection.includes(session.id)}
            ?disabled=${this._mergeBusy}
            @change=${() => this._toggleMerge(session.id)}
          />
          ${t("merge_select")}
        </label>
        <button class="text" @click=${() => this._toggleEdit(session.id)}>
          ${t(editing ? "edit_cancel" : "edit_edit")}
        </button>
        <button
          class="text danger"
          ?disabled=${this._busyId === session.id}
          @click=${() => this._remove(session, reload)}
        >
          ${t("edit_delete")}
        </button>
        ${error ? html`<span class="edit-message error">${error}</span>` : nothing}
      </div>
      ${editing ? this._renderCorrectionForm(session, t, reload) : nothing}
    </div>`;
  }

  private _renderCorrectionForm(
    session: Session,
    t: Translate,
    reload: () => Promise<void>,
  ): TemplateResult {
    const values = this._editValues[session.id] ?? {};
    const busy = this._busyId === session.id;
    const fields = fieldsForCorrection(session);
    const vehicleDraft = this._vehicleDraft[session.id] ?? session.vehicle_id ?? "";
    return html`<div class="edit-form">
      <div class="edit-vehicle">
        ${renderVehicleSelect(
          this._vehicles,
          vehicleDraft,
          (value) => this._setVehicleDraft(session.id, value),
          t,
        )}
        <button
          class="text"
          ?disabled=${busy ||
          !vehicleDraft ||
          vehicleDraft === session.vehicle_id ||
          this._overlapBlocks(vehicleKey(session.id))}
          @click=${() => this._saveVehicle(session, reload)}
        >
          ${t("edit_assign_vehicle")}
        </button>
      </div>
      ${this._renderOverlap(vehicleKey(session.id), t)}
      ${renderEditFields(
        session,
        fields,
        values,
        (field, value) => this._setEditField(session.id, field, value),
        t,
      )}
      ${this._renderOverlap(plugEndKey(session.id), t)}
      <div class="edit-actions">
        <button
          class="text"
          ?disabled=${busy ||
          !hasUpdatePayload(values) ||
          this._overlapBlocks(plugEndKey(session.id))}
          @click=${() => this._saveUpdate(session, reload)}
        >
          ${t("edit_save")}
        </button>
        ${this._renderConfirmEstimate(session, t, reload)}
        ${canResolveFlag(session)
          ? html`<button class="text" ?disabled=${busy} @click=${() => this._resolve(session, reload)}>
              ${t("edit_resolve_flag")}
            </button>`
          : nothing}
        ${canAcceptFollowup(session)
          ? html`<button class="text" ?disabled=${busy} @click=${() => this._accept(session, reload)}>
              ${t("edit_accept")}
            </button>`
          : nothing}
      </div>
    </div>`;
  }

  // ------------------------------------------------------------------- merge

  private _resetMerge(): void {
    this._mergeRequest += 1;
    this._mergeSelection = [];
    this._mergeOdometer = {};
    this._mergeCheck = undefined;
    this._mergeConfirming = false;
    this._mergeFailed = false;
  }

  private _toggleMerge(id: string): void {
    this._mergeSelection = toggleSelection(this._mergeSelection, id);
    this._mergeConfirming = false;
    void this._checkMerge();
  }

  private _setMergeOdometer(id: string, value: string): void {
    this._mergeOdometer = { ...this._mergeOdometer, [id]: value };
    this._mergeConfirming = false;
    void this._checkMerge();
  }

  private _mergeOdometerPayload(): Record<string, number> {
    const missing = sessionsWithoutOdometer(this._mergeSelection, this._yearSessions ?? []);
    return odometerPayload(missing, this._mergeOdometer);
  }

  // Asks the server whether the selection may be merged and what the result
  // would be. Only the answer to the latest request is kept.
  private async _checkMerge(): Promise<void> {
    const request = ++this._mergeRequest;
    this._mergeCheck = undefined;
    this._mergeFailed = false;
    if (this._mergeSelection.length === 0 || !this.hass) {
      return;
    }
    try {
      const result = await mergeSessions(
        this.hass,
        this._mergeSelection,
        this._mergeOdometerPayload(),
        true,
      );
      if (request === this._mergeRequest) {
        this._mergeCheck = result;
      }
    } catch (error) {
      console.error("ev_charging: checking the merge failed", error);
      if (request === this._mergeRequest) {
        this._mergeFailed = true;
      }
    }
  }

  private async _confirmMerge(reload: () => Promise<void>): Promise<void> {
    this._mergeBusy = true;
    try {
      await mergeSessions(this.hass!, this._mergeSelection, this._mergeOdometerPayload(), false);
      this._editingId = null;
      this._resetMerge();
      await reload();
    } catch (error) {
      console.error("ev_charging: merging failed", error);
      this._mergeConfirming = false;
      this._mergeFailed = true;
    } finally {
      this._mergeBusy = false;
    }
  }

  private _renderMergeBar(
    t: Translate,
    reload: () => Promise<void>,
  ): TemplateResult | typeof nothing {
    const selection = this._mergeSelection;
    if (selection.length === 0) {
      return nothing;
    }
    const hass = this.hass!;
    const locale = hass.locale.language;
    const zone = hass.config.time_zone;
    const missing = sessionsWithoutOdometer(selection, this._yearSessions ?? []);
    const check = this._mergeCheck;
    const preview = check && check.violations.length === 0 ? check.session : null;
    const busy = this._mergeBusy;
    return html`<div class="edit-form merge">
      <div class="edit-actions">
        <span>${t("merge_selected", { count: selection.length })}</span>
        <button
          class="text"
          ?disabled=${busy || preview === null || this._mergeConfirming}
          @click=${() => {
            this._mergeConfirming = true;
          }}
        >
          ${t("merge_action")}
        </button>
        <button class="text" ?disabled=${busy} @click=${() => this._resetMerge()}>
          ${t("merge_clear")}
        </button>
        ${this._mergeFailed
          ? html`<span class="edit-message error">${t("merge_error")}</span>`
          : nothing}
      </div>
      ${missing.length > 0
        ? html`<div class="edit-fields">
            ${missing.map(
              (session) => html`<label class="edit-row">
                <span class="muted"
                  >${t("merge_odometer_prompt", {
                    date: formatDateTime(session.plug_start, locale, zone),
                  })}</span
                >
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  .value=${this._mergeOdometer[session.id] ?? ""}
                  ?disabled=${busy}
                  @input=${(event: Event) =>
                    this._setMergeOdometer(session.id, (event.target as HTMLInputElement).value)}
                />
              </label>`,
            )}
          </div>`
        : nothing}
      ${check === undefined && !this._mergeFailed
        ? html`<p class="muted">${t("merge_checking")}</p>`
        : nothing}
      ${check && check.violations.length > 0
        ? html`<div class="merge-blocked" role="status">
            <span>${t("merge_blocked")}</span>
            <ul>
              ${check.violations.map(
                (violation) => html`<li>${t(`merge_violation_${violation}`)}</li>`,
              )}
            </ul>
          </div>`
        : nothing}
      ${this._mergeConfirming && preview !== null
        ? html`<div class="merge-preview">
            <span class="muted">${t("merge_preview_title")}</span>
            ${this._renderSession(preview, t, true)}
            <p class="merge-warning" role="alert">${t("merge_warning")}</p>
            <div class="edit-actions">
              <button
                class="text danger"
                ?disabled=${busy}
                @click=${() => this._confirmMerge(reload)}
              >
                ${t("merge_confirm")}
              </button>
              <button
                class="text"
                ?disabled=${busy}
                @click=${() => {
                  this._mergeConfirming = false;
                }}
              >
                ${t("merge_cancel")}
              </button>
            </div>
          </div>`
        : nothing}
    </div>`;
  }

  private _renderCreateForm(t: Translate, reload: () => Promise<void>): TemplateResult {
    const values = this._createValues;
    const set = (field: string, value: string): void => {
      this._createValues = { ...this._createValues, [field]: value };
      const { vehicle_id, plug_start, plug_end } = this._createValues;
      const start = isoOrUndefined(plug_start);
      const end = isoOrUndefined(plug_end);
      void this._checkOverlap(
        CREATE_KEY,
        vehicle_id && start && end ? { vehicle_id, plug_start: start, plug_end: end } : undefined,
      );
    };
    const busy = this._busyId === CREATE_KEY;
    const error = this._editError[CREATE_KEY];
    const ready = Boolean(values.location && values.plug_start && values.plug_end);
    return html`<div class="edit-form">
      <div class="edit-fields">
        <label class="edit-row">
          <span class="muted">${t("filter_location")}</span>
          <select @change=${(event: Event) => set("location", (event.target as HTMLSelectElement).value)}>
            <option value="" .selected=${!values.location}>${t("filter_all")}</option>
            ${LOCATIONS.map(
              (location) =>
                html`<option value=${location} .selected=${values.location === location}>
                  ${t(`location_${location}`)}
                </option>`,
            )}
          </select>
        </label>
        <label class="edit-row">
          <span class="muted">${t("detail_plug_start")}</span>
          <input
            type="datetime-local"
            .value=${values.plug_start ?? ""}
            @input=${(event: Event) => set("plug_start", (event.target as HTMLInputElement).value)}
          />
        </label>
        <label class="edit-row">
          <span class="muted">${t("detail_plug_end")}</span>
          <input
            type="datetime-local"
            .value=${values.plug_end ?? ""}
            @input=${(event: Event) => set("plug_end", (event.target as HTMLInputElement).value)}
          />
        </label>
        <label class="edit-row">
          <span class="muted">${t("filter_vehicle")}</span>
          ${renderVehicleSelect(
            this._vehicles,
            values.vehicle_id ?? "",
            (value) => set("vehicle_id", value),
            t,
          )}
        </label>
        <label class="edit-row">
          <span class="muted">${t("field_soc_start")}</span>
          <input
            type="number"
            min="0"
            max="100"
            step="0.1"
            .value=${values.soc_start ?? ""}
            @input=${(event: Event) => set("soc_start", (event.target as HTMLInputElement).value)}
          />
        </label>
        <label class="edit-row">
          <span class="muted">${t("field_soc_end")}</span>
          <input
            type="number"
            min="0"
            max="100"
            step="0.1"
            .value=${values.soc_end ?? ""}
            @input=${(event: Event) => set("soc_end", (event.target as HTMLInputElement).value)}
          />
        </label>
        <label class="edit-row">
          <span class="muted">${t("field_odometer_km")}</span>
          <input
            type="number"
            min="0"
            step="0.1"
            .value=${values.odometer_km ?? ""}
            @input=${(event: Event) => set("odometer_km", (event.target as HTMLInputElement).value)}
          />
        </label>
        <label class="edit-row">
          <span class="muted">${t("field_energy_billed_kwh")}</span>
          <input
            type="number"
            min="0"
            step="0.001"
            .value=${values.energy_billed_kwh ?? ""}
            @input=${(event: Event) =>
              set("energy_billed_kwh", (event.target as HTMLInputElement).value)}
          />
        </label>
        <label class="edit-row">
          <span class="muted">${t("filter_charge_type")}</span>
          <select
            @change=${(event: Event) => set("charge_type", (event.target as HTMLSelectElement).value)}
          >
            <option value="" .selected=${!values.charge_type}>${t("filter_all")}</option>
            <option value="ac" .selected=${values.charge_type === "ac"}>${t("charge_type_ac")}</option>
            <option value="dc" .selected=${values.charge_type === "dc"}>${t("charge_type_dc")}</option>
          </select>
        </label>
        <label class="edit-row">
          <span class="muted">${t("field_cost")}</span>
          <input
            type="number"
            min="0"
            step="0.01"
            .value=${values.cost ?? ""}
            @input=${(event: Event) => set("cost", (event.target as HTMLInputElement).value)}
          />
        </label>
        <label class="edit-row">
          <span class="muted">${t("detail_address")}</span>
          <input
            type="text"
            .value=${values.address ?? ""}
            @input=${(event: Event) => set("address", (event.target as HTMLInputElement).value)}
          />
        </label>
        <label class="edit-row">
          <span class="muted">${t("detail_provider")}</span>
          <input
            type="text"
            .value=${values.provider ?? ""}
            @input=${(event: Event) => set("provider", (event.target as HTMLInputElement).value)}
          />
        </label>
        <label class="edit-row">
          <span class="muted">${t("detail_note")}</span>
          <input
            type="text"
            .value=${values.note ?? ""}
            @input=${(event: Event) => set("note", (event.target as HTMLInputElement).value)}
          />
        </label>
      </div>
      ${this._renderOverlap(CREATE_KEY, t)}
      <div class="edit-actions">
        <button
          class="text"
          ?disabled=${busy || !ready || this._overlapBlocks(CREATE_KEY)}
          @click=${() => this._createNew(reload)}
        >
          ${t("edit_create")}
        </button>
        ${error ? html`<span class="edit-message error">${error}</span>` : nothing}
      </div>
    </div>`;
  }

  private _renderFilter(
    label: string,
    key: keyof Filters,
    options: Option[],
    t: Translate,
  ): TemplateResult {
    const value = this._state!.filters[key];
    return html`<label class="filter">
      <span class="muted">${label}</span>
      <select
        @change=${(event: Event) => this._setFilter(key, (event.target as HTMLSelectElement).value)}
      >
        <option value="" .selected=${value === ""}>${t("filter_all")}</option>
        ${options.map(
          (option) =>
            html`<option value=${option.value} .selected=${option.value === value}>
              ${option.label}
            </option>`,
        )}
      </select>
    </label>`;
  }

  private _renderTable(sessions: Session[], t: Translate): TemplateResult {
    return html`<div class="table" role="table">
      <div class="head" role="row">
        <span>${t("col_date")}</span>
        <span>${t("filter_vehicle")}</span>
        <span>${t("filter_location")}</span>
        <span>${t("filter_charge_type")}</span>
        <span class="num">${t("total_energy")}</span>
        <span class="num">${t("total_cost")}</span>
        <span class="num">${t("total_duration")}</span>
        <span>${t("filter_status")}</span>
      </div>
      ${sessions.map((session) => this._renderSession(session, t))}
    </div>`;
  }

  private _renderSession(session: Session, t: Translate, open = false): TemplateResult {
    const hass = this.hass!;
    const locale = hass.locale.language;
    const zone = hass.config.time_zone;
    const unassigned = session.vehicle_id === null;
    return html`<details class="session" ?open=${open}>
      <summary>
        <span class="c-date">${formatDateTime(session.plug_start, locale, zone)}</span>
        <span class=${classMap({ "c-vehicle": true, vehicle: true, unassigned })}
          >${vehicleLabel(session, t)}</span
        >
        <span class="c-location"><span class="chip">${t(`location_${session.location}`)}</span></span>
        <span class="c-type"><span class="chip">${t(`charge_type_${session.charge_type}`)}</span></span>
        <span class="c-energy num"
          >${formatEnergy(session.energy_kwh, locale, session.energy_is_estimate)}</span
        >
        <span class="c-cost num">${formatCost(session.cost, locale, hass.config.currency)}</span>
        <span class="c-duration num">${formatDuration(session.charge_duration_min)}</span>
        <span class="c-status">
          ${session.status === "complete"
            ? nothing
            : html`<span class="chip warn">${t(`status_${session.status}`)}</span>`}
          ${session.location_conflict
            ? html`<span class="chip alert">${t("flag_location_conflict")}</span>`
            : nothing}
          ${session.identification_conflict
            ? html`<span class="chip alert">${t("flag_identification_conflict")}</span>`
            : nothing}
          ${session.overlap_conflict
            ? html`<span class="chip alert">${t("flag_overlap_conflict")}</span>`
            : nothing}
          ${session.energy_unallocated_kwh > 0
            ? html`<span class="chip warn">${t("flag_unallocated_energy")}</span>`
            : nothing}
        </span>
      </summary>
      ${renderSessionBody(session, t, hass)}
    </details>`;
  }

  public static override styles = [
    sharedStyles,
    sessionBodyStyles,
    editStyles,
    css`
      :host {
        display: block;
        --ev-columns: minmax(150px, 1.3fr) minmax(120px, 1.2fr) minmax(140px, 1.2fr) 56px
          minmax(110px, 0.9fr) minmax(90px, 0.7fr) minmax(80px, 0.6fr) minmax(110px, 1fr);
      }

      .view {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }

      .num {
        text-align: right;
        font-variant-numeric: tabular-nums;
      }

      .notice {
        position: fixed;
        bottom: 24px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 10;
        padding: 10px 18px;
        border-radius: 4px;
        background: var(--primary-text-color);
        color: var(--card-background-color, #fff);
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
      }

      .tabs {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        border-bottom: 1px solid var(--ev-line);
      }

      .tab {
        padding: 10px 16px;
        background: transparent;
        border: none;
        border-bottom: 2px solid transparent;
        color: var(--ev-muted);
        cursor: pointer;
      }

      .tab.active {
        border-bottom-color: var(--ev-accent);
        color: var(--primary-text-color);
      }

      .period {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }

      button.icon {
        display: inline-flex;
        padding: 4px;
        background: transparent;
        border: none;
        border-radius: 50%;
        cursor: pointer;
      }

      .tiles {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 12px;
      }

      .tile {
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding: 12px 14px;
        border: 1px solid var(--ev-line);
        border-radius: var(--ev-radius);
      }

      .tile-value {
        font-size: 1.4em;
        font-weight: 500;
      }

      .chart-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
      }

      .chart h3,
      .year-summary h3 {
        margin: 0;
        font-size: 1em;
        font-weight: 500;
      }

      .metric {
        display: inline-flex;
        align-items: center;
        gap: 8px;
      }

      .plot {
        display: flex;
        gap: 4px;
        margin-top: 12px;
      }

      .bar {
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: stretch;
        min-width: 0;
        padding: 0;
        background: transparent;
        border: none;
        cursor: pointer;
      }

      .fill-area {
        height: 170px;
        display: flex;
        align-items: flex-end;
      }

      .fill {
        display: block;
        width: 100%;
        min-height: 2px;
        background: var(--ev-line);
        border-radius: 4px 4px 0 0;
      }

      .bar.selected .fill,
      .bar:hover .fill {
        background: var(--ev-accent);
      }

      .bar-label {
        padding-top: 4px;
        font-size: 0.75em;
      }

      .bar-value {
        padding-top: 2px;
        font-size: 0.75em;
        font-variant-numeric: tabular-nums;
        overflow-wrap: anywhere;
      }

      .bar.selected .bar-value {
        font-weight: 500;
      }

      .year-summary {
        display: flex;
        flex-direction: column;
        gap: 0;
        margin-top: 24px;
      }

      .year-summary h3 {
        margin-bottom: 2px;
      }

      .year-summary table {
        width: 100%;
        border-collapse: collapse;
      }

      .year-summary th,
      .year-summary td {
        padding: 8px 12px;
        white-space: nowrap;
        border-bottom: 1px solid var(--ev-line);
        text-align: left;
        font-weight: 400;
      }

      .year-summary thead th {
        padding-top: 2px;
        color: var(--ev-muted);
        font-size: 0.85em;
      }

      .year-summary tbody th {
        color: var(--ev-muted);
      }

      .year-summary .num {
        text-align: right;
      }

      .filters {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
        align-items: end;
        gap: 12px;
      }

      .filter {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 0;
        font-size: 0.85em;
      }

      .filter select {
        width: 100%;
      }

      .count {
        margin: 0;
      }

      .table {
        border: 1px solid var(--ev-line);
        border-radius: var(--ev-radius);
        overflow: hidden;
      }

      .head,
      summary {
        display: grid;
        grid-template-columns: var(--ev-columns);
        column-gap: 16px;
        align-items: center;
        padding: 10px 44px 10px 14px;
      }

      .head {
        background: var(--ev-head-bg);
        border-bottom: 1px solid var(--ev-line);
        color: var(--ev-muted);
        font-size: 0.85em;
        font-weight: 500;
        text-transform: none;
      }

      .session + .session {
        border-top: 1px solid var(--ev-line);
      }

      summary {
        position: relative;
        cursor: pointer;
        list-style: none;
      }

      summary::-webkit-details-marker {
        display: none;
      }

      summary::after {
        content: "";
        position: absolute;
        top: 50%;
        right: 18px;
        width: 7px;
        height: 7px;
        margin-top: -6px;
        border-right: 2px solid var(--ev-muted);
        border-bottom: 2px solid var(--ev-muted);
        transform: rotate(45deg);
      }

      details[open] > summary::after {
        margin-top: -2px;
        transform: rotate(-135deg);
      }

      .c-status {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }

      .head span:last-child,
      .c-status {
        padding-left: 8px;
      }

      .c-location .chip {
        white-space: normal;
      }

      .c-type .chip {
        background: color-mix(in srgb, var(--primary-text-color) 12%, transparent);
      }

      .hint {
        margin: 0;
        font-size: 0.85em;
      }

      .followup-section {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding-bottom: 16px;
        margin-bottom: 16px;
        border-bottom: 1px solid var(--ev-line);
      }

      .followup-section h3 {
        margin: 0;
        font-size: 1em;
        font-weight: 500;
      }

      .followup-list {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }

      .followup-row {
        padding: 12px 14px;
        border: 1px solid var(--ev-line);
        border-radius: var(--ev-radius);
      }

      .followup-head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 12px;
      }

      .followup-head .vehicle {
        font-weight: 500;
      }

      .correction-table .head {
        margin-bottom: 12px;
        border-radius: var(--ev-radius) var(--ev-radius) 0 0;
      }

      .correction-item {
        margin-bottom: 12px;
        border: 1px solid var(--ev-line);
        border-radius: var(--ev-radius);
        overflow: hidden;
      }

      .correction-item .edit-actions,
      .correction-item .edit-form {
        margin: 0;
        padding: 10px 14px;
      }

      .correction-item .edit-form {
        border: none;
        border-top: 1px solid var(--ev-line);
        border-radius: 0;
      }

      .merge-select {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        margin-right: auto;
      }

      .merge-blocked ul {
        margin: 4px 0 0;
        padding-left: 20px;
      }

      .overlap ul {
        margin: 4px 0;
        padding-left: 20px;
      }

      .overlap,
      .merge-blocked,
      .merge-warning {
        color: var(--error-color, #db4437);
      }

      .merge-preview {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .merge-preview details {
        border: 1px solid var(--ev-line);
        border-radius: var(--ev-radius);
        overflow: hidden;
      }

      @media (max-width: 800px) {
        .head {
          display: none;
        }

        summary {
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 8px 12px;
        }

        .c-date {
          grid-column: 1 / 3;
          font-weight: 500;
        }

        .c-vehicle {
          text-align: right;
        }

        .c-energy,
        .c-cost,
        .c-duration {
          order: 1;
        }

        .c-location,
        .c-type,
        .c-status {
          order: 2;
        }

        .c-energy {
          text-align: left;
        }

        .c-duration {
          text-align: right;
        }

        .c-cost {
          text-align: center;
        }

        .c-type {
          text-align: center;
        }

        .c-status {
          justify-content: flex-end;
          padding-left: 0;
        }

        .year-summary th,
        .year-summary td {
          padding: 8px 6px;
          font-size: 0.9em;
        }

        .bar-value {
          writing-mode: vertical-rl;
          transform: rotate(180deg);
          align-self: center;
          padding-top: 6px;
        }
      }
    `,
  ];
}
