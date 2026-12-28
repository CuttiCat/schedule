# @cutticat/schedule structure

> File and directory organization of the CuttiCat schedule library.

## Contents

- [Overview](#overview)
- [Root directory](#root-directory)
- [Configuration](#configuration)

## Overview

`@cutticat/schedule` is a document of one-time and repeating events. Each event
has a duration. Priority is optional. Built as an ESM module via tsdown. Source in
`lib/`, tests in `tests/`, artifacts in `dist/`.

## Root directory

- `schedule/`
  - `lib/` — library source. Everything outside `internal/` is public
    - `index.ts` — package entry: `types/`, then `CompiledSchedule.ts` and
      `normalization.ts`. Package `exports` exposes this entry only
    - `CompiledSchedule.ts` — `CompiledSchedule`, `CompiledScheduleOptions`,
      `GetEventsOptions`. Validates a query and merges the three event indexes.
      Query semantics are documented on `getEvents`
    - `normalization.ts` — `normalizeSchedule`
    - `types/` — public types. `Event.ts` is the one place that describes when
      each kind of event starts
      - `index.ts` — barrel of the files below
      - `Event.ts` — `Event`, `EventBase`, `OneTimeEvent`, `PeriodicEvent`,
        `PeriodicEventBase`, `MinutelyEvent`, `HourlyEvent`, `DailyEvent`,
        `WeeklyEvent`, `MonthlyEvent`, `YearlyEvent`, `FixedPeriodEvent`,
        `VariablePeriodEvent`
      - `EventOccurrence.ts` — `EventOccurrence`, one hit from `getEvents`
      - `Repeat.ts` — `Repeat`, `FixedRepeat`, `VariableRepeat`
      - `Schedule.ts` — `Schedule`
    - `internal/` — not exported and without barrels; modules import each
      file directly. Every index answers a `QueryWindow` through `find`
      - `indexes/`
        - `RangeIndex.ts` — `RangeIndex`, `RangeIndexOptions`
        - `AnchoredIndex.ts` — `AnchoredIndex`, `AnchorScale`. Ranges that
          repeat from every anchor of a scale; both periodic indexes use it
        - `IntervalIndex.ts` — ranges on a line, sorted by start
        - `FixedPeriodEventsIndex.ts` — minutely, hourly, daily, and weekly
          events, anchored at every period start
        - `OneTimeEventsIndex.ts` — one-time events
        - `VariablePeriodEventsIndex.ts` — monthly and yearly events, anchored
          at month starts
      - `utils/`
        - `QueryWindow.ts` — `QueryWindow`. Half-open stretch built with
          `fromPoint`, `fromBounds`, or `fromRange`. Every index searches one
          through `find`
        - `datetime/` — wall time: what a local clock shows, written as
          milliseconds as if the clock were in UTC
          - `month.ts` — month number of a wall time and the wall time where a
            month starts
          - `time-zone.ts` — wall time of an instant, instants of a wall time,
            and total clock jumps in a range
          - `wall-clock.ts` — search window in wall times, longest duration,
            and occurrences of a wall-time start; shared by the periodic
            indexes
        - `assertions.ts` — finite, integer, non-negative, positive, and a
          half-open range, plus a month from 1 to 12
        - `binary-search.ts` — `countAtMost` over a sorted array
        - `math.ts` — `wrap`, which folds a number into a period
  - `tests/` — Node.js test runner on native type stripping, mirrors `lib/`
    - `CompiledSchedule.test.ts`
    - `normalization.test.ts`
    - `internal/` — one `*.test.ts` per module in `lib/internal/`, plus helpers
      - `indexes/` — one `*.test.ts` per index. `AnchoredIndex.test.ts` and
        `IntervalIndex.test.ts` compare against brute force
      - `utils/` — `binary-search.test.ts`, `math.test.ts`,
        `QueryWindow.test.ts`, and `datetime/` with `month.test.ts`,
        `time-zone.test.ts`, `wall-clock.test.ts`
      - `random.ts` — seeded random integers
      - `window-at.ts` — `windowAt`, a `QueryWindow` from an ISO string or
        epoch milliseconds
  - `documents/` — documentation
  - `dist/` — build artifacts (generated, not committed)
  - `package.json`
  - `tsconfig.json`
  - `tsconfig.build.json`
  - `tsdown.config.ts`
  - `biome.json`
  - `gitflic-ci.yaml`
  - `pnpm-workspace.yaml`
  - `.markdownlint.json`
  - `.editorconfig`
  - `.gitignore`
  - `.gitattributes`
  - `.husky/` — git hooks (`pre-commit`, `pre-push`), installed by `pnpm install`
  - `.vscode/`
    - `settings.json` — shared editor settings
    - `extensions.json` — recommended VS Code extensions
  - `LICENSE.txt`
  - `README.md`

## Configuration

- **package.json** `imports` — subpath import `#/*` → `./lib/*`; tests import the code under
  test through it
- **tsconfig.json** — TypeScript 7 for `lib/` and `tests/`; `.ts` import extensions and erasable
  syntax only, so Node.js runs the sources as is; `lib` matches the `engines.node` floor
- **tsconfig.build.json** — extends tsconfig, `lib/` only for production build, with
  `isolatedDeclarations`
- **tsdown.config.ts** — entry `lib/index.ts`, output `dist/`, ESM + `.d.ts`
- **biome.json** — lint, format and import order (Markdown formatter off); the rules it
  enforces are listed in [STYLE_GUIDE.md](STYLE_GUIDE.md#checked-by-tools)
- **pnpm-workspace.yaml** — pnpm dependency permissions; tsdown agent skills are denied;
  `@cutticat/*` skips the one-day `minimumReleaseAge` delay, since our own CI publishes it
- **.markdownlint.json** — Markdown line length **100** (MD013); see
  [STYLE_GUIDE.md](STYLE_GUIDE.md#markdown)
- **.vscode/settings.json** — shared VS Code settings
- **.vscode/extensions.json** — Biome, markdownlint and TypeScript 7 recommendations
- **gitflic-ci.yaml** — lint → test/build → publish on git tag
