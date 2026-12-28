import assert from "node:assert/strict"
import { test } from "node:test"
import { day, hour, minute, second } from "@cutticat/duration-constants"
import { normalizeSchedule } from "#/normalization.ts"
import type { Schedule } from "#/types/index.ts"

test("a negative duration is rejected and the start stays put", () => {
  const schedule: Schedule = {
    timeZone: "UTC",
    events: [
      {
        repeat: "daily",
        offsetMs: hour.milliseconds,
        durationMs: -3 * hour.milliseconds,
        priority: 2,
        key: "open",
      },
    ],
  }

  assert.throws(() => normalizeSchedule(schedule), /durationMs/)
  assert.deepStrictEqual(schedule.events[0], {
    repeat: "daily",
    offsetMs: hour.milliseconds,
    durationMs: -3 * hour.milliseconds,
    priority: 2,
    key: "open",
  })
})

test("an omitted priority stays omitted", () => {
  const normalized = normalizeSchedule({
    timeZone: "UTC",
    events: [{ repeat: "daily", offsetMs: 0, durationMs: hour.milliseconds }],
  })
  const event = normalized.events[0]

  assert.ok(event != null)
  assert.strictEqual("priority" in event, false)
})

test("a zero duration is kept", () => {
  const normalized = normalizeSchedule({
    timeZone: "UTC",
    events: [{ repeat: "daily", offsetMs: 0, durationMs: 0, priority: 0 }],
  })

  assert.deepStrictEqual(normalized.events[0], {
    repeat: "daily",
    offsetMs: 0,
    durationMs: 0,
    priority: 0,
  })
})

test("hourly and minutely offsets wrap into one period", () => {
  const normalized = normalizeSchedule({
    timeZone: "UTC",
    events: [
      {
        repeat: "hourly",
        offsetMs: 90 * minute.milliseconds,
        durationMs: 0,
        priority: 0,
      },
      {
        repeat: "minutely",
        offsetMs: -second.milliseconds,
        durationMs: 0,
        priority: 0,
      },
    ],
  })

  assert.deepStrictEqual(normalized.events[0], {
    repeat: "hourly",
    offsetMs: 30 * minute.milliseconds,
    durationMs: 0,
    priority: 0,
  })
  assert.deepStrictEqual(normalized.events[1], {
    repeat: "minutely",
    offsetMs: minute.milliseconds - second.milliseconds,
    durationMs: 0,
    priority: 0,
  })
})

test("daily and weekly offsets wrap into one period", () => {
  const normalized = normalizeSchedule({
    timeZone: "UTC",
    events: [
      {
        repeat: "daily",
        offsetMs: day.milliseconds + hour.milliseconds,
        durationMs: 25 * hour.milliseconds,
        priority: 0,
      },
      {
        repeat: "weekly",
        offsetMs: -hour.milliseconds,
        durationMs: hour.milliseconds,
        priority: 1,
      },
    ],
  })

  assert.strictEqual(normalized.timeZone, "UTC")
  assert.deepStrictEqual(normalized.events[0], {
    repeat: "daily",
    offsetMs: hour.milliseconds,
    durationMs: 25 * hour.milliseconds,
    priority: 0,
  })
  assert.deepStrictEqual(normalized.events[1], {
    repeat: "weekly",
    offsetMs: 7 * day.milliseconds - hour.milliseconds,
    durationMs: hour.milliseconds,
    priority: 1,
  })
})

