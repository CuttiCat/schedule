import assert from "node:assert/strict"
import { test } from "node:test"
import { day, hour, minute, second } from "@cutticat/duration-constants"
import { FixedPeriodEventsIndex } from "#/internal/indexes/FixedPeriodEventsIndex.ts"
import type { Schedule } from "#/types/index.ts"
import { windowAt } from "../window-at.ts"

test("a daily event covers its half-open local hour", () => {
  const indexed = new FixedPeriodEventsIndex({
    timeZone: "UTC",
    events: [
      {
        repeat: "daily",
        offsetMs: 10 * hour.milliseconds,
        durationMs: hour.milliseconds,
        priority: 0,
        key: "ten",
      },
    ],
  })
  const midnight = Date.parse("2026-01-05T00:00:00.000Z")
  const open = midnight + Math.ceil(10 * hour.milliseconds)
  const shut = midnight + 11 * hour.milliseconds

  assert.deepStrictEqual(
    indexed.find(windowAt(open)).map(occurrence => occurrence.event.key),
    ["ten"]
  )
  assert.deepStrictEqual(
    indexed.find(windowAt(shut - 1)).map(occurrence => occurrence.event.key),
    ["ten"]
  )
  assert.deepStrictEqual(
    indexed.find(windowAt(shut)).map(occurrence => occurrence.event.key),
    []
  )
  assert.deepStrictEqual(
    indexed.find(windowAt(open - 1)).map(occurrence => occurrence.event.key),
    []
  )
})

test("a daily event of two days has one start per covered midnight", () => {
  const indexed = new FixedPeriodEventsIndex({
    timeZone: "UTC",
    events: [{ repeat: "daily", offsetMs: 0, durationMs: 2 * day.milliseconds, priority: 0 }],
  })
  const occurrences = indexed.find(windowAt("2026-01-05T12:00:00.000Z"))

  assert.deepStrictEqual(
    occurrences.map(occurrence => occurrence.startMs).sort((left, right) => left - right),
    [Date.parse("2026-01-04T00:00:00.000Z"), Date.parse("2026-01-05T00:00:00.000Z")]
  )
})

test("a two-day window adds one more start", () => {
  const indexed = new FixedPeriodEventsIndex({
    timeZone: "UTC",
    events: [{ repeat: "daily", offsetMs: 0, durationMs: 2 * day.milliseconds, priority: 0 }],
  })
  const occurrences = indexed.find(windowAt("2026-01-05T00:00:00.000Z", 2 * day.milliseconds))

  assert.deepStrictEqual(
    occurrences.map(occurrence => occurrence.startMs).sort((left, right) => left - right),
    [
      Date.parse("2026-01-04T00:00:00.000Z"),
      Date.parse("2026-01-05T00:00:00.000Z"),
      Date.parse("2026-01-06T00:00:00.000Z"),
    ]
  )
})

test("a daily event that crosses midnight is found after midnight", () => {
  const indexed = new FixedPeriodEventsIndex({
    timeZone: "UTC",
    events: [
      {
        repeat: "daily",
        offsetMs: 22 * hour.milliseconds,
        durationMs: 4 * hour.milliseconds,
        priority: 0,
        key: "late",
      },
    ],
  })

  assert.deepStrictEqual(
    indexed.find(windowAt("2026-01-05T23:00:00.000Z")).map(occurrence => occurrence.startMs),
    [Date.parse("2026-01-05T22:00:00.000Z")]
  )
  assert.deepStrictEqual(
    indexed.find(windowAt("2026-01-06T01:00:00.000Z")).map(occurrence => occurrence.startMs),
    [Date.parse("2026-01-05T22:00:00.000Z")]
  )
  assert.deepStrictEqual(indexed.find(windowAt("2026-01-06T02:00:00.000Z")), [])
})

