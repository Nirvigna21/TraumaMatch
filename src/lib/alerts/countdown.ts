export type ArrivalCountdownPhase = "counting" | "due" | "overdue";

export interface ArrivalCountdown {
  phase: ArrivalCountdownPhase;
  /** Milliseconds until arrival; zero once arrival is due or overdue. */
  remainingMs: number;
  /** Compact display value such as "07:58", "1h 04m", "00:00" or "+2 min". */
  label: string;
  /** Screen-reader friendly description. */
  spokenLabel: string;
  /** Whole minutes overdue; zero unless phase is "overdue". */
  overdueMinutes: number;
}

const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** 24-hour local clock time such as "14:32", used for dispatch, arrival and ER card times. */
export function formatClockTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}

/**
 * Pure ETA countdown formatting for ER cards. The clock is passed in so the display
 * is deterministic and can be unit tested.
 */
export function getArrivalCountdown(arrivalAt: number, now: number): ArrivalCountdown {
  const remainingMs = arrivalAt - now;

  if (remainingMs > 0) {
    const totalSeconds = Math.ceil(remainingMs / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (hours > 0) {
      return {
        phase: "counting",
        remainingMs,
        label: `${hours}h ${pad(minutes)}m`,
        spokenLabel: `${hours} hour${hours === 1 ? "" : "s"} ${minutes} minute${minutes === 1 ? "" : "s"} remaining`,
        overdueMinutes: 0,
      };
    }

    return {
      phase: "counting",
      remainingMs,
      label: `${pad(minutes)}:${pad(seconds)}`,
      spokenLabel: `${minutes} minute${minutes === 1 ? "" : "s"} ${seconds} second${seconds === 1 ? "" : "s"} remaining`,
      overdueMinutes: 0,
    };
  }

  const overdueMs = -remainingMs;
  if (overdueMs < MINUTE_MS) {
    return {
      phase: "due",
      remainingMs: 0,
      label: "00:00",
      spokenLabel: "Estimated arrival is due now",
      overdueMinutes: 0,
    };
  }

  const overdueMinutes = Math.floor(overdueMs / MINUTE_MS);
  const overdueHours = Math.floor(overdueMs / HOUR_MS);
  const leftoverMinutes = Math.floor((overdueMs % HOUR_MS) / MINUTE_MS);

  return {
    phase: "overdue",
    remainingMs: 0,
    label:
      overdueHours > 0 ? `+${overdueHours}h ${pad(leftoverMinutes)}m` : `+${overdueMinutes} min`,
    spokenLabel:
      overdueHours > 0
        ? `Overdue by ${overdueHours} hour${overdueHours === 1 ? "" : "s"} ${leftoverMinutes} minute${leftoverMinutes === 1 ? "" : "s"}`
        : `Overdue by ${overdueMinutes} minute${overdueMinutes === 1 ? "" : "s"}`,
    overdueMinutes,
  };
}
