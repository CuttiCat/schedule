import assert from "node:assert/strict"
import { test } from "node:test"
import { hour, minute } from "@cutticat/duration-constants"
import { longestDuration, occurrencesAt, wallWindow } from "#/internal/utils/datetime/wall-clock.ts"
import { QueryWindow } from "#/internal/utils/QueryWindow.ts"
import type { OneTimeEvent } from "#/types/index.ts"

test("wallWindow moves the window to the local clock", () => {
  const start = Date.parse("2026-01-05T10:00:00.000Z")

  assert.deepStrictEqual(
    wallWindow("Europe/Berlin", QueryWindow.fromRange(start, hour.milliseconds), hour.milliseconds),
    QueryWindow.fromRange(start + hour.milliseconds, hour.milliseconds)
  )
})

test("wallWindow widens both sides by a clock jump in the lookback", () => {
  const start = Date.parse("2026-03-29T01:30:00.000Z")
  const wallTime = Date.parse("2026-03-29T03:30:00.000Z")

  assert.deepStrictEqual(
    wallWindow("Europe/Berlin", QueryWindow.fromPoint(start), hour.milliseconds),
    QueryWindow.fromBounds(wallTime - hour.milliseconds, wallTime + hour.milliseconds)
  )
})

test("longestDuration is 0 for no events", () => {
  assert.strictEqual(longestDuration([]), 0)
  assert.strictEqual(
    longestDuration([
      { timestampMs: 0, durationMs: 5 },
      { timestampMs: 0, durationMs: 9 },
    ]),
    9
  )
})

test("occurrencesAt keeps the instants of a wall time that meet the window", () => {
  const event: OneTimeEvent = { timestampMs: 0, durationMs: 30 * minute.milliseconds }
  const wallTime = Date.parse("2026-10-25T02:30:00.000Z")
  const first = Date.parse("2026-10-25T00:30:00.000Z")
  const second = Date.parse("2026-10-25T01:30:00.000Z")

  assert.deepStrictEqual(
    occurrencesAt("Europe/Berlin", event, wallTime, QueryWindow.fromBounds(first, second + 1)),
    [
      { event, startMs: first },
      { event, startMs: second },
    ]
  )
  assert.deepStrictEqual(
    occurrencesAt("Europe/Berlin", event, wallTime, QueryWindow.fromPoint(second)),
    [{ event, startMs: second }]
  )
  assert.deepStrictEqual(
    occurrencesAt(
      "Europe/Berlin",
      event,
      Date.parse("2026-03-29T02:30:00.000Z"),
      QueryWindow.fromBounds(0, Number.MAX_SAFE_INTEGER)
    ),
    []
  )
})