test("monthly and yearly offsets stay when some period can contain them", () => {
  const normalized = normalizeSchedule({
    timeZone: "UTC",
    events: [
      {
        repeat: "monthly",
        offsetMs: 30 * day.milliseconds,
        durationMs: hour.milliseconds,
        priority: 0,
      },
      {
        repeat: "yearly",
        offsetMs: 365 * day.milliseconds,
        durationMs: hour.milliseconds,
        priority: 0,
      },
      {
        repeat: "monthly",
        offsetMs: -day.milliseconds,
        durationMs: hour.milliseconds,
        priority: 0,
      },
      {
        repeat: "yearly",
        offsetMs: -hour.milliseconds,
        durationMs: hour.milliseconds,
        priority: 0,
      },
    ],
  })

  assert.deepStrictEqual(normalized.events[0], {
    repeat: "monthly",
    offsetMs: 30 * day.milliseconds,
    durationMs: hour.milliseconds,
    priority: 0,
  })
  assert.deepStrictEqual(normalized.events[1], {
    repeat: "yearly",
    offsetMs: 365 * day.milliseconds,
    durationMs: hour.milliseconds,
    priority: 0,
  })
  assert.deepStrictEqual(normalized.events[2], {
    repeat: "monthly",
    offsetMs: -day.milliseconds,
    durationMs: hour.milliseconds,
    priority: 0,
  })
  assert.deepStrictEqual(normalized.events[3], {
    repeat: "yearly",
    offsetMs: -hour.milliseconds,
    durationMs: hour.milliseconds,
    priority: 0,
  })
})

test("a yearly month is kept and bounds the offset", () => {
  const normalized = normalizeSchedule({
    timeZone: "UTC",
    events: [
      {
        repeat: "yearly",
        month: 3,
        offsetMs: 7 * day.milliseconds,
        durationMs: hour.milliseconds,
        priority: 0,
      },
    ],
  })

  assert.deepStrictEqual(normalized.events[0], {
    repeat: "yearly",
    month: 3,
    offsetMs: 7 * day.milliseconds,
    durationMs: hour.milliseconds,
    priority: 0,
  })
  assert.throws(
    () =>
      normalizeSchedule({
        timeZone: "UTC",
        events: [
          {
            repeat: "yearly",
            month: 3,
            offsetMs: 365 * day.milliseconds,
            durationMs: hour.milliseconds,
            priority: 0,
          },
        ],
      }),
    /offsetMs/
  )
  assert.throws(
    () =>
      normalizeSchedule({
        timeZone: "UTC",
        events: [
          { repeat: "yearly", month: 0, offsetMs: 0, durationMs: hour.milliseconds, priority: 0 },
        ],
      }),
    /month/
  )
  assert.throws(
    () =>
      normalizeSchedule({
        timeZone: "UTC",
        events: [
          {
            repeat: "yearly",
            month: 1.5,
            offsetMs: 0,
            durationMs: hour.milliseconds,
            priority: 0,
          },
        ],
      }),
    /integer/
  )
})

test("a yearly offset must fit its month in a leap year", () => {
  const yearly = (month: number, days: number): Schedule => ({
    timeZone: "UTC",
    events: [{ repeat: "yearly", month, offsetMs: days * day.milliseconds, durationMs: 0 }],
  })

  assert.doesNotThrow(() => normalizeSchedule(yearly(2, 28)))
  assert.doesNotThrow(() => normalizeSchedule(yearly(2, -29)))
  assert.doesNotThrow(() => normalizeSchedule(yearly(4, 29)))
  assert.doesNotThrow(() => normalizeSchedule(yearly(12, 30)))
  assert.throws(() => normalizeSchedule(yearly(2, 29)), /offsetMs/)
  assert.throws(() => normalizeSchedule(yearly(2, -30)), /offsetMs/)
  assert.throws(() => normalizeSchedule(yearly(4, 30)), /offsetMs/)
  assert.throws(() => normalizeSchedule(yearly(12, 31)), /offsetMs/)
})

test("a monthly or yearly offset that fits nowhere is rejected", () => {
  assert.throws(
    () =>
      normalizeSchedule({
        timeZone: "UTC",
        events: [
          { repeat: "monthly", offsetMs: 31 * day.milliseconds, durationMs: 0, priority: 0 },
        ],
      }),
    /offsetMs/
  )
  assert.throws(
    () =>
      normalizeSchedule({
        timeZone: "UTC",
        events: [
          {
            repeat: "yearly",
            offsetMs: -367 * day.milliseconds,
            durationMs: hour.milliseconds,
            priority: 0,
          },
        ],
      }),
    /offsetMs/
  )
  assert.throws(
    () =>
      normalizeSchedule({
        timeZone: "UTC",
        events: [
          { repeat: "monthly", offsetMs: -32 * day.milliseconds, durationMs: 0, priority: 0 },
        ],
      }),
    /offsetMs/
  )
})

