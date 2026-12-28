import assert from "node:assert/strict"
import { test } from "node:test"
import { day, hour, minute } from "@cutticat/duration-constants"
import type { DeepReadonly } from "@cutticat/types"
import { VariablePeriodEventsIndex } from "#/internal/indexes/VariablePeriodEventsIndex.ts"
import type { VariablePeriodEvent } from "#/types/index.ts"
import { windowAt } from "../window-at.ts"

// Tests

test("a monthly event covers its half-open hour on the 1st", () => {
  const indexed = index("UTC", [
    { repeat: "monthly", offsetMs: 9 * hour.milliseconds, durationMs: hour.milliseconds },
  ])

  assert.deepStrictEqual(starts(indexed, "2026-02-01T09:00:00.000Z"), ["2026-02-01T09:00:00.000Z"])
  assert.deepStrictEqual(starts(indexed, "2026-02-01T09:59:59.999Z"), ["2026-02-01T09:00:00.000Z"])
  assert.deepStrictEqual(starts(indexed, "2026-02-01T10:00:00.000Z"), [])
  assert.deepStrictEqual(starts(indexed, "2026-02-01T08:59:59.999Z"), [])
})

test("a window returns one monthly start per month it meets", () => {
  const indexed = index("UTC", [
    { repeat: "monthly", offsetMs: 9 * hour.milliseconds, durationMs: hour.milliseconds },
  ])

  assert.deepStrictEqual(starts(indexed, "2026-01-15T00:00:00.000Z", 60 * day.milliseconds), [
    "2026-02-01T09:00:00.000Z",
    "2026-03-01T09:00:00.000Z",
  ])
})

test("a negative monthly offset counts from the end of the month", () => {
  const indexed = index("UTC", [
    { repeat: "monthly", offsetMs: -day.milliseconds, durationMs: day.milliseconds },
  ])

  assert.deepStrictEqual(starts(indexed, "2026-02-28T12:00:00.000Z"), ["2026-02-28T00:00:00.000Z"])
  assert.deepStrictEqual(starts(indexed, "2024-02-29T12:00:00.000Z"), ["2024-02-29T00:00:00.000Z"])
  assert.deepStrictEqual(starts(indexed, "2026-01-31T12:00:00.000Z"), ["2026-01-31T00:00:00.000Z"])
})

test("the 31st skips the months that have no 31st", () => {
  const indexed = index("UTC", [
    { repeat: "monthly", offsetMs: 30 * day.milliseconds, durationMs: hour.milliseconds },
  ])

  assert.deepStrictEqual(starts(indexed, "2026-01-01T00:00:00.000Z", 120 * day.milliseconds), [
    "2026-01-31T00:00:00.000Z",
    "2026-03-31T00:00:00.000Z",
  ])
})

test("a monthly event longer than a month has one start per covering month", () => {
  const indexed = index("UTC", [
    { repeat: "monthly", offsetMs: 0, durationMs: 40 * day.milliseconds },
  ])

  assert.deepStrictEqual(starts(indexed, "2026-02-05T00:00:00.000Z"), [
    "2026-01-01T00:00:00.000Z",
    "2026-02-01T00:00:00.000Z",
  ])
})

test("a yearly event with a month counts from the 1st of that month", () => {
  const indexed = index("UTC", [
    { repeat: "yearly", month: 3, offsetMs: 7 * day.milliseconds, durationMs: day.milliseconds },
  ])

  assert.deepStrictEqual(starts(indexed, "2026-03-08T12:00:00.000Z"), ["2026-03-08T00:00:00.000Z"])
  assert.deepStrictEqual(starts(indexed, "2026-01-01T00:00:00.000Z", 365 * day.milliseconds), [
    "2026-03-08T00:00:00.000Z",
  ])
})

test("a negative yearly offset with a month counts from the end of that month", () => {
  const indexed = index("UTC", [
    { repeat: "yearly", month: 12, offsetMs: -day.milliseconds, durationMs: day.milliseconds },
    { repeat: "yearly", month: 2, offsetMs: -day.milliseconds, durationMs: day.milliseconds },
  ])

  assert.deepStrictEqual(starts(indexed, "2026-12-31T12:00:00.000Z"), ["2026-12-31T00:00:00.000Z"])
  assert.deepStrictEqual(starts(indexed, "2024-02-29T12:00:00.000Z"), ["2024-02-29T00:00:00.000Z"])
  assert.deepStrictEqual(starts(indexed, "2026-02-28T12:00:00.000Z"), ["2026-02-28T00:00:00.000Z"])
})

