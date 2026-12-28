import assert from "node:assert/strict"
import { test } from "node:test"
import { hour } from "@cutticat/duration-constants"
import { CompiledSchedule } from "#/CompiledSchedule.ts"
import type { Schedule } from "#/types/index.ts"

test("results follow priority, then start time, then place in the schedule", () => {
  const compiled = new CompiledSchedule({
    timeZone: "UTC",
    events: [
      {
        timestampMs: 5 * hour.milliseconds,
        durationMs: hour.milliseconds,
        priority: 1,
        key: "late",
      },
      {
        timestampMs: hour.milliseconds,
        durationMs: hour.milliseconds,
        priority: 1,
        key: "early",
      },
      {
        timestampMs: hour.milliseconds,
        durationMs: hour.milliseconds,
        priority: 1,
        key: "also-early",
      },
      {
        timestampMs: hour.milliseconds,
        durationMs: hour.milliseconds,
        priority: 4,
        key: "same-start",
      },
      {
        timestampMs: 2 * hour.milliseconds,
        durationMs: hour.milliseconds,
        priority: 9,
        key: "top",
      },
    ],
  })
  const occurrences = compiled.getEvents(new Date(0), { spanMs: 10 * hour.milliseconds })

  assert.deepStrictEqual(
    occurrences.map(occurrence => occurrence.event.key),
    ["top", "same-start", "early", "also-early", "late"]
  )
})

test("the stored event is the normalized copy", () => {
  const timestampMs = 0
  const compiled = new CompiledSchedule({
    timeZone: "UTC",
    events: [{ timestampMs, durationMs: hour.milliseconds, priority: 2, key: "open" }],
  })
  const occurrence = compiled.getEvents(new Date(0))[0]

  assert.ok(occurrence != null && "timestampMs" in occurrence.event)
  assert.strictEqual(occurrence.event, compiled.schedule.events[0])
  assert.strictEqual(occurrence.event.timestampMs, timestampMs)
})

test("an already normalized schedule stays the same document", () => {
  const timestampMs = 0
  const schedule: Schedule = {
    timeZone: "UTC",
    events: [{ timestampMs, durationMs: hour.milliseconds, priority: 2, key: "open" }],
  }
  const compiled = new CompiledSchedule(schedule, { alreadyNormalized: true })
  const occurrence = compiled.getEvents(new Date(0))[0]

  assert.strictEqual(compiled.schedule, schedule)
  assert.ok(occurrence != null && "timestampMs" in occurrence.event)
  assert.strictEqual(occurrence.event, schedule.events[0])
  assert.strictEqual(occurrence.event.timestampMs, timestampMs)
})

test("an empty schedule has no occurrences", () => {
  const compiled = new CompiledSchedule({ timeZone: "UTC", events: [] })

  assert.deepStrictEqual(compiled.getEvents(new Date(0)), [])
  assert.deepStrictEqual(compiled.getEvents(new Date(0), { spanMs: hour.milliseconds }), [])
})

test("a bad instant or span is rejected", () => {
  const compiled = new CompiledSchedule({
    timeZone: "UTC",
    events: [{ timestampMs: 0, durationMs: hour.milliseconds, priority: 0 }],
  })

  assert.throws(() => compiled.getEvents(new Date(Number.NaN)), /instant/)
  assert.throws(() => compiled.getEvents(new Date(0), { spanMs: -1 }), /spanMs/)
  assert.throws(
    () => compiled.getEvents(new Date(0), { spanMs: Number.POSITIVE_INFINITY }),
    /spanMs/
  )
})

test("a zero span matches nothing", () => {
  const compiled = new CompiledSchedule({
    timeZone: "UTC",
    events: [
      { timestampMs: 0, durationMs: hour.milliseconds, key: "once" },
      { repeat: "daily", offsetMs: 0, durationMs: hour.milliseconds, key: "daily" },
    ],
  })

  assert.deepStrictEqual(compiled.getEvents(new Date(0), { spanMs: 0 }), [])
  assert.strictEqual(compiled.getEvents(new Date(0)).length, 2)
})

