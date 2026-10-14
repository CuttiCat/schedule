import { day, hour, minute, week } from "@cutticat/duration-constants"
import type { DeepReadonly } from "@cutticat/types"
import type { EventOccurrence, FixedPeriodEvent, FixedRepeat, Schedule } from "@/types/index.js"
import { longestDuration, occurrencesAt, wallWindow } from "../utils/datetime/wall-clock.js"
import type { QueryWindow } from "../utils/QueryWindow.js"
import { AnchoredIndex, type AnchorScale } from "./AnchoredIndex.js"
import type { RangeIndex } from "./RangeIndex.js"

/** A minute, an hour, a day, or a week on the local clock. */
type Period = {
  /** Events that repeat with this period. */
  repeat: FixedRepeat
  /** Length of the period. */
  length: number
  /** Wall time of one period start. 1970-01-05 is a Monday. */
  anchor: number
}

/** Events of one period. */
type Circle = {
  /** Wall times of the starts. */
  starts: AnchoredIndex<FixedPeriodEvent>
  /** Longest duration. See {@link wallWindow}. */
  lookback: number
}

/** Periods to index. */
const periods: readonly Readonly<Period>[] = [
  { repeat: "minutely", length: minute.milliseconds, anchor: 0 },
  { repeat: "hourly", length: hour.milliseconds, anchor: 0 },
  { repeat: "daily", length: day.milliseconds, anchor: 0 },
  { repeat: "weekly", length: week.milliseconds, anchor: 4 * day.milliseconds },
]

/**
 * Minutely, hourly, daily, and weekly events.
 *
 * Accepts a schedule already passed through {@link normalizeSchedule}. Other
 * events are skipped.
 *
 * Each period keeps an {@link AnchoredIndex} of wall times anchored at every
 * period start. A query searches it through {@link wallWindow} and turns each
 * wall time into instants with {@link occurrencesAt}.
 */
export class FixedPeriodEventsIndex implements RangeIndex<EventOccurrence<FixedPeriodEvent>> {
  // Fields

  private readonly _timeZone: string
  private readonly _circles: readonly Readonly<Circle>[]

  // Constructor

  /**
   * Indexes the minutely, hourly, daily, and weekly events in `schedule`.
   *
   * Takes O(n log n) time. `n` is the number of events.
   *
   * @param schedule - Normalized schedule.
   */
  constructor(schedule: DeepReadonly<Schedule>) {
    this._timeZone = schedule.timeZone
    this._circles = periods.map(period => {
      const events = schedule.events.filter(
        (event): event is DeepReadonly<FixedPeriodEvent> =>
          "repeat" in event && event.repeat === period.repeat
      )

      return {
        starts: new AnchoredIndex({
          items: events,
          startOf: event => event.offsetMs,
          durationOf: event => event.durationMs,
          scale: periodStarts(period),
          spacing: period.length,
        }),
        lookback: longestDuration(events),
      }
    })
  }

  // Methods

  /**
   * Occurrences that meet `window`.
   *
   * Takes the sum of one {@link AnchoredIndex.find} per period. Turning the
   * window into wall time also walks every clock jump from the longest
   * duration before the window to its end.
   *
   * @param window - Absolute query, in epoch milliseconds.
   * @returns Matching occurrences, in no particular order.
   */
  find(window: QueryWindow): EventOccurrence<FixedPeriodEvent>[] {
    return this._circles.flatMap(({ starts, lookback }) =>
      starts
        .find(wallWindow(this._timeZone, window, lookback))
        .flatMap(hit => occurrencesAt(this._timeZone, hit.item, hit.start, window))
    )
  }
}

/**
 * Starts of every period, as wall times.
 *
 * @param period - Length and one start.
 * @returns Scale with an anchor every `length` from `anchor`.
 */
function periodStarts({ length, anchor }: Readonly<Period>): AnchorScale {
  return {
    indexAt: position => Math.floor((position - anchor) / length),
    anchorAt: index => anchor + index * length,
  }
}