test("a yearly offset past the end of a common year falls only in leap years", () => {
  const indexed = index("UTC", [
    { repeat: "yearly", offsetMs: 365 * day.milliseconds, durationMs: 2 * hour.milliseconds },
  ])

  assert.deepStrictEqual(starts(indexed, "2024-12-31T01:00:00.000Z"), ["2024-12-31T00:00:00.000Z"])
  assert.deepStrictEqual(starts(indexed, "2025-12-31T01:00:00.000Z"), [])
  assert.deepStrictEqual(starts(indexed, "2025-06-01T00:00:00.000Z", 4 * 366 * day.milliseconds), [
    "2028-12-31T00:00:00.000Z",
  ])
})

test("a negative yearly offset without a month counts from the end of the year", () => {
  const indexed = index("UTC", [
    { repeat: "yearly", offsetMs: -day.milliseconds, durationMs: day.milliseconds },
  ])

  assert.deepStrictEqual(starts(indexed, "2025-12-31T12:00:00.000Z"), ["2025-12-31T00:00:00.000Z"])
  assert.deepStrictEqual(starts(indexed, "2024-12-31T12:00:00.000Z"), ["2024-12-31T00:00:00.000Z"])
})

test("a monthly start follows the local midnight of the schedule zone", () => {
  const indexed = index("Asia/Yerevan", [
    { repeat: "monthly", offsetMs: 0, durationMs: hour.milliseconds },
  ])

  assert.deepStrictEqual(starts(indexed, "2026-01-31T20:30:00.000Z"), ["2026-01-31T20:00:00.000Z"])
  assert.deepStrictEqual(starts(indexed, "2026-02-01T00:30:00.000Z"), [])
})

test("a monthly event that started before the spring gap keeps its absolute length", () => {
  const indexed = index("Europe/Berlin", [
    { repeat: "monthly", offsetMs: 27 * day.milliseconds, durationMs: 3 * day.milliseconds },
  ])

  assert.deepStrictEqual(starts(indexed, "2026-03-30T22:30:00.000Z"), ["2026-03-27T23:00:00.000Z"])
  assert.deepStrictEqual(starts(indexed, "2026-03-30T23:00:00.000Z"), [])
})

test("a monthly start in the spring gap is skipped and a repeated one yields both", () => {
  const indexed = index("Europe/Berlin", [
    {
      repeat: "monthly",
      offsetMs: -2 * day.milliseconds - 21 * hour.milliseconds - 30 * minute.milliseconds,
      durationMs: 30 * minute.milliseconds,
    },
  ])

  assert.deepStrictEqual(starts(indexed, "2026-03-28T12:00:00.000Z", day.milliseconds), [])
  assert.deepStrictEqual(starts(indexed, "2026-10-28T12:00:00.000Z", day.milliseconds), [
    "2026-10-29T01:30:00.000Z",
  ])
})

test("a repeated wall time yields both monthly starts", () => {
  const indexed = index("Europe/Berlin", [
    {
      repeat: "monthly",
      offsetMs: 24 * day.milliseconds + 2 * hour.milliseconds + 30 * minute.milliseconds,
      durationMs: 30 * minute.milliseconds,
    },
  ])

  assert.deepStrictEqual(starts(indexed, "2026-10-25T00:00:00.000Z", 2 * hour.milliseconds), [
    "2026-10-25T00:30:00.000Z",
    "2026-10-25T01:30:00.000Z",
  ])
  assert.deepStrictEqual(starts(indexed, "2026-03-25T00:00:00.000Z", 5 * day.milliseconds), [
    "2026-03-25T01:30:00.000Z",
  ])
})

test("one-time and fixed-period events are skipped", () => {
  const indexed = new VariablePeriodEventsIndex({
    timeZone: "UTC",
    events: [
      {
        timestampMs: Date.parse("2026-01-05T00:00:00.000Z"),
        durationMs: day.milliseconds,
        priority: 0,
      },
      { repeat: "daily", offsetMs: 0, durationMs: day.milliseconds, priority: 0 },
    ],
  })

  assert.deepStrictEqual(indexed.find(windowAt("2026-01-05T12:00:00.000Z")), [])
})

// Helpers

function index(
  timeZone: string,
  events: DeepReadonly<VariablePeriodEvent[]>
): VariablePeriodEventsIndex {
  return new VariablePeriodEventsIndex({
    timeZone,
    events: [...events],
  })
}

function starts(indexed: VariablePeriodEventsIndex, iso: string, spanMs = 0): string[] {
  return indexed
    .find(windowAt(iso, spanMs))
    .map(occurrence => occurrence.startMs)
    .sort((left, right) => left - right)
    .map(startMs => new Date(startMs).toISOString())
}