test("one query finds one-time, fixed-period, and variable-period events", () => {
  const midnight = Date.parse("2026-01-01T00:00:00.000Z")
  const compiled = new CompiledSchedule({
    timeZone: "UTC",
    events: [
      { timestampMs: midnight, durationMs: hour.milliseconds, key: "once" },
      { repeat: "daily", offsetMs: 0, durationMs: hour.milliseconds, key: "daily" },
      { repeat: "monthly", offsetMs: 0, durationMs: hour.milliseconds, key: "monthly" },
      { repeat: "yearly", offsetMs: 0, durationMs: hour.milliseconds, key: "yearly" },
    ],
  })

  assert.deepStrictEqual(
    compiled.getEvents(new Date(midnight)).map(occurrence => occurrence.event.key),
    ["once", "daily", "monthly", "yearly"]
  )
})

test("a daily event is ordered with one-time events", () => {
  const compiled = new CompiledSchedule({
    timeZone: "UTC",
    events: [
      {
        repeat: "daily",
        offsetMs: 0,
        durationMs: 2 * hour.milliseconds,
        priority: 1,
        key: "daily",
      },
      {
        timestampMs: Date.parse("2026-01-05T00:00:00.000Z"),
        durationMs: hour.milliseconds,
        priority: 5,
        key: "once",
      },
    ],
  })

  assert.deepStrictEqual(
    compiled
      .getEvents(new Date("2026-01-05T00:30:00.000Z"))
      .map(occurrence => occurrence.event.key),
    ["once", "daily"]
  )
})

test("an omitted priority sorts as 0", () => {
  const compiled = new CompiledSchedule({
    timeZone: "UTC",
    events: [
      { timestampMs: 0, durationMs: hour.milliseconds, key: "plain" },
      { timestampMs: 0, durationMs: hour.milliseconds, priority: 0, key: "zero" },
      { timestampMs: 0, durationMs: hour.milliseconds, priority: 1, key: "high" },
    ],
  })

  const plain = compiled.schedule.events[0]

  assert.ok(plain != null)
  assert.deepStrictEqual(
    compiled.getEvents(new Date(0)).map(occurrence => occurrence.event.key),
    ["high", "plain", "zero"]
  )
  assert.strictEqual("priority" in plain, false)
})

test("the same start and priority follow place in the schedule", () => {
  const compiled = new CompiledSchedule({
    timeZone: "UTC",
    events: [
      {
        timestampMs: Date.parse("2026-01-05T00:00:00.000Z"),
        durationMs: hour.milliseconds,
        priority: 1,
        key: "once",
      },
      { repeat: "daily", offsetMs: 0, durationMs: hour.milliseconds, priority: 1, key: "daily" },
    ],
  })
  const occurrences = compiled.getEvents(new Date("2026-01-05T00:30:00.000Z"))

  assert.deepStrictEqual(
    occurrences.map(occurrence => occurrence.event.key),
    ["once", "daily"]
  )
  assert.strictEqual(occurrences[0]?.event, compiled.schedule.events[0])
  assert.strictEqual(occurrences[1]?.event, compiled.schedule.events[1])
})

test("a predicate drops a hit whose start it rejects", () => {
  const midnight = Date.parse("2026-01-05T00:00:00.000Z")
  const compiled = new CompiledSchedule({
    timeZone: "UTC",
    events: [
      {
        repeat: "daily",
        offsetMs: 0,
        durationMs: hour.milliseconds,
        priority: 1,
        key: "daily",
        predicate: () => false,
      },
      {
        timestampMs: midnight,
        durationMs: hour.milliseconds,
        priority: 0,
        key: "once",
        predicate: startMs => startMs === midnight,
      },
    ],
  })

  assert.deepStrictEqual(
    compiled
      .getEvents(new Date("2026-01-05T00:30:00.000Z"))
      .map(occurrence => occurrence.event.key),
    ["once"]
  )
})