test("a weekly event follows local Monday in the schedule zone", () => {
  const indexed = new FixedPeriodEventsIndex({
    timeZone: "Asia/Yerevan",
    events: [
      {
        repeat: "weekly",
        offsetMs: 10 * hour.milliseconds,
        durationMs: hour.milliseconds,
        priority: 0,
        key: "mon",
      },
    ],
  })

  const mondayMidnight = Date.parse("2026-01-04T20:00:00.000Z")

  assert.deepStrictEqual(
    indexed
      .find(windowAt(mondayMidnight + Math.ceil(10 * hour.milliseconds)))
      .map(occurrence => occurrence.event.key),
    ["mon"]
  )
  assert.deepStrictEqual(
    indexed.find(windowAt("2026-01-05T10:00:00.000Z")).map(occurrence => occurrence.event.key),
    []
  )
})

test("a weekly event that starts on Sunday overlaps Monday morning", () => {
  const indexed = new FixedPeriodEventsIndex({
    timeZone: "UTC",
    events: [
      {
        repeat: "weekly",
        offsetMs: 6 * day.milliseconds + 23 * hour.milliseconds,
        durationMs: 2 * hour.milliseconds,
        priority: 0,
        key: "sunday",
      },
    ],
  })
  const occurrences = indexed.find(windowAt("2026-01-05T00:00:00.000Z", hour.milliseconds))

  assert.deepStrictEqual(
    occurrences.map(occurrence => occurrence.startMs),
    [Date.parse("2026-01-04T23:00:00.000Z")]
  )
})

test("a zero-duration daily event matches only the interior of a window", () => {
  const indexed = new FixedPeriodEventsIndex({
    timeZone: "UTC",
    events: [
      {
        repeat: "daily",
        offsetMs: 10 * hour.milliseconds,
        durationMs: 0,
        priority: 0,
        key: "mark",
      },
    ],
  })

  assert.deepStrictEqual(indexed.find(windowAt("2026-01-05T10:00:00.000Z")), [])
  assert.deepStrictEqual(
    indexed
      .find(windowAt("2026-01-05T09:00:00.000Z", 2 * hour.milliseconds))
      .map(occurrence => occurrence.event.key),
    ["mark"]
  )
  assert.deepStrictEqual(indexed.find(windowAt("2026-01-05T10:00:00.000Z", hour.milliseconds)), [])
})

test("two daily events with the same start are both returned", () => {
  const indexed = new FixedPeriodEventsIndex({
    timeZone: "UTC",
    events: [
      {
        repeat: "daily",
        offsetMs: hour.milliseconds,
        durationMs: hour.milliseconds,
        priority: 0,
        key: "first",
      },
      {
        repeat: "daily",
        offsetMs: hour.milliseconds,
        durationMs: hour.milliseconds,
        priority: 0,
        key: "second",
      },
    ],
  })

  assert.deepStrictEqual(
    indexed
      .find(windowAt("2026-01-05T01:30:00.000Z"))
      .map(occurrence => occurrence.event.key)
      .sort(),
    ["first", "second"]
  )
})

test("one-time, monthly, and yearly events are skipped", () => {
  const schedule: Schedule = {
    timeZone: "UTC",
    events: [
      {
        timestampMs: Date.parse("2026-01-05T00:00:00.000Z"),
        durationMs: day.milliseconds,
        priority: 0,
      },
      { repeat: "monthly", offsetMs: 0, durationMs: hour.milliseconds, priority: 0, key: "month" },
      { repeat: "yearly", offsetMs: 0, durationMs: hour.milliseconds, priority: 0, key: "year" },
    ],
  }
  const indexed = new FixedPeriodEventsIndex(schedule)

  assert.deepStrictEqual(indexed.find(windowAt("2026-01-05T00:30:00.000Z", day.milliseconds)), [])
})

