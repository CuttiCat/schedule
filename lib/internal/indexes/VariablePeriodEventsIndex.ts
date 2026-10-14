import { shortestMonth, year } from "@cutticat/duration-constants"
import type { DeepReadonly } from "@cutticat/types"
import type { EventOccurrence, Schedule, VariablePeriodEvent } from "@/types/index.js"
import { monthAt, monthStart } from "../utils/datetime/month.js"
import { longestDuration, occurrencesAt, wallWindow } from "../utils/datetime/wall-clock.js"
import type { QueryWindow } from "../utils/QueryWindow.js"
import { AnchoredIndex, type AnchorScale } from "./AnchoredIndex.js"
import type { RangeIndex } from "./RangeIndex.js"

/** Month starts that events count their offsets from. */
type Anchors = {
  /** Month of the first anchor, counted from January 1970. */
  firstMonth: number
  /** Months from one anchor to the next: 1 for monthly events, 12 for yearly ones. */
  stepMonths: number
  /**
   * Months in the period a start must fit in: after the anchor for a
   * non-negative offset, before it for a negative one.
   */
  periodMonths: number
}

/** Events that share one set of anchors. */
type Track = {
  /** Anchors of the events. */
  anchors: Anchors
  /** Wall times of the starts. */
  starts: AnchoredIndex<VariablePeriodEvent>
  /** Longest duration. See {@link wallWindow}. */
  lookback: number
}

/**
 * Monthly and yearly events.
 *
 * Accepts a schedule already passed through {@link normalizeSchedule}. Other
 * events are skipped.
 *
 * Every event is an offset from a month start, its anchor. A negative offset
 * counts back from the anchor. Events that share their anchors form a track
 * with one {@link AnchoredIndex}. A query searches each track through
 * {@link wallWindow}, drops starts that fall outside their period, as the 31st
 * in February, and turns the rest into instants with {@link occurrencesAt}.
 */
export class VariablePeriodEventsIndex implements RangeIndex<EventOccurrence<VariablePeriodEvent>> {
  // Fields

  private readonly _timeZone: string
  private readonly _tracks: readonly Readonly<Track>[]

  // Constructor

  /**
   * Indexes the monthly and yearly events in `schedule`.
   *
   * Takes O(n log n) time. `n` is the number of events.
   *
   * @param schedule - Normalized schedule.
   */
  constructor(schedule: DeepReadonly<Schedule>) {
    const groups = new Map<
      string,
      { anchors: Anchors; events: DeepReadonly<VariablePeriodEvent>[] }
    >()

    for (const event of schedule.events) {
      if (!("repeat" in event)) continue
      if (event.repeat !== "monthly" && event.repeat !== "yearly") continue

      const anchors = anchorsOf(event)
      const key = `${anchors.firstMonth}/${anchors.stepMonths}/${anchors.periodMonths}`
      const group = groups.get(key) ?? { anchors, events: [] }

      group.events.push(event)
      groups.set(key, group)
    }

    this._timeZone = schedule.timeZone
    this._tracks = [...groups.values()].map(({ anchors, events }) => ({
      anchors,
      starts: new AnchoredIndex({
        items: events,
        startOf: event => event.offsetMs,
        durationOf: event => event.durationMs,
        scale: monthStarts(anchors),
        spacing: anchors.stepMonths === 1 ? shortestMonth.milliseconds : year.milliseconds,
      }),
      lookback: longestDuration(events),
    }))
  }

  // Methods

  /**
   * Occurrences that meet `window`.
   *
   * Takes the sum of one {@link AnchoredIndex.find} per track. A schedule has
   * a constant number of tracks: the monthly events, the yearly events without
   * a month, and one track per month of the year. Turning each window into
   * wall time also walks every clock jump from the longest duration before
   * the window to its end.
   *
   * @param window - Absolute query, in epoch milliseconds.
   * @returns Matching occurrences, in no particular order.
   */
  find(window: QueryWindow): EventOccurrence<VariablePeriodEvent>[] {
    return this._tracks.flatMap(({ anchors, starts, lookback }) =>
      starts
        .find(wallWindow(this._timeZone, window, lookback))
        .filter(hit => fits(anchors, hit.index, hit.item.offsetMs))
        .flatMap(hit => occurrencesAt(this._timeZone, hit.item, hit.start, window))
    )
  }
}

/**
 * Anchors of a monthly or yearly event.
 *
 * A yearly event with `month` counts from the start of that month, or of the
 * next month when its offset is negative.
 *
 * @param event - Event to place.
 * @returns Where its offsets count from.
 */
function anchorsOf(event: DeepReadonly<VariablePeriodEvent>): Anchors {
  if (event.repeat === "monthly") return { firstMonth: 0, stepMonths: 1, periodMonths: 1 }
  if (event.month === undefined) return { firstMonth: 0, stepMonths: 12, periodMonths: 12 }

  const month = event.offsetMs < 0 ? event.month : event.month - 1
  return { firstMonth: month % 12, stepMonths: 12, periodMonths: 1 }
}

/**
 * Month starts of `anchors`, as wall times.
 *
 * @param anchors - First month and step.
 * @returns Scale whose anchor `index` is month `firstMonth + index × stepMonths`.
 */
function monthStarts({ firstMonth, stepMonths }: Readonly<Anchors>): AnchorScale {
  return {
    indexAt: position => Math.floor((monthAt(position) - firstMonth) / stepMonths),
    anchorAt: index => monthStart(firstMonth + index * stepMonths),
  }
}

/**
 * Whether `offset` fits in the period at anchor `index`.
 *
 * A non-negative offset must lie before the end of the period that starts
 * there. A negative one must reach no further back than the start of the
 * period that ends there.
 *
 * @param anchors - Anchors and period length.
 * @param index - Number of the anchor, as in {@link monthStarts}.
 * @param offset - Offset from the anchor.
 * @returns Whether that period has a start for this offset.
 */
function fits(
  { firstMonth, stepMonths, periodMonths }: Readonly<Anchors>,
  index: number,
  offset: number
): boolean {
  const month = firstMonth + index * stepMonths
  const anchor = monthStart(month)

  return offset >= 0
    ? offset < monthStart(month + periodMonths) - anchor
    : -offset <= anchor - monthStart(month - periodMonths)
}
