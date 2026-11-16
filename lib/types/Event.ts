import type { FullyUndefinable } from "@cutticat/types"
import type { Repeat } from "./Repeat.ts"

// Full

/** A repeating event or a one-time event. */
export type Event = PeriodicEvent | OneTimeEvent

// Periodic

/** An event that repeats every minute, hour, day, week, month, or year. */
export type PeriodicEvent = FixedPeriodEvent | VariablePeriodEvent

/** Minutely, hourly, daily, or weekly event. The period has one fixed length. */
export type FixedPeriodEvent = MinutelyEvent | HourlyEvent | DailyEvent | WeeklyEvent

/** Monthly or yearly event. The period length follows the calendar. */
export type VariablePeriodEvent = MonthlyEvent | YearlyEvent

/**
 * Yearly event.
 *
 * With {@link YearlyEvent.month}, a non-negative `offsetMs` counts from local
 * midnight on the 1st of that month. 8 March is seven days into March in every
 * year. Without `month`, it counts from local midnight on 1 January of the
 * whole year. A negative offset counts from the exclusive end of that month or
 * year. `-day` without `month` is 31 December; with `month: 3` it is 31 March.
 * A year where the offset does not fit is skipped: `365 * day` without `month`
 * is 31 December of leap years only.
 *
 * With `month`, `offsetMs` must lie within that month in a leap year: in
 * `[-29 days, 29 days)` for February, `[-30 days, 30 days)` for a 30-day month,
 * and `[-31 days, 31 days)` for the rest. Without `month`, it must lie in
 * `[-366 days, 366 days)`.
 */
export type YearlyEvent = PeriodicEventBase<"yearly"> &
  FullyUndefinable<{
    /** Month of the year, an integer from 1 to 12. */
    month: number
  }>

/**
 * Monthly event.
 *
 * A non-negative `offsetMs` counts from local midnight on the 1st. A negative
 * offset counts from the exclusive end of the month. `-day` is the last day.
 * A month where the offset does not fit is skipped: `30 * day`, the 31st, has
 * no start in February, April, June, September, or November.
 *
 * `offsetMs` must lie in `[-31 days, 31 days)`.
 */
export type MonthlyEvent = PeriodicEventBase<"monthly">

/** Weekly event. `offsetMs` counts from local Monday midnight. */
export type WeeklyEvent = PeriodicEventBase<"weekly">

/** Daily event. `offsetMs` counts from local midnight. */
export type DailyEvent = PeriodicEventBase<"daily">

/** Hourly event. `offsetMs` counts from the start of the local hour. */
export type HourlyEvent = PeriodicEventBase<"hourly">

/** Minutely event. `offsetMs` counts from the start of the local minute. */
export type MinutelyEvent = PeriodicEventBase<"minutely">

/**
 * Shared fields of a repeating event.
 *
 * A start is a wall time in {@link Schedule.timeZone}: the local start of a
 * period plus `offsetMs`. A wall time that the clock skips, as when DST
 * begins, has no start. A wall time that the clock repeats, as when DST ends,
 * has two. The duration is absolute: an event of one hour lasts one hour even
 * when the clock jumps inside it.
 *
 * @template RepeatType - Which periods this event can use. Defaults to every repeat.
 */
export type PeriodicEventBase<RepeatType extends Repeat = Repeat> = EventBase & {
  /** How often the event repeats. */
  repeat: RepeatType
  /**
   * Milliseconds from the start of the period described on the concrete event.
   * A negative value counts from the exclusive end of that period. Must be
   * finite. Minutely to weekly offsets wrap into one period.
   */
  offsetMs: number
}

// One-time

/** An event that occurs once. */
export type OneTimeEvent = EventBase & {
  /** Absolute start time, in epoch milliseconds. Must be finite. */
  timestampMs: number
}

// Base

/** Fields shared by every event. */
export type EventBase = {
  /**
   * Length of the event in milliseconds. Must be finite and not negative. A
   * zero duration covers no instant.
   */
  durationMs: number
} & FullyUndefinable<{
  /**
   * Precedence when events overlap. A larger value comes first. Must be
   * finite. An omitted priority sorts as 0.
   */
  priority: number
  /** Optional label for the caller. The schedule does not read it. */
  key: string
  /**
   * Optional extra check. {@link CompiledSchedule} calls it with the start of
   * each hit and drops the hit when it returns false.
   */
  predicate: (startMs: number) => boolean
}>