test("a gap is skipped and a repeated hour yields both instants", () => {
  const indexed = new FixedPeriodEventsIndex({
    timeZone: "Europe/Berlin",
    events: [
      {
        repeat: "daily",
        offsetMs: 2 * hour.milliseconds + 30 * minute.milliseconds,
        durationMs: 30 * minute.milliseconds,
        priority: 0,
        key: "half",
      },
    ],
  })

  assert.deepStrictEqual(
    indexed.find(windowAt("2026-03-28T01:30:00.000Z")).map(occurrence => occurrence.event.key),
    ["half"]
  )
  assert.deepStrictEqual(indexed.find(windowAt("2026-03-29T01:00:00.000Z")), [])
  assert.deepStrictEqual(
    indexed.find(windowAt("2026-03-30T00:30:00.000Z")).map(occurrence => occurrence.event.key),
    ["half"]
  )

  assert.deepStrictEqual(
    indexed.find(windowAt("2026-10-25T00:30:00.000Z")).map(occurrence => occurrence.startMs),
    [Date.parse("2026-10-25T00:30:00.000Z")]
  )
  assert.deepStrictEqual(
    indexed.find(windowAt("2026-10-25T01:30:00.000Z")).map(occurrence => occurrence.startMs),
    [Date.parse("2026-10-25T01:30:00.000Z")]
  )
})

test("a spring-forward day places the wall time after the gap", () => {
  const indexed = new FixedPeriodEventsIndex({
    timeZone: "Europe/Berlin",
    events: [
      {
        repeat: "daily",
        offsetMs: 4 * hour.milliseconds,
        durationMs: hour.milliseconds,
        priority: 0,
        key: "four",
      },
    ],
  })

  assert.deepStrictEqual(
    indexed.find(windowAt("2026-03-29T02:30:00.000Z")).map(occurrence => occurrence.startMs),
    [Date.parse("2026-03-29T02:00:00.000Z")]
  )
})

test("a window across the spring gap skips the missing hour", () => {
  const indexed = new FixedPeriodEventsIndex({
    timeZone: "Europe/Berlin",
    events: [
      {
        repeat: "daily",
        offsetMs: 2 * hour.milliseconds + 30 * minute.milliseconds,
        durationMs: 30 * minute.milliseconds,
        priority: 0,
        key: "missing",
      },
      {
        repeat: "daily",
        offsetMs: 4 * hour.milliseconds,
        durationMs: hour.milliseconds,
        priority: 0,
        key: "four",
      },
    ],
  })

  assert.deepStrictEqual(
    indexed
      .find(windowAt("2026-03-29T00:30:00.000Z", 2 * hour.milliseconds))
      .map(occurrence => occurrence.event.key),
    ["four"]
  )
})

test("a window across the repeated hour returns both starts", () => {
  const indexed = new FixedPeriodEventsIndex({
    timeZone: "Europe/Berlin",
    events: [
      {
        repeat: "daily",
        offsetMs: 2 * hour.milliseconds + 30 * minute.milliseconds,
        durationMs: 30 * minute.milliseconds,
        priority: 0,
        key: "half",
      },
    ],
  })

  assert.deepStrictEqual(
    indexed
      .find(windowAt("2026-10-25T00:00:00.000Z", 2 * hour.milliseconds))
      .map(occurrence => occurrence.startMs),
    [Date.parse("2026-10-25T00:30:00.000Z"), Date.parse("2026-10-25T01:30:00.000Z")]
  )
})

test("a spring-forward day keeps an event running past its wall-clock end", () => {
  const indexed = new FixedPeriodEventsIndex({
    timeZone: "Europe/Berlin",
    events: [
      {
        repeat: "daily",
        offsetMs: hour.milliseconds,
        durationMs: 3 * hour.milliseconds,
        priority: 0,
        key: "long",
      },
    ],
  })
  const startMs = Date.parse("2026-03-29T00:00:00.000Z")

  assert.deepStrictEqual(
    indexed.find(windowAt("2026-03-29T02:30:00.000Z")).map(occurrence => occurrence.startMs),
    [startMs]
  )
  assert.deepStrictEqual(
    indexed
      .find(windowAt("2026-03-29T02:30:00.000Z", 30 * minute.milliseconds))
      .map(occurrence => occurrence.startMs),
    [startMs]
  )
})

