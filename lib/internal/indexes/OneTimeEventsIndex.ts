import type { DeepReadonly } from "@cutticat/types"
import type { EventOccurrence, OneTimeEvent, Schedule } from "#/types/index.ts"
import type { QueryWindow } from "../utils/QueryWindow.ts"
import { IntervalIndex } from "./IntervalIndex.ts"
import type { RangeIndex } from "./RangeIndex.ts"

/**
 * One-time events in an {@link IntervalIndex}.
 *
 * Accepts a schedule already passed through {@link normalizeSchedule}.
 * Repeating events are skipped. One very long event widens every query, as
 * {@link IntervalIndex} explains.
 */
export class OneTimeEventsIndex implements RangeIndex<EventOccurrence<OneTimeEvent>> {
  // Fields

  private readonly _events: IntervalIndex<OneTimeEvent>

  // Constructor

  /**
   * Indexes the one-time events in `schedule`.
   *
   * Takes O(n log n) time. `n` is the number of events in the schedule. Only
   * the one-time events are sorted.
   *
   * @param schedule - Normalized schedule.
   */
  constructor(schedule: DeepReadonly<Schedule>) {
    this._events = new IntervalIndex({
      items: schedule.events.filter(
        (event): event is DeepReadonly<OneTimeEvent> => !("repeat" in event)
      ),
      startOf: event => event.timestampMs,
      durationOf: event => event.durationMs,
    })
  }

  // Methods

  /**
   * Occurrences that meet `window`.
   *
   * Takes O(log n + w) time, the same as {@link IntervalIndex.find}. `n` is
   * the number of one-time events. `w` is how many of them start between the
   * longest duration before the window and its end.
   *
   * @param window - Absolute query, in epoch milliseconds.
   * @returns Matching occurrences, in start order. Equal starts keep their
   * place in the schedule.
   */
  find(window: QueryWindow): EventOccurrence<OneTimeEvent>[] {
    return this._events.find(window).map(event => ({ event, startMs: event.timestampMs }))
  }
}
