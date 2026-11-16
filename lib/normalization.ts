import { day, hour, leapYear, longestMonth, minute, week } from "@cutticat/duration-constants"
import type { DeepReadonly } from "@cutticat/types"
import {
  assertBetween,
  assertFinite,
  assertMonth,
  assertNonnegative,
} from "./internal/utils/assertions.ts"
import { monthStart } from "./internal/utils/datetime/month.ts"
import { wrap } from "./internal/utils/math.ts"
import type {
  Event,
  EventBase,
  FixedRepeat,
  OneTimeEvent,
  PeriodicEvent,
  Schedule,
} from "./types/index.ts"

/** Length of each fixed period. */
const fixedPeriodLengths: Readonly<Record<FixedRepeat, number>> = {
  minutely: minute.milliseconds,
  hourly: hour.milliseconds,
  daily: day.milliseconds,
  weekly: week.milliseconds,
}

/** January 1972, a leap year, counted from January 1970 as in {@link monthStart}. */
const leapJanuary = 24

/**
 * Returns a new schedule in canonical form. Does not mutate `schedule`.
 *
 * Minutely, hourly, daily, and weekly offsets wrap into one period. The time
 * zone is stored under its canonical IANA name. Omitted optional fields stay
 * omitted. Everything else is copied as is.
 *
 * @param schedule - Schedule to normalize.
 * @returns A new schedule with one normalized event per input event, in the same order.
 * @throws {Error} When `timeZone` is not an IANA name, or when an event breaks
 * the rules of {@link Event}. The message names the event, as in
 * `events[3].durationMs`.
 */
export function normalizeSchedule(schedule: DeepReadonly<Schedule>): Schedule {
  return {
    timeZone: normalizeTimeZone(schedule.timeZone),
    events: schedule.events.map((event, index) => normalizeEvent(event, `events[${index}]`)),
  }
}

function normalizeTimeZone(timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", { timeZone }).resolvedOptions().timeZone
  } catch {
    throw new Error(`Unknown time zone: ${timeZone}`)
  }
}

function normalizeEvent(event: DeepReadonly<Event>, path: string): Event {
  return "repeat" in event
    ? normalizePeriodicEvent(event, path)
    : normalizeOneTimeEvent(event, path)
}

function normalizeOneTimeEvent(event: DeepReadonly<OneTimeEvent>, path: string): OneTimeEvent {
  assertFinite(event.timestampMs, `${path}.timestampMs`)
  return { timestampMs: event.timestampMs, ...normalizeBase(event, path) }
}

function normalizePeriodicEvent(event: DeepReadonly<PeriodicEvent>, path: string): PeriodicEvent {
  const base = normalizeBase(event, path)
  const offsetPath = `${path}.offsetMs`

  switch (event.repeat) {
    case "minutely":
    case "hourly":
    case "daily":
    case "weekly": {
      assertFinite(event.offsetMs, offsetPath)
      const offsetMs = wrap(event.offsetMs, fixedPeriodLengths[event.repeat])
      return { repeat: event.repeat, offsetMs, ...base }
    }

    case "monthly":
      assertBetween(
        event.offsetMs,
        -longestMonth.milliseconds,
        longestMonth.milliseconds,
        offsetPath
      )
      return { repeat: "monthly", offsetMs: event.offsetMs, ...base }

    case "yearly": {
      if (event.month === undefined) {
        assertBetween(event.offsetMs, -leapYear.milliseconds, leapYear.milliseconds, offsetPath)
        return { repeat: "yearly", offsetMs: event.offsetMs, ...base }
      }

      assertMonth(event.month, `${path}.month`)

      const monthLength = longestLengthOf(event.month)
      assertBetween(event.offsetMs, -monthLength, monthLength, offsetPath)

      return { repeat: "yearly", month: event.month, offsetMs: event.offsetMs, ...base }
    }

    default:
      event satisfies never
      throw new Error(`${path}.repeat is unknown: ${(event as PeriodicEvent).repeat}`)
  }
}

/**
 * Length of a month of the year in a leap year, its longest.
 *
 * @param month - Month of the year, from 1 to 12.
 * @returns 29 days for February, 30 or 31 days for the others.
 */
function longestLengthOf(month: number): number {
  return monthStart(leapJanuary + month) - monthStart(leapJanuary + month - 1)
}

function normalizeBase(event: DeepReadonly<EventBase>, path: string): EventBase {
  assertFinite(event.durationMs, `${path}.durationMs`)
  assertNonnegative(event.durationMs, `${path}.durationMs`)

  const base: EventBase = { durationMs: event.durationMs }

  if (event.priority !== undefined) {
    assertFinite(event.priority, `${path}.priority`)
    base.priority = event.priority
  }

  if (event.key !== undefined) base.key = event.key
  if (event.predicate !== undefined) base.predicate = event.predicate

  return base
}
