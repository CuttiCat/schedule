import assert from "node:assert/strict"
import { test } from "node:test"
import { hour } from "@cutticat/duration-constants"
import { OneTimeEventsIndex } from "#/internal/indexes/OneTimeEventsIndex.ts"
import type { Schedule } from "#/types/index.ts"
import { windowAt } from "../window-at.ts"

test("a one-time event covers the half-open interval", () => {
  const indexed = new OneTimeEventsIndex({
    timeZone: "UTC",
    events: [
      {
        timestampMs: 3_600_000,
        durationMs: 7_200_000,
        priority: 1,
        key: "open",
      },
    ],
  })

  assert.strictEqual(indexed.find(windowAt(3_600_000)).length, 1)
  assert.strictEqual(indexed.find(windowAt(10_800_000 - 1)).length, 1)
  assert.strictEqual(indexed.find(windowAt(10_800_000)).length, 0)
  assert.strictEqual(indexed.find(windowAt(3_600_000 - 1)).length, 0)
})

test("a zero duration matches only the interior of a window", () => {
  const indexed = new OneTimeEventsIndex({
    timeZone: "UTC",
    events: [{ timestampMs: 3_600_000, durationMs: 0, priority: 0, key: "mark" }],
  })

  assert.deepStrictEqual(
    indexed.find(windowAt(3_600_000)).map(occurrence => occurrence.event.key),
    []
  )
  assert.deepStrictEqual(
    indexed.find(windowAt(0, 2 * hour.milliseconds)).map(occurrence => occurrence.event.key),
    ["mark"]
  )
  assert.deepStrictEqual(
    indexed.find(windowAt(3_600_000, 3_600_000)).map(occurrence => occurrence.event.key),
    []
  )
})

test("a fractional duration stays past the truncated instant", () => {
  const indexed = new OneTimeEventsIndex({
    timeZone: "UTC",
    events: [{ timestampMs: 10, durationMs: 1.5, priority: 0 }],
  })

  assert.strictEqual(indexed.find(windowAt(10)).length, 1)
  assert.strictEqual(indexed.find(windowAt(11)).length, 1)
  assert.strictEqual(indexed.find(windowAt(12)).length, 0)
})

test("an earlier long event is found behind later short ones", () => {
  const events: Schedule["events"] = [{ timestampMs: 0, durationMs: 100, priority: 0, key: "long" }]

  for (let startMs = 10; startMs <= 90; startMs += 10) {
    events.push({ timestampMs: startMs, durationMs: 1, priority: 0, key: String(startMs) })
  }

  const indexed = new OneTimeEventsIndex({ timeZone: "UTC", events })

  assert.deepStrictEqual(
    indexed.find(windowAt(95)).map(occurrence => occurrence.event.key),
    ["long"]
  )
  assert.deepStrictEqual(
    indexed.find(windowAt(90)).map(occurrence => occurrence.event.key),
    ["long", "90"]
  )
})

test("a window keeps events that intersect it", () => {
  const indexed = new OneTimeEventsIndex({
    timeZone: "UTC",
    events: [
      { timestampMs: 0, durationMs: 5 * hour.milliseconds, priority: 0, key: "running" },
      {
        timestampMs: 4 * hour.milliseconds,
        durationMs: 2 * hour.milliseconds,
        priority: 0,
        key: "inside",
      },
      {
        timestampMs: 6 * hour.milliseconds,
        durationMs: hour.milliseconds,
        priority: 0,
        key: "at-end",
      },
    ],
  })

  assert.deepStrictEqual(
    indexed
      .find(windowAt(3 * hour.milliseconds, 3 * hour.milliseconds))
      .map(occurrence => occurrence.event.key),
    ["running", "inside"]
  )
  assert.deepStrictEqual(
    indexed
      .find(windowAt(5 * hour.milliseconds, hour.milliseconds))
      .map(occurrence => occurrence.event.key),
    ["inside"]
  )
})

test("a repeating event is skipped", () => {
  const indexed = new OneTimeEventsIndex({
    timeZone: "UTC",
    events: [
      { repeat: "daily", offsetMs: 0, durationMs: hour.milliseconds, priority: 0, key: "daily" },
      { timestampMs: 0, durationMs: hour.milliseconds, priority: 0, key: "once" },
    ],
  })

  assert.deepStrictEqual(
    indexed.find(windowAt(0)).map(occurrence => occurrence.event.key),
    ["once"]
  )
})
