import { Temporal } from "temporal-polyfill"

/**
 * Wall time of `instantMs` in `timeZone`: what a local clock shows then.
 *
 * A wall time is written as milliseconds since 1970-01-01 00:00 on that clock,
 * as if the clock were in UTC. 10:00 in Berlin on 5 January 2026 is
 * `Date.parse("2026-01-05T10:00:00.000Z")`, though the instant is an hour
 * earlier. The fractional part of `instantMs` is kept.
 *
 * @param timeZone - IANA time zone.
 * @param instantMs - Absolute instant, in epoch milliseconds.
 * @returns `instantMs` shifted by the zone offset at that instant.
 */
export function wallTimeAt(timeZone: string, instantMs: number): number {
  return instantMs + zonedAt(timeZone, instantMs).offsetNanoseconds / 1_000_000
}

/**
 * Instants when the clock in `timeZone` shows `wallTime`.
 *
 * Inverse of {@link wallTimeAt}. A wall time that the clock skips, as when DST
 * begins, yields none. A wall time that the clock repeats, as when DST ends,
 * yields both instants, earlier first. Any other wall time yields one. The
 * fractional part of `wallTime` is kept.
 *
 * @param timeZone - IANA time zone.
 * @param wallTime - Wall time, as from {@link wallTimeAt}.
 * @returns Matching instants, in epoch milliseconds.
 */
export function instantsAtWallTime(timeZone: string, wallTime: number): number[] {
  const wholeMs = Math.floor(wallTime)
  const plain = zonedAt("UTC", wholeMs).toPlainDateTime()
  const found: number[] = []

  for (const disambiguation of ["earlier", "later"] as const) {
    const zoned = plain.toZonedDateTime(timeZone, { disambiguation })
    if (!zoned.toPlainDateTime().equals(plain)) continue

    const instantMs = zoned.epochMilliseconds + wallTime - wholeMs
    if (found.at(-1) !== instantMs) found.push(instantMs)
  }

  return found
}

/**
 * Total size of the clock changes in `timeZone` during `(fromMs, toMs]`.
 *
 * Each jump adds its absolute size, forward or back. That is how far wall
 * time can drift from absolute time across the range.
 *
 * @param timeZone - IANA time zone.
 * @param fromMs - Exclusive start, in epoch milliseconds.
 * @param toMs - Inclusive end, in epoch milliseconds.
 * @returns Sum of the jumps, in milliseconds.
 */
export function clockJumps(timeZone: string, fromMs: number, toMs: number): number {
  let total = 0
  let cursor = zonedAt(timeZone, fromMs)

  for (;;) {
    const next = cursor.getTimeZoneTransition("next")
    if (next == null || next.epochMilliseconds > toMs) break
    if (next.epochMilliseconds <= cursor.epochMilliseconds) break

    total += Math.abs(next.offsetNanoseconds - cursor.offsetNanoseconds) / 1_000_000
    cursor = next
  }

  return total
}

/** Zoned time of the whole milliseconds. The fractional part stays with the caller. */
function zonedAt(timeZone: string, instantMs: number): Temporal.ZonedDateTime {
  return Temporal.Instant.fromEpochMilliseconds(Math.floor(instantMs)).toZonedDateTimeISO(timeZone)
}
