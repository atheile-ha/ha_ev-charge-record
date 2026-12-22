import { describe, expect, it } from "vitest";
import {
  canAcceptFollowup,
  canConfirmEstimate,
  canResolveFlag,
  buildUpdatePayload,
  fieldsForCorrection,
  fieldsForOpenSession,
  hasUpdatePayload,
} from "../src/session-edit";
import { session } from "./fixtures";

describe("fieldsForOpenSession", () => {
  it("offers exactly the fields that can fill the session's open_fields", () => {
    const open = session({ open_fields: ["soc_end", "odometer_km", "cost"] });
    expect(fieldsForOpenSession(open)).toEqual(["soc_end", "odometer_km", "cost"]);
  });

  it("offers soc_start, soc_end and energy_billed_kwh for an open energy_kwh", () => {
    const open = session({ open_fields: ["energy_kwh"] });
    expect(fieldsForOpenSession(open)).toEqual(["soc_start", "soc_end", "energy_billed_kwh"]);
  });

  it("offers nothing for a session with no open fields", () => {
    expect(fieldsForOpenSession(session({ open_fields: [] }))).toEqual([]);
  });

  it("does not offer a field for the vehicle_id gap, which is handled separately", () => {
    expect(fieldsForOpenSession(session({ open_fields: ["vehicle_id"] }))).toEqual([]);
  });
});

describe("fieldsForCorrection", () => {
  it("excludes charge_type unless it was determined heuristically", () => {
    const wallboxSourced = session({ charge_type_source: "wallbox_config" });
    expect(fieldsForCorrection(wallboxSourced)).not.toContain("charge_type");

    const heuristic = session({ charge_type_source: "heuristic" });
    expect(fieldsForCorrection(heuristic)).toContain("charge_type");
  });

  it("excludes plug_end once the session already has one", () => {
    const finished = session({ plug_end: "2026-09-05T20:12:04+02:00" });
    expect(fieldsForCorrection(finished)).not.toContain("plug_end");

    const open = session({ plug_end: null });
    expect(fieldsForCorrection(open)).toContain("plug_end");
  });

  it("offers the removal of a location conflict only while the session carries it", () => {
    expect(fieldsForCorrection(session({ location_conflict: true }))).toContain(
      "location_conflict",
    );
    expect(fieldsForCorrection(session({ location_conflict: false }))).not.toContain(
      "location_conflict",
    );
  });

  it("always offers the plain correctable fields", () => {
    const fields = fieldsForCorrection(session());
    expect(fields).toEqual(
      expect.arrayContaining([
        "soc_start",
        "soc_end",
        "odometer_km",
        "energy_billed_kwh",
        "cost",
        "address",
        "note",
        "provider",
      ]),
    );
  });
});

describe("buildUpdatePayload", () => {
  it("converts numeric fields and passes text fields through", () => {
    expect(
      buildUpdatePayload({
        soc_start: "20",
        soc_end: "80.5",
        odometer_km: "12345",
        energy_billed_kwh: "10.2",
        cost: "3.5",
        charge_type: "dc",
        address: "Somewhere 1",
        note: "a note",
        provider: "ACME",
        plug_end: "2026-09-05T20:00",
      }),
    ).toEqual({
      soc_start: 20,
      soc_end: 80.5,
      odometer_km: 12345,
      energy_billed_kwh: 10.2,
      cost: 3.5,
      charge_type: "dc",
      address: "Somewhere 1",
      note: "a note",
      provider: "ACME",
      plug_end: new Date("2026-09-05T20:00").toISOString(),
    });
  });

  it("leaves out a field that was never touched", () => {
    expect(buildUpdatePayload({ soc_start: "20" })).toEqual({ soc_start: 20 });
  });

  it("leaves out a field the user cleared back to blank", () => {
    expect(buildUpdatePayload({ soc_start: "" })).toEqual({});
  });

  it("offers the check for a flagged session or an identification conflict", () => {
    expect(canResolveFlag(session({ status: "flagged" }))).toBe(true);
    expect(canResolveFlag(session({ identification_conflict: true }))).toBe(true);
    expect(canResolveFlag(session({ status: "followup_open" }))).toBe(false);
  });

  it("offers accepting only while values are missing", () => {
    expect(canAcceptFollowup(session({ status: "flagged", open_fields: [] }))).toBe(false);
    expect(canAcceptFollowup(session({ status: "flagged", open_fields: ["cost"] }))).toBe(true);
    expect(canAcceptFollowup(session({ status: "followup_open" }))).toBe(true);
  });

  it("sends location_conflict only as false, and only when it was ticked", () => {
    expect(buildUpdatePayload({ location_conflict: "clear" })).toEqual({
      location_conflict: false,
    });
    expect(buildUpdatePayload({ location_conflict: "" })).toEqual({});
  });

  it("returns an empty payload for empty values", () => {
    expect(buildUpdatePayload({})).toEqual({});
  });
});

describe("hasUpdatePayload", () => {
  it("is false while nothing was typed", () => {
    expect(hasUpdatePayload({})).toBe(false);
    expect(hasUpdatePayload({ soc_start: "" })).toBe(false);
  });

  it("is true once a field has a value", () => {
    expect(hasUpdatePayload({ note: "seen" })).toBe(true);
  });
});

describe("canConfirmEstimate", () => {
  const estimated = { energy_measured_kwh: null, energy_estimated_kwh: 12 };

  it("offers the confirmation for an unconfirmed estimate only", () => {
    expect(canConfirmEstimate(session(estimated))).toBe(true);
    expect(canConfirmEstimate(session({ ...estimated, estimate_confirmed: true }))).toBe(false);
    expect(canConfirmEstimate(session({ ...estimated, energy_billed_kwh: 11 }))).toBe(false);
    expect(canConfirmEstimate(session())).toBe(false);
  });
});

describe("open marks", () => {
  it("offers the check for an overlap and the control for a location conflict", () => {
    expect(canResolveFlag(session({ overlap_conflict: true }))).toBe(true);
    expect(fieldsForOpenSession(session({ location_conflict: true }))).toEqual([
      "location_conflict",
    ]);
  });

  it("offers the charge type while it is unknown", () => {
    const unknown = session({ charge_type: "unknown", charge_type_source: null });
    expect(fieldsForCorrection(unknown)).toContain("charge_type");
  });
});
