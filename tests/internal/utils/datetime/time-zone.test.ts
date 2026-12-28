import assert from "node:assert/strict"
import { test } from "node:test"
import { hour, minute } from "@cutticat/duration-constants"
import { clockJumps, instantsAtWallTime, wallTimeAt } from "#/internal/utils/datetime/time-zone.ts"

test("wallTimeAt shifts an instant by the zone offset", () => {
  const instant = Date.parse("2026-01-05T10:00:00.000Z")

  assert.strictEqual(wallTimeAt("UTC", instant), instant)
  assert.strictEqual(wallTimeAt("Europe/Berlin", instant), instant + hour.milliseconds)
  assert.strictEqual(
    wallTimeAt("Europe/Berlin", Date.parse("2026-07-05T10:00:00.000Z")),
    Date.parse("2026-07-05T12:00:00.000Z")
  )
})

test("wallTimeAt keeps the fractional part", () => {
  const instant = Date.parse("2026-01-05T10:00:00.000Z") + 0.25

  assert.strictEqual(wallTimeAt("Europe/Berlin", instant), instant + hour.milliseconds)
})

test("instantsAtWallTime finds one instant for an ordinary wall time", () => {
  assert.deepStrictEqual(
    instantsAtWallTime("Europe/Berlin", Date.parse("2026-01-05T11:00:00.000Z")),
    [Date.parse("2026-01-05T10:00:00.000Z")]
  )
})

test("instantsAtWallTime finds nothing inside a gap", () => {
  assert.deepStrictEqual(
    instantsAtWallTime("Europe/Berlin", Date.parse("2026-03-29T02:30:00.000Z")),
    []
  )
  assert.deepStrictEqual(
    instantsAtWallTime("Australia/Lord_Howe", Date.parse("2026-10-04T02:15:00.000Z")),
    []
  )
})

test("instantsAtWallTime finds both instants of a repeated wall time", () => {
  assert.deepStrictEqual(
    instantsAtWallTime("Europe/Berlin", Date.parse("2026-10-25T02:30:00.000Z")),
    [Date.parse("2026-10-25T00:30:00.000Z"), Date.parse("2026-10-25T01:30:00.000Z")]
  )
})

test("instantsAtWallTime keeps the fractional part", () => {
  assert.deepStrictEqual(
    instantsAtWallTime("Europe/Berlin", Date.parse("2026-01-05T11:00:00.000Z") + 0.5),
    [Date.parse("2026-01-05T10:00:00.000Z") + 0.5]
  )
})

test("clockJumps adds every change in either direction", () => {
  assert.strictEqual(
    clockJumps(
      "Europe/Berlin",
      Date.parse("2026-01-01T00:00:00.000Z"),
      Date.parse("2026-12-31T00:00:00.000Z")
    ),
    2 * hour.milliseconds
  )
})

test("clockJumps excludes the start and includes the end", () => {
  const change = Date.parse("2026-03-29T01:00:00.000Z")

  assert.strictEqual(clockJumps("Europe/Berlin", change, change + hour.milliseconds), 0)
  assert.strictEqual(
    clockJumps("Europe/Berlin", change - hour.milliseconds, change),
    hour.milliseconds
  )
  assert.strictEqual(clockJumps("Europe/Berlin", change - hour.milliseconds, change - 1), 0)
})

test("clockJumps measures a 30-minute change", () => {
  assert.strictEqual(
    clockJumps(
      "Australia/Lord_Howe",
      Date.parse("2026-10-03T00:00:00.000Z"),
      Date.parse("2026-10-04T00:00:00.000Z")
    ),
    30 * minute.milliseconds
  )
})

test("clockJumps is zero in UTC", () => {
  assert.strictEqual(
    clockJumps(
      "UTC",
      Date.parse("2026-01-01T00:00:00.000Z"),
      Date.parse("2026-12-31T00:00:00.000Z")
    ),
    0
  )
})
