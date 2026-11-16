# @cutticat/schedule

Find which events are on right now, or which ones overlap the next minute,
without walking the whole list. Opening hours, a booking calendar, and a
mini-cron of thousands of jobs share one document. A query stays fast as that
document grows.

An event happens once, or it repeats every minute, hour, day, week, month, or
year, in one time zone, for a duration you choose. You decide what it means.
The library says when it is on.

## Install

```bash
pnpm add @cutticat/schedule
```

Handy when you write durations by hand.
[`@cutticat/ms`](https://www.npmjs.com/package/@cutticat/ms) turns `ms("9h")`
into `32_400_000`, which is what the examples below do. The schedule package
does not depend on it. Use `ms` for minutes, hours, and days. Leave months
and years alone: `ms` counts a month as 30 days and a year as 365, and this
library follows the calendar.

```bash
pnpm add @cutticat/ms
```

## Usage

```typescript
import { ms } from "@cutticat/ms"
import { CompiledSchedule, type Schedule } from "@cutticat/schedule"

const schedule: Schedule = {
  timeZone: "Asia/Yerevan",
  events: [
    { repeat: "weekly", offsetMs: ms("10h"), durationMs: ms("9h"), key: "open" },
    {
      timestampMs: Date.parse("2026-01-01T00:00:00.000Z"),
      durationMs: ms("1d"),
      priority: 1,
      key: "closed",
    },
    {
      repeat: "yearly",
      month: 3,
      offsetMs: ms("7d"),
      durationMs: ms("1d"),
      key: "march-8",
    },
  ],
}

const compiled = new CompiledSchedule(schedule)

compiled.getEvents(new Date()) // running now, highest priority first
compiled.getEvents(new Date(), { spanMs: ms("1h") }) // overlapping the next hour
```

Monday in Yerevan the shop is open from 10:00 for nine hours. 1 January is
closed all day and wins over the shop hours, because its priority is higher.
8 March is closed every year. Build a new `CompiledSchedule` when the document
changes, then ask the same instance as often as you like.

## Writing events

A `Schedule` is a time zone and a list.

```typescript
type Schedule = {
  timeZone: string
  events: Event[]
}
```

`timeZone` is an IANA name, such as `"Asia/Yerevan"`. Repeating events follow
that clock. The list order is kept, and a query uses it as the last tiebreak.

Every event has a `durationMs`: how long it stays on, zero or more. It covers
`[start, start + durationMs)`, so the end instant itself is already off. A
zero duration covers no instant.

Three fields are optional:

- `priority` — a larger number wins when events overlap. Leave it out and it
  counts as 0.
- `key` — your label. It is stored and never read.
- `predicate` — `(startMs: number) => boolean`. Called with the start of a
  hit. Return false and that hit is dropped.

### Once

`timestampMs` is the absolute start, in epoch milliseconds.

```typescript
{ timestampMs: Date.parse("2026-01-01T00:00:00.000Z"), durationMs: ms("1d"), key: "closed" }
```

### Again and again

`repeat` picks the period. `offsetMs` is how far the start sits from the
beginning of that period. A negative offset counts back from the end, so
`ms("-1d")` on a monthly event is the last midnight of the month. Minute,
hour, day, and week offsets wrap into one period: `ms("-1h")` on a daily event
is 23:00.

| `repeat` | Counts from | `offsetMs` must |
| --- | --- | --- |
| `minutely` | the start of the local minute | wrap into one minute |
| `hourly` | the start of the local hour | wrap into one hour |
| `daily` | local midnight | wrap into one day |
| `weekly` | local Monday midnight | wrap into one week |
| `monthly` | midnight on the 1st | stay inside `[-31 days, 31 days)` |
| `yearly` | midnight on 1 January | stay inside `[-366 days, 366 days)` |
| `yearly` with `month` | midnight on the 1st of that month | fit that month in a leap year |

`month` is an integer from 1 to 12. February then allows 29 days and April
allows 30, the length of that month in a leap year. A period that cannot hold
the offset is skipped. `ms("30d")` monthly is the 31st, so February, April,
June, September, and November have no start. `ms("365d")` yearly, with no
month, is 31 December and happens only in leap years.

```typescript
{ repeat: "monthly", offsetMs: ms("-1d"), durationMs: ms("1h"), key: "last-day" }
{ repeat: "yearly", month: 3, offsetMs: ms("7d"), durationMs: ms("1d"), key: "march-8" }
```

The first starts at the last local midnight of each month. The second starts
at midnight on 8 March.

The clock can skip a local time, as when daylight saving begins. That start
does not happen. The clock can also repeat a local time, and then there are
two starts. The duration does not stretch or shrink with the jump: one hour
lasts one hour.

The same rules sit next to the types in
[`lib/types/Event.ts`](./lib/types/Event.ts).

## Asking

```typescript
const compiled = new CompiledSchedule(schedule)
```

The constructor normalizes the document and indexes it. `compiled.schedule` is
that stored copy. Hits point at it, not at the object you passed in. The time
zone is kept under the name `Intl` uses, so an alias becomes the canonical
one. Minute, hour, day, and week offsets are wrapped into one period. Anything
omitted stays omitted.

You can normalize yourself with `normalizeSchedule(schedule)`. It returns a
new document and does not change the input. Hand that result to the
constructor as `new CompiledSchedule(schedule, { alreadyNormalized: true })`
and validation is skipped. Pass this only for a document
`normalizeSchedule` just returned.

A bad document throws an `Error`, and the message names the field:
`events[3].durationMs`.

```typescript
compiled.getEvents(instant)
compiled.getEvents(instant, { spanMs })
```

`instant` is a `Date`. With no `spanMs`, you are asking about that instant. A
hit covers it when `startMs <= instant < startMs + durationMs`, so a zero
duration never matches.

`spanMs` opens a window `[instant, instant + spanMs)`. A hit that overlaps it
is returned. A zero duration matches only strictly inside the window. A
`spanMs` of 0 matches nothing. `spanMs` has to be finite and at least 0. A bad
instant or span throws.

A hit looks like this:

```typescript
type EventOccurrence = {
  event: Event
  startMs: number
}
```

`startMs` is the absolute start, in epoch milliseconds, and it may be
fractional. The hit ends at `startMs + event.durationMs`.

Hits come back with the highest priority first. The same priority is ordered
by `startMs`, and the same start keeps the order of `compiled.schedule`.

## How fast a query is

Indexing takes O(n log n), where `n` is the number of events. A query then
searches three groups and spends O(k log k) sorting the k hits it keeps.

For ordinary events a short query is O(log n + k log k). A cron that asks who
fires in the next minute does not slow down just because the job list grew
from a hundred to a hundred thousand.

### One-time

Binary search on the start, then a look at the events that might reach the
window.

O(log n + w). Here `n` is the number of one-time events, and `w` is how many
of them start between the longest one-time duration before the window and the
window's end. One very long one-time event widens every query: the search
scans the one-time events that start before it ends.

### Minute, hour, day, and week

Four searches, one per period. Events shorter than the period are
binary-searched at the anchors the window can reach: each minute, hour, day,
or Monday. A longer event is checked once per anchor it covers, about one
anchor for every period of its duration.

O(h + a log n) per period. `n` is how many events use that period. `a` is how
many anchors a short event can reach the window from. `h` is how many
occurrences get checked: one per anchor of each long event, plus the short
events the binary search returns.

The window is also shifted onto the local clock. That walks every clock jump
from the longest duration before the window to its end. In a zone with
daylight saving this is a handful per year, not per event.

### Month and year

The same search, over a fixed handful of tracks: the monthly events, the
yearly events with no month, and one track for each month of the year. A start
that does not fit the month, such as the 31st in February, is dropped after
the search.

## Documentation

- [Project structure](./documents/STRUCTURE.md)
- [Scripts](./documents/SCRIPTS.md)
- [Style guide](./documents/STYLE_GUIDE.md)
- [Contributing](./documents/CONTRIBUTING.md)

## Requirements

- Node.js >= 24.14.0
- pnpm >= 12.21.0
- TypeScript >= 5.9.0