test("an overnight event is still running after the spring gap", () => {
  const indexed = new FixedPeriodEventsIndex({
    timeZone: "Europe/Berlin",
    events: [
      {
        repeat: "daily",
        offsetMs: 23 * hour.milliseconds,
        durationMs: 4 * hour.milliseconds,
        priority: 0,
        key: "late",
      },
    ],
  })
  const startMs = Date.parse("2026-03-28T22:00:00.000Z")

  assert.deepStrictEqual(
    indexed.find(windowAt("2026-03-29T01:30:00.000Z")).map(occurrence => occurrence.startMs),
    [startMs]
  )
  assert.deepStrictEqual(
    indexed
      .find(windowAt("2026-03-29T01:00:00.000Z", hour.milliseconds))
      .map(occurrence => occurrence.startMs),
    [startMs]
  )
})

test("a fall-back window finds the second copy of a rewound phase", () => {
  const indexed = new FixedPeriodEventsIndex({
    timeZone: "Europe/Berlin",
    events: [
      {
        repeat: "daily",
        offsetMs: 2 * hour.milliseconds + 10 * minute.milliseconds,
        durationMs: 5 * minute.milliseconds,
        priority: 0,
        key: "ten",
      },
    ],
  })

  assert.deepStrictEqual(
    indexed
      .find(windowAt("2026-10-25T00:50:00.000Z", 30 * minute.milliseconds))
      .map(occurrence => occurrence.startMs),
    [Date.parse("2026-10-25T01:10:00.000Z")]
  )
})

test("a 30-minute spring-forward keeps the event through the skipped labels", () => {
  const indexed = new FixedPeriodEventsIndex({
    timeZone: "Australia/Lord_Howe",
    events: [
      {
        repeat: "daily",
        offsetMs: 1.5 * hour.milliseconds,
        durationMs: hour.milliseconds,
        priority: 0,
        key: "one",
      },
    ],
  })

  assert.deepStrictEqual(
    indexed.find(windowAt("2026-10-03T15:45:00.000Z")).map(occurrence => occurrence.startMs),
    [Date.parse("2026-10-03T15:00:00.000Z")]
  )
})

test("an hourly event covers its half-open minutes", () => {
  const indexed = new FixedPeriodEventsIndex({
    timeZone: "UTC",
    events: [
      {
        repeat: "hourly",
        offsetMs: 10 * minute.milliseconds,
        durationMs: 20 * minute.milliseconds,
        priority: 0,
        key: "ten",
      },
    ],
  })
  const open = Date.parse("2026-01-05T01:10:00.000Z")
  const shut = Date.parse("2026-01-05T01:30:00.000Z")

  assert.deepStrictEqual(
    indexed.find(windowAt(open)).map(occurrence => occurrence.event.key),
    ["ten"]
  )
  assert.deepStrictEqual(
    indexed.find(windowAt(shut - 1)).map(occurrence => occurrence.event.key),
    ["ten"]
  )
  assert.deepStrictEqual(indexed.find(windowAt(shut)), [])
  assert.deepStrictEqual(indexed.find(windowAt(open - 1)), [])
})

test("an hourly event that crosses the hour is found in the next hour", () => {
  const indexed = new FixedPeriodEventsIndex({
    timeZone: "UTC",
    events: [
      {
        repeat: "hourly",
        offsetMs: 50 * minute.milliseconds,
        durationMs: 20 * minute.milliseconds,
        priority: 0,
        key: "late",
      },
    ],
  })

  assert.deepStrictEqual(
    indexed.find(windowAt("2026-01-05T02:05:00.000Z")).map(occurrence => occurrence.startMs),
    [Date.parse("2026-01-05T01:50:00.000Z")]
  )
  assert.deepStrictEqual(indexed.find(windowAt("2026-01-05T02:10:00.000Z")), [])
})