test("a one-time event keeps its timestamp", () => {
  const timestampMs = Date.parse("2026-01-01T10:00:00.000Z")
  const normalized = normalizeSchedule({
    timeZone: "UTC",
    events: [{ timestampMs, durationMs: hour.milliseconds, priority: 4 }],
  })
  const event = normalized.events[0]

  assert.ok(event != null && "timestampMs" in event)
  assert.strictEqual(event.timestampMs, timestampMs)
  assert.strictEqual(event.durationMs, hour.milliseconds)
})

test("a fractional duration is kept", () => {
  const normalized = normalizeSchedule({
    timeZone: "UTC",
    events: [{ repeat: "daily", offsetMs: 1.5, durationMs: 1.5, priority: 0 }],
  })
  const event = normalized.events[0]

  assert.ok(event != null && "offsetMs" in event)
  assert.strictEqual(event.offsetMs, 1.5)
  assert.strictEqual(event.durationMs, 1.5)
})

test("the time zone is stored under its canonical name", () => {
  const normalized = normalizeSchedule({ timeZone: "Etc/UTC", events: [] })
  assert.strictEqual(normalized.timeZone, "UTC")
})

test("an unknown time zone is rejected", () => {
  assert.throws(() => normalizeSchedule({ timeZone: "Not/AZone", events: [] }), /time zone/)
})

test("non-finite numbers and an invalid timestamp are rejected", () => {
  assert.throws(
    () =>
      normalizeSchedule({
        timeZone: "UTC",
        events: [
          { repeat: "daily", offsetMs: 0, durationMs: Number.POSITIVE_INFINITY, priority: 0 },
        ],
      }),
    /durationMs/
  )
  assert.throws(
    () =>
      normalizeSchedule({
        timeZone: "UTC",
        events: [{ timestampMs: Number.NaN, durationMs: hour.milliseconds, priority: 0 }],
      }),
    /timestampMs/
  )
  assert.throws(
    () =>
      normalizeSchedule({
        timeZone: "UTC",
        events: [{ timestampMs: 0, durationMs: hour.milliseconds, priority: Number.NaN }],
      }),
    /priority/
  )
})

test("an omitted key stays omitted and a given one is kept", () => {
  const normalized = normalizeSchedule({
    timeZone: "UTC",
    events: [
      { timestampMs: 0, durationMs: 0 },
      { timestampMs: 0, durationMs: 0, key: "named" },
    ],
  })

  assert.strictEqual(normalized.events[0] != null && "key" in normalized.events[0], false)
  assert.strictEqual(normalized.events[1]?.key, "named")
})

test("an error names the event and states the rule", () => {
  const reject = (event: Schedule["events"][number]): void =>
    void normalizeSchedule({ timeZone: "UTC", events: [{ timestampMs: 0, durationMs: 0 }, event] })

  assert.throws(() => reject({ timestampMs: 0, durationMs: -1 }), {
    message: "events[1].durationMs must be at least 0, got -1",
  })
  assert.throws(() => reject({ repeat: "yearly", month: 13, offsetMs: 0, durationMs: 0 }), {
    message: "events[1].month must be from 1 to 12, got 13",
  })
  assert.throws(
    () => reject({ repeat: "monthly", offsetMs: 31 * day.milliseconds, durationMs: 0 }),
    {
      message:
        "events[1].offsetMs must be at least -2678400000 and less than 2678400000, got 2678400000",
    }
  )
  assert.throws(
    () => reject({ repeat: "yearly", offsetMs: -367 * day.milliseconds, durationMs: 0 }),
    {
      message:
        "events[1].offsetMs must be at least -31622400000 and less than 31622400000, " +
        "got -31708800000",
    }
  )
})
