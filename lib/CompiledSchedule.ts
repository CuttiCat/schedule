import type { DeepReadonly, FullyUndefinable, ReadonlyDate } from "@cutticat/types"
import { FixedPeriodEventsIndex } from "./internal/indexes/FixedPeriodEventsIndex.ts"
import { OneTimeEventsIndex } from "./internal/indexes/OneTimeEventsIndex.ts"
import type { RangeIndex } from "./internal/indexes/RangeIndex.ts"
import { VariablePeriodEventsIndex } from "./internal/indexes/VariablePeriodEventsIndex.ts"
import { assertFinite, assertNonnegative } from "./internal/utils/assertions.ts"
import { QueryWindow } from "./internal/utils/QueryWindow.ts"
import type { Event, EventOccurrence, Schedule } from "./types/index.ts"
import { normalizeSchedule } from "./normalization.ts"

/** Options for the {@link CompiledSchedule} constructor. */
export type CompiledScheduleOptions = FullyUndefinable<{
  /**
   * Index `schedule` without calling {@link normalizeSchedule}.
   *
   * The caller promises that `schedule` is already in canonical form. The
   * stored {@link CompiledSchedule.schedule} is that same object. Defaults to
   * false.
   */
  alreadyNormalized: boolean
}>

/** Options for {@link CompiledSchedule.getEvents}. */
export type GetEventsOptions = FullyUndefinable<{
  /**
   * Length of the query window in milliseconds, starting at the instant.
   *
   * Omit it to test the instant itself. Zero matches nothing.
   */
  spanMs: number
}>

/**
 * A normalized schedule that can be queried for occurrences.
 *
 * The constructor stores the result of {@link normalizeSchedule}, or the given
 * document unchanged with `alreadyNormalized`. Build a new instance when the
 * document changes.
 */
export class CompiledSchedule {
  // Fields

  /** Schedule in canonical form. */
  readonly schedule: DeepReadonly<Schedule>

  /** One index per kind of event. Together they hold every event once. */
  private readonly _indexes: readonly RangeIndex<EventOccurrence>[]

  /** Place of each event in {@link CompiledSchedule.schedule}. */
  private readonly _positions: ReadonlyMap<DeepReadonly<Event>, number>

  // Constructor

  /**
   * Normalizes `schedule` and indexes its events.
   *
   * Takes O(n log n) time. `n` is the number of events.
   *
   * @param schedule - Schedule to normalize and store.
   * @param options - Set `alreadyNormalized` to store `schedule` unchanged.
   * @throws {Error} When {@link normalizeSchedule} rejects `schedule`. Not
   * thrown when `alreadyNormalized` is set.
   */
  constructor(
    schedule: DeepReadonly<Schedule>,
    { alreadyNormalized = false }: Readonly<CompiledScheduleOptions> = {}
  ) {
    this.schedule = alreadyNormalized ? schedule : normalizeSchedule(schedule)
    this._positions = new Map(this.schedule.events.map((event, position) => [event, position]))
    this._indexes = [
      new OneTimeEventsIndex(this.schedule),
      new FixedPeriodEventsIndex(this.schedule),
      new VariablePeriodEventsIndex(this.schedule),
    ]
  }

  // Methods

  // - Public

  /**
   * Occurrences active at `instant`, or that overlap the window starting there.
   *
   * Without `spanMs`, a hit covers the instant: `startMs <= instant <
   * startMs + durationMs`, so a zero duration never matches. With `spanMs`, a
   * hit overlaps `[instant, instant + spanMs)`: a zero duration matches only
   * strictly inside the window. A `spanMs` of 0 matches nothing.
   *
   * A hit whose {@link EventBase.predicate} returns false is dropped. Results
   * are ordered by priority, largest first, with an omitted priority as 0.
   * Ties break by `startMs`, then by the event's place in
   * {@link CompiledSchedule.schedule}.
   *
   * Takes the sum of the three index searches, then O(k log k) to order the k
   * hits the predicate keeps. A short query of a common schedule is
   * O(log n + k log k). A very long one-time event makes the one-time search
   * scan every event that starts before it ends. A repeating event longer
   * than its period makes that period's search walk every anchor it covers.
   *
   * @throws {Error} When `instant` is not finite, or when `spanMs` is not finite
   * or is negative.
   */
  getEvents(instant: ReadonlyDate, { spanMs }: Readonly<GetEventsOptions> = {}): EventOccurrence[] {
    // Validation

    const start = instant.getTime()

    assertFinite(start, "instant")

    if (spanMs !== undefined) {
      assertFinite(spanMs, "spanMs")
      assertNonnegative(spanMs, "spanMs")
    }

    // Execution

    if (spanMs === 0) return []

    const window = QueryWindow.fromRange(start, spanMs)

    return this._indexes
      .flatMap(index => index.find(window))
      .filter(({ event, startMs }) => event.predicate?.(startMs) ?? true)
      .sort((lhs, rhs) => this._compare(lhs, rhs))
  }

  // - Private

  private _compare(lhs: DeepReadonly<EventOccurrence>, rhs: DeepReadonly<EventOccurrence>): number {
    const byPriority = (rhs.event.priority ?? 0) - (lhs.event.priority ?? 0)
    if (byPriority !== 0) return byPriority

    const byStart = lhs.startMs - rhs.startMs
    if (byStart !== 0) return byStart

    return this._positions.get(lhs.event)! - this._positions.get(rhs.event)!
  }
}