test("a minutely event covers its half-open seconds", () => {
  const indexed = new FixedPeriodEventsIndex({
    timeZone: "UTC",
    events: [
      {
        repeat: "minutely",
        offsetMs: 15 * second.milliseconds,
        durationMs: 10 * second.milliseconds,
        priority: 0,
        key: "quarter",
      },
    ],
  })
  const open = Date.parse("2026-01-05T01:10:15.000Z")
  const shut = Date.parse("2026-01-05T01:10:25.000Z")

  assert.deepStrictEqual(
    indexed.find(windowAt(open)).map(occurrence => occurrence.event.key),
    ["quarter"]
  )
  assert.deepStrictEqual(
    indexed.find(windowAt(shut - 1)).map(occurrence => occurrence.event.key),
    ["quarter"]
  )
  assert.deepStrictEqual(indexed.find(windowAt(shut)), [])
  assert.deepStrictEqual(indexed.find(windowAt(open - 1)), [])
})

test("a minutely event that crosses the minute is found in the next minute", () => {
  const indexed = new FixedPeriodEventsIndex({
    timeZone: "UTC",
    events: [
      {
        repeat: "minutely",
        offsetMs: 50 * second.milliseconds,
        durationMs: 20 * second.milliseconds,
        priority: 0,
        key: "late",
      },
    ],
  })

  assert.deepStrictEqual(
    indexed.find(windowAt("2026-01-05T01:11:05.000Z")).map(occurrence => occurrence.startMs),
    [Date.parse("2026-01-05T01:10:50.000Z")]
  )
  assert.deepStrictEqual(indexed.find(windowAt("2026-01-05T01:11:10.000Z")), [])
})

test("an hourly event that crosses the spring gap is still running after it", () => {
  const indexed = new FixedPeriodEventsIndex({
    timeZone: "Europe/Berlin",
    events: [
      {
        repeat: "hourly",
        offsetMs: 30 * minute.milliseconds,
        durationMs: 45 * minute.milliseconds,
        priority: 0,
        key: "half",
      },
    ],
  })
  const startMs = Date.parse("2026-03-29T00:30:00.000Z")

  assert.deepStrictEqual(
    indexed.find(windowAt("2026-03-29T01:10:00.000Z")).map(occurrence => occurrence.startMs),
    [startMs]
  )
  assert.deepStrictEqual(indexed.find(windowAt("2026-03-29T01:20:00.000Z")), [])
})

test("a window after the spring gap keeps the hourly event that started before it", () => {
  const indexed = new FixedPeriodEventsIndex({
    timeZone: "Europe/Berlin",
    events: [
      {
        repeat: "hourly",
        offsetMs: 30 * minute.milliseconds,
        durationMs: 45 * minute.milliseconds,
        priority: 0,
        key: "half",
      },
    ],
  })

  assert.deepStrictEqual(
    indexed
      .find(windowAt("2026-03-29T01:00:00.000Z", 20 * minute.milliseconds))
      .map(occurrence => occurrence.startMs),
    [Date.parse("2026-03-29T00:30:00.000Z")]
  )
})

test("an hourly event longer than an hour keeps the start from before the spring gap", () => {
  const indexed = new FixedPeriodEventsIndex({
    timeZone: "Europe/Berlin",
    events: [
      {
        repeat: "hourly",
        offsetMs: 0,
        durationMs: 90 * minute.milliseconds,
        priority: 0,
        key: "long",
      },
    ],
  })

  assert.deepStrictEqual(
    indexed
      .find(windowAt("2026-03-29T01:10:00.000Z"))
      .map(occurrence => occurrence.startMs)
      .sort((left, right) => left - right),
    [Date.parse("2026-03-29T00:00:00.000Z"), Date.parse("2026-03-29T01:00:00.000Z")]
  )
})

test("an hourly event after a 30-minute spring-forward starts at its own label", () => {
  const indexed = new FixedPeriodEventsIndex({
    timeZone: "Australia/Lord_Howe",
    events: [
      {
        repeat: "hourly",
        offsetMs: 45 * minute.milliseconds,
        durationMs: 10 * minute.milliseconds,
        priority: 0,
        key: "late",
      },
    ],
  })

  assert.deepStrictEqual(
    indexed.find(windowAt("2026-10-03T15:50:00.000Z")).map(occurrence => occurrence.startMs),
    [Date.parse("2026-10-03T15:45:00.000Z")]
  )
})

