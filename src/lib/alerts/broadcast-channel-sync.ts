import {
  ALERT_CHANNEL_NAME,
  ALERT_STORAGE_KEY,
  applyAlertMutation,
  readAlertSnapshot,
  writeAlertSnapshot,
} from "@/lib/alerts/store";
import {
  isAlertMutation,
  type AlertMutation,
  type AlertMutationListener,
  type AlertSyncAdapter,
  type ErAlert,
} from "@/lib/alerts/types";

/** Diffs two snapshots into mutations, used only by the storage-event fallback. */
function diffSnapshots(previous: ErAlert[], next: ErAlert[]): AlertMutation[] {
  const mutations: AlertMutation[] = [];
  const nextIds = new Set(next.map((alert) => alert.id));
  for (const alert of previous) {
    if (!nextIds.has(alert.id)) mutations.push({ type: "remove", alertId: alert.id });
  }
  const previousById = new Map(previous.map((alert) => [alert.id, alert]));
  for (const alert of next) {
    const old = previousById.get(alert.id);
    if (
      !old ||
      old.status !== alert.status ||
      old.statusUpdatedAt !== alert.statusUpdatedAt ||
      old.arrivalAt !== alert.arrivalAt
    ) {
      mutations.push({ type: "upsert", alert });
    }
  }
  return mutations;
}

/**
 * No-backend AlertSyncAdapter for the hackathon demo.
 *
 * - BroadcastChannel delivers live mutations between tabs on the same origin.
 * - localStorage keeps a snapshot so a newly opened ER tab is not empty, and acts as
 *   the transport fallback when BroadcastChannel is unavailable (via storage events).
 *
 * Swap this factory for a Supabase implementation of AlertSyncAdapter later without
 * touching the responder or dashboard components.
 */
export function createBroadcastChannelAlertSync(): AlertSyncAdapter {
  const listeners = new Set<AlertMutationListener>();
  let channel: BroadcastChannel | null = null;
  let storageListenerAttached = false;
  let lastSnapshot: ErAlert[] = [];
  let snapshotInitialized = false;

  function ensureSnapshot(): ErAlert[] {
    if (!snapshotInitialized) {
      lastSnapshot = readAlertSnapshot();
      snapshotInitialized = true;
    }
    return lastSnapshot;
  }

  function emit(mutation: AlertMutation): void {
    for (const listener of listeners) {
      try {
        listener(mutation);
      } catch (error) {
        console.error("Alert listener failed", error);
      }
    }
  }

  function ensureChannel(): BroadcastChannel | null {
    if (channel) return channel;
    if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
      return null;
    }
    const created = new BroadcastChannel(ALERT_CHANNEL_NAME);
    created.onmessage = (event: MessageEvent<unknown>) => {
      if (!isAlertMutation(event.data)) return;
      // Keep the local snapshot in step with other tabs. Without this, a later send
      // from this tab would write a stale snapshot and drop alerts dispatched elsewhere.
      lastSnapshot = applyAlertMutation(ensureSnapshot(), event.data);
      snapshotInitialized = true;
      emit(event.data);
    };
    channel = created;
    return channel;
  }

  function attachStorageFallback(): void {
    if (storageListenerAttached || typeof window === "undefined") return;
    storageListenerAttached = true;
    window.addEventListener("storage", (event) => {
      if (event.key !== null && event.key !== ALERT_STORAGE_KEY) return;
      const next = readAlertSnapshot();
      const previous = lastSnapshot;
      lastSnapshot = next;
      for (const mutation of diffSnapshots(previous, next)) emit(mutation);
    });
  }

  return {
    async load(): Promise<ErAlert[]> {
      const snapshot = readAlertSnapshot();
      lastSnapshot = snapshot;
      snapshotInitialized = true;
      return snapshot;
    },

    async send(mutation: AlertMutation): Promise<void> {
      const activeChannel = ensureChannel();
      const current = ensureSnapshot();
      const next = applyAlertMutation(current, mutation);
      const stored = writeAlertSnapshot(next);
      lastSnapshot = next;
      snapshotInitialized = true;

      if (activeChannel) {
        activeChannel.postMessage(mutation);
        return;
      }

      if (!stored) {
        throw new Error(
          "This browser cannot deliver ER alerts: BroadcastChannel and local storage are both unavailable.",
        );
      }
      // Without BroadcastChannel, other tabs receive a storage event automatically.
    },

    subscribe(listener: AlertMutationListener): () => void {
      listeners.add(listener);
      const activeChannel = ensureChannel();
      if (!activeChannel) attachStorageFallback();
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
