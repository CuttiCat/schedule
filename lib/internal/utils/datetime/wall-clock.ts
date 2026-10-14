import type { DeepReadonly } from "@cutticat/types"
import type { Event, EventOccurrence } from "@/types/index.js"
import { QueryWindow } from "../QueryWindow.js"
import { clockJumps, instantsAtWallTime, wallTimeAt } from "./time-zone.js"

/**
 * Longest duration among `events`, or 0 for none. Pass it to {@link wallWindow}
 * as the lookback.
 *
 * @param events - Events to measure.
 * @returns The longest `durationMs`.
 */
export function longestDuration(events: DeepReadonly<Event[]>): number {
  return events.reduce((max, event) => Math.max(max, event.durationMs), 0)
}

/**
 * Wall times where a start can lie when its occurrence meets `window`.
 *
 * The window moves to the local clock and widens on both sides by every clock
 * jump from `lookback` before it to its end. A point stays a point when no
 * clock jumps.
 *
 * @param timeZone - Schedule time zone.
 * @param window - Absolute query, in epoch milliseconds.
 * @param lookback - Longest duration, so how far back a start can still reach the window.
 * @returns The window to search, in wall times.
 */
export function wallWindow(timeZone: string, window: QueryWindow, lookback: number): QueryWindow {
  const slack = clockJumps(timeZone, window.start - lookback, window.end)
  const start = wallTimeAt(timeZone, window.start)

  return QueryWindow.fromBounds(start - slack, start + window.duration + slack)
}

/**
 * Occurrences of `event` that start at `wallTime` and meet `window`.
 *
 * A skipped wall time yields none. A repeated one can yield two.
 *
 * @param timeZone - Schedule time zone.
 * @param event - Event that starts at `wallTime`.
 * @param wallTime - Wall time of the start.
 * @param window - Absolute query, in epoch milliseconds.
 * @returns Matching occurrences, earlier first.
 */
export function occurrencesAt<T extends Event>(
  timeZone: string,
  event: DeepReadonly<T>,
  wallTime: number,
  window: QueryWindow
): EventOccurrence<T>[] {
  return instantsAtWallTime(timeZone, wallTime)
    .filter(startMs => window.meets(startMs, event.durationMs))
    .map(startMs => ({ event, startMs }))
}
