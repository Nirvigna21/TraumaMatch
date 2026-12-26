import { afterEach, describe, expect, it, vi } from "vitest";
import { createBroadcastChannelAlertSync } from "@/lib/alerts/broadcast-channel-sync";
import { ALERT_STORAGE_KEY, readAlertSnapshot, updateAlertStatus } from "@/lib/alerts/store";
import type { ErAlert } from "@/lib/alerts/types";

class FakeBroadcastChannel {
  static instances: FakeBroadcastChannel[] = [];
  onmessage: ((event: MessageEvent<unknown>) => void) | null = null;
  posted: unknown[] = [];

  constructor(public name: string) {
    FakeBroadcastChannel.instances.push(this);
  }

  postMessage(message: unknown): void {
    this.posted.push(message);
  }

  close(): void {}
}

function makeAlert(overrides: Partial<ErAlert> = {}): ErAlert {
  return {
    id: "alert-1",
    incidentId: "incident-1",
    hospitalId: "test-hospital-a",
    hospitalName: "Hospital A",
    role: "destination",
    injuries: ["head_injury"],
    location: { lat: 12.9177, lng: 77.623 },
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

function installBrowserFakes(initialAlerts: ErAlert[]): Map<string, string> {
  const storage = new Map<string, string>([
    [ALERT_STORAGE_KEY, JSON.stringify(initialAlerts)],
  ]);
  const fakeWindow = {
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => {
        storage.set(key, value);
      },
    },
    addEventListener: () => {},
    removeEventListener: () => {},
  };

  FakeBroadcastChannel.instances = [];
  vi.stubGlobal("window", fakeWindow);
  vi.stubGlobal("BroadcastChannel", FakeBroadcastChannel);
  return storage;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createBroadcastChannelAlertSync", () => {
  it("keeps alerts received from other tabs when this tab later sends an update", async () => {
    const first = makeAlert();
    installBrowserFakes([first]);
    const adapter = createBroadcastChannelAlertSync();
    const received: unknown[] = [];
    adapter.subscribe((mutation) => received.push(mutation));
    await adapter.load();

    // Another tab dispatches a second alert.
    const second = makeAlert({
      id: "alert-2",
      incidentId: "incident-2",
      createdAt: 2_000,
      arrivalAt: 700_000,
    });
    const channel = FakeBroadcastChannel.instances[0];
    channel.onmessage?.({
      data: { type: "upsert", alert: second },
    } as MessageEvent<unknown>);

    // This tab updates the first alert. The stored snapshot must keep both alerts.
    const updated = updateAlertStatus(first, "acknowledged", 3_000);
    await adapter.send({ type: "upsert", alert: updated });

    expect(received).toEqual([{ type: "upsert", alert: second }]);
    expect(readAlertSnapshot()).toEqual([updated, second]);
    expect(channel.posted).toEqual([{ type: "upsert", alert: updated }]);
  });
});