test("a window across the repeated hour returns each hourly start once", () => {
  const indexed = new FixedPeriodEventsIndex({
    timeZone: "Europe/Berlin",
    events: [
      {
        repeat: "hourly",
        offsetMs: 30 * minute.milliseconds,
        durationMs: 10 * minute.milliseconds,
        priority: 0,
        key: "half",
      },
    ],
  })

  assert.deepStrictEqual(
    indexed
      .find(windowAt("2026-10-25T00:00:00.000Z", 2 * hour.milliseconds))
      .map(occurrence => occurrence.startMs)
      .sort((left, right) => left - right),
    [Date.parse("2026-10-25T00:30:00.000Z"), Date.parse("2026-10-25T01:30:00.000Z")]
  )
})

test("a daily event of four days keeps a start from before a spring gap two days back", () => {
  const indexed = new FixedPeriodEventsIndex({
    timeZone: "Europe/Berlin",
    events: [{ repeat: "daily", offsetMs: 0, durationMs: 4 * day.milliseconds, priority: 0 }],
  })

  assert.deepStrictEqual(
    indexed
      .find(windowAt("2026-03-30T22:30:00.000Z"))
      .map(occurrence => occurrence.startMs)
      .sort((left, right) => left - right),
    [
      Date.parse("2026-03-26T23:00:00.000Z"),
      Date.parse("2026-03-27T23:00:00.000Z"),
      Date.parse("2026-03-28T23:00:00.000Z"),
      Date.parse("2026-03-29T22:00:00.000Z"),
      Date.parse("2026-03-30T22:00:00.000Z"),
    ]
  )
})

test("a minutely event that crosses the spring gap is still running after it", () => {
  const indexed = new FixedPeriodEventsIndex({
    timeZone: "Europe/Berlin",
    events: [
      {
        repeat: "minutely",
        offsetMs: 50 * second.milliseconds,
        durationMs: 20 * second.milliseconds,
        priority: 0,
        key: "late",
      },
    ],
  })

  assert.deepStrictEqual(
    indexed.find(windowAt("2026-03-29T01:00:05.000Z")).map(occurrence => occurrence.startMs),
    [Date.parse("2026-03-29T00:59:50.000Z")]
  )
})

test("a minutely event that crosses a 30 minute spring gap is still running", () => {
  const indexed = new FixedPeriodEventsIndex({
    timeZone: "Australia/Lord_Howe",
    events: [
      {
        repeat: "minutely",
        offsetMs: 50 * second.milliseconds,
        durationMs: 20 * second.milliseconds,
        priority: 0,
        key: "late",
      },
    ],
  })

  assert.deepStrictEqual(
    indexed.find(windowAt("2026-10-03T15:30:05.000Z")).map(occurrence => occurrence.startMs),
    [Date.parse("2026-10-03T15:29:50.000Z")]
  )
})

test("a long daily event does not pull in a short one at another hour", () => {
  const indexed = new FixedPeriodEventsIndex({
    timeZone: "UTC",
    events: [
      {
        repeat: "daily",
        offsetMs: 3 * hour.milliseconds,
        durationMs: hour.milliseconds,
        key: "short",
      },
      {
        repeat: "daily",
        offsetMs: 10 * hour.milliseconds,
        durationMs: 48 * hour.milliseconds,
        key: "long",
      },
    ],
  })

  assert.deepStrictEqual(
    indexed.find(windowAt("2026-01-05T10:30:00.000Z")).map(occurrence => occurrence.event.key),
    ["long", "long"]
  )
})

test("only the daily hour that contains the instant matches", () => {
  const events: Schedule["events"] = Array.from({ length: 24 }, (_, hourOfDay) => ({
    repeat: "daily",
    offsetMs: hourOfDay * hour.milliseconds,
    durationMs: hour.milliseconds,
    key: String(hourOfDay),
  }))
  const indexed = new FixedPeriodEventsIndex({ timeZone: "UTC", events })

  assert.deepStrictEqual(
    indexed.find(windowAt("2026-01-05T15:30:00.000Z")).map(occurrence => occurrence.event.key),
    ["15"]
  )
})
