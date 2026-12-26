import { describe, expect, it } from "vitest";
import { formatClockTime, getArrivalCountdown } from "@/lib/alerts/countdown";
import { sortErAlerts, updateAlertStatus } from "@/lib/alerts/store";
import { isErAlert, type AlertStatus, type ErAlert } from "@/lib/alerts/types";

function makeAlert(overrides: Partial<ErAlert> = {}): ErAlert {
  return {
    id: "alert-1",
    incidentId: "incident-1",
    hospitalId: "test-hospital-a",
    hospitalName: "Hospital A",
    role: "destination",
    injuries: ["head_injury"],
    location: { lat: 17.438, lng: 78.366, label: "Gachibowli demo point" },
    createdAt: 1_000,
    arrivalAt: 600_000,
    etaMinutes: 10,
    etaSource: "osrm",
    mode: "direct",
    status: "incoming",
    statusUpdatedAt: 1_000,
    ...overrides,
  };
}

describe("getArrivalCountdown", () => {
  it("formats minutes and seconds while counting down, rounding up partial seconds", () => {
    const countdown = getArrivalCountdown(480_000, 0);
    expect(countdown.phase).toBe("counting");
    expect(countdown.label).toBe("08:00");
    expect(countdown.remainingMs).toBe(480_000);
    expect(countdown.spokenLabel).toBe("8 minutes 0 seconds remaining");

    // 60.4 seconds remaining must never show 00:00 early.
    expect(getArrivalCountdown(60_400, 0).label).toBe("01:01");
  });

  it("switches to an hour and minutes format for long arrivals", () => {
    const countdown = getArrivalCountdown(3_840_000, 0);
    expect(countdown.phase).toBe("counting");
    expect(countdown.label).toBe("1h 04m");
    expect(countdown.spokenLabel).toBe("1 hour 4 minutes remaining");
  });

  it("reports due now for exactly due and up to 59 seconds past arrival", () => {
    expect(getArrivalCountdown(5_000, 5_000)).toMatchObject({
      phase: "due",
      label: "00:00",
      remainingMs: 0,
      overdueMinutes: 0,
      spokenLabel: "Estimated arrival is due now",
    });
    expect(getArrivalCountdown(5_000, 64_999).phase).toBe("due");
  });

  it("reports overdue minutes and hours once arrival is a minute late", () => {
    expect(getArrivalCountdown(0, 120_000)).toMatchObject({
      phase: "overdue",
      label: "+2 min",
      remainingMs: 0,
      overdueMinutes: 2,
      spokenLabel: "Overdue by 2 minutes",
    });
    expect(getArrivalCountdown(0, 3_900_000)).toMatchObject({
      phase: "overdue",
      label: "+1h 05m",
      overdueMinutes: 65,
      spokenLabel: "Overdue by 1 hour 5 minutes",
    });
  });
});

describe("formatClockTime", () => {
  it("returns a 24-hour HH:MM clock label", () => {
    const timestamp = new Date(2026, 0, 1, 14, 32, 45).getTime();
    expect(formatClockTime(timestamp)).toBe("14:32");
  });
});

describe("sortErAlerts", () => {
  it("orders incoming, acknowledged, team ready, then arrived alerts", () => {
    const alerts: ErAlert[] = [
      makeAlert({ id: "arrived-old", status: "arrived", statusUpdatedAt: 5_000, arrivalAt: 100_000 }),
      makeAlert({ id: "incoming-late", status: "incoming", arrivalAt: 900_000 }),
      makeAlert({ id: "team-ready", status: "team_ready", arrivalAt: 200_000 }),
      makeAlert({ id: "incoming-soon", status: "incoming", arrivalAt: 300_000 }),
      makeAlert({ id: "acknowledged", status: "acknowledged", arrivalAt: 100_000 }),
      makeAlert({ id: "arrived-new", status: "arrived", statusUpdatedAt: 9_000, arrivalAt: 50_000 }),
    ];

    expect(sortErAlerts(alerts).map((alert) => alert.id)).toEqual([
      "incoming-soon",
      "incoming-late",
      "acknowledged",
      "team-ready",
      "arrived-new",
      "arrived-old",
    ]);
  });

  it("breaks ties deterministically by id", () => {
    const alerts: ErAlert[] = [
      makeAlert({ id: "b-alert", arrivalAt: 500_000 }),
      makeAlert({ id: "a-alert", arrivalAt: 500_000 }),
    ];
    expect(sortErAlerts(alerts).map((alert) => alert.id)).toEqual(["a-alert", "b-alert"]);
  });
});

describe("ER alert validation and status updates", () => {
  it("accepts team_ready and rejects unknown injuries or statuses", () => {
    const ready = makeAlert({ status: "team_ready" });
    expect(isErAlert(ready)).toBe(true);
    expect(updateAlertStatus(ready, "arrived", 7_000)).toMatchObject({
      status: "arrived",
      statusUpdatedAt: 7_000,
    });
    expect(isErAlert({ ...ready, injuries: ["not_an_injury"] })).toBe(false);
    expect(isErAlert({ ...ready, status: "dispatched" as AlertStatus })).toBe(false);
    expect(isErAlert({ ...makeAlert({ status: "incoming" }) })).toBe(true);
  });
});
