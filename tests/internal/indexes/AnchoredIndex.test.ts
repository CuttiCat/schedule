import assert from "node:assert/strict"
import { test } from "node:test"
import type { DeepReadonly } from "@cutticat/types"
import {
  AnchoredIndex,
  type AnchoredIndexHit,
  type AnchorScale,
} from "#/internal/indexes/AnchoredIndex.ts"
import { QueryWindow } from "#/internal/utils/QueryWindow.ts"
import { seededIntegers } from "../random.ts"

// Types

type Span = { key: string; offset: number; duration: number }

type Row = { key: string; start: number }

// Tests

test("a short interval covers its half-open range", () => {
  const index = cyclic([{ key: "ten", offset: 10, duration: 5 }])

  assert.deepStrictEqual(hits(index.find(point(10))), [{ key: "ten", start: 10 }])
  assert.deepStrictEqual(hits(index.find(point(14))), [{ key: "ten", start: 10 }])
  assert.deepStrictEqual(hits(index.find(point(15))), [])
  assert.deepStrictEqual(hits(index.find(point(9))), [])
})

test("a query in another period finds the start in that period", () => {
  const index = cyclic([{ key: "ten", offset: 10, duration: 5 }])

  assert.deepStrictEqual(hits(index.find(point(110))), [{ key: "ten", start: 110 }])
  assert.deepStrictEqual(hits(index.find(point(-90))), [{ key: "ten", start: -90 }])
  assert.deepStrictEqual(hits(index.find(point(100))), [])
})

test("a window that spans periods finds a start in each", () => {
  const index = cyclic([{ key: "ten", offset: 10, duration: 5 }])

  assert.deepStrictEqual(hits(index.find(QueryWindow.fromBounds(12, 211))), [
    { key: "ten", start: 10 },
    { key: "ten", start: 110 },
    { key: "ten", start: 210 },
  ])
  assert.deepStrictEqual(hits(index.find(QueryWindow.fromBounds(15, 110))), [])
})

test("an offset outside the period lands on the same phase", () => {
  const index = cyclic([
    { key: "wrapped", offset: -20, duration: 5 },
    { key: "ahead", offset: 250, duration: 5 },
    { key: "exact", offset: 100, duration: 5 },
  ])

  assert.deepStrictEqual(hits(index.find(point(80))), [{ key: "wrapped", start: 80 }])
  assert.deepStrictEqual(hits(index.find(point(84))), [{ key: "wrapped", start: 80 }])
  assert.deepStrictEqual(hits(index.find(point(85))), [])
  assert.deepStrictEqual(hits(index.find(point(50))), [{ key: "ahead", start: 50 }])
  assert.deepStrictEqual(hits(index.find(point(0))), [{ key: "exact", start: 0 }])
  assert.deepStrictEqual(hits(index.find(point(4))), [{ key: "exact", start: 0 }])
  assert.deepStrictEqual(hits(index.find(point(5))), [])
})

test("an interval that reaches the next anchor ends there", () => {
  const index = cyclic([{ key: "late", offset: 80, duration: 20 }])

  assert.deepStrictEqual(hits(index.find(point(80))), [{ key: "late", start: 80 }])
  assert.deepStrictEqual(hits(index.find(point(99))), [{ key: "late", start: 80 }])
  assert.deepStrictEqual(hits(index.find(point(0))), [])
  assert.deepStrictEqual(hits(index.find(point(79))), [])
})

test("an interval that crosses the next anchor is found on both sides", () => {
  const index = cyclic([{ key: "late", offset: 80, duration: 30 }])

  assert.deepStrictEqual(hits(index.find(point(80))), [{ key: "late", start: 80 }])
  assert.deepStrictEqual(hits(index.find(point(90))), [{ key: "late", start: 80 }])
  assert.deepStrictEqual(hits(index.find(point(99))), [{ key: "late", start: 80 }])
  assert.deepStrictEqual(hits(index.find(point(0))), [{ key: "late", start: -20 }])
  assert.deepStrictEqual(hits(index.find(point(9))), [{ key: "late", start: -20 }])
  assert.deepStrictEqual(hits(index.find(point(10))), [])
  assert.deepStrictEqual(hits(index.find(point(79))), [])
})

test("a duration of one period covers every phase from its own start", () => {
  const index = cyclic([{ key: "day", offset: 10, duration: 100 }])

  assert.deepStrictEqual(hits(index.find(point(10))), [{ key: "day", start: 10 }])
  assert.deepStrictEqual(hits(index.find(point(99))), [{ key: "day", start: 10 }])
  assert.deepStrictEqual(hits(index.find(point(0))), [{ key: "day", start: -90 }])
  assert.deepStrictEqual(hits(index.find(point(9))), [{ key: "day", start: -90 }])
})

test("a duration of one period that starts at 0 does not use the previous period", () => {
  const index = cyclic([{ key: "day", offset: 0, duration: 100 }])

  assert.deepStrictEqual(hits(index.find(point(0))), [{ key: "day", start: 0 }])
  assert.deepStrictEqual(hits(index.find(point(99))), [{ key: "day", start: 0 }])
})

test("two full periods name both starts that cover the phase", () => {
  const index = cyclic([{ key: "long", offset: 10, duration: 200 }])

  assert.deepStrictEqual(hits(index.find(point(10))), [
    { key: "long", start: -90 },
    { key: "long", start: 10 },
  ])
  assert.deepStrictEqual(hits(index.find(point(99))), [
    { key: "long", start: -90 },
    { key: "long", start: 10 },
  ])
  assert.deepStrictEqual(hits(index.find(point(0))), [
    { key: "long", start: -190 },
    { key: "long", start: -90 },
  ])
  assert.deepStrictEqual(hits(index.find(point(9))), [
    { key: "long", start: -190 },
    { key: "long", start: -90 },
  ])
})

test("a negative offset uses the same wrapped start", () => {
  const index = cyclic([{ key: "long", offset: -90, duration: 200 }])

  assert.deepStrictEqual(hits(index.find(point(10))), [
    { key: "long", start: -90 },
    { key: "long", start: 10 },
  ])
})

test("three full periods step back from the latest covering start", () => {
  const index = cyclic([{ key: "long", offset: 25, duration: 300 }])

  assert.deepStrictEqual(hits(index.find(point(25))), [
    { key: "long", start: -175 },
    { key: "long", start: -75 },
    { key: "long", start: 25 },
  ])
  assert.deepStrictEqual(hits(index.find(point(24))), [
    { key: "long", start: -275 },
    { key: "long", start: -175 },
    { key: "long", start: -75 },
  ])
})

test("a remainder adds the start one period before the earliest full copy", () => {
  const index = cyclic([{ key: "long", offset: 10, duration: 150 }])

  assert.deepStrictEqual(hits(index.find(point(10))), [
    { key: "long", start: -90 },
    { key: "long", start: 10 },
  ])
  assert.deepStrictEqual(hits(index.find(point(30))), [
    { key: "long", start: -90 },
    { key: "long", start: 10 },
  ])
  assert.deepStrictEqual(hits(index.find(point(59))), [
    { key: "long", start: -90 },
    { key: "long", start: 10 },
  ])
  assert.deepStrictEqual(hits(index.find(point(60))), [{ key: "long", start: 10 }])
  assert.deepStrictEqual(hits(index.find(point(80))), [{ key: "long", start: 10 }])
  assert.deepStrictEqual(hits(index.find(point(5))), [{ key: "long", start: -90 }])
  assert.deepStrictEqual(hits(index.find(point(9))), [{ key: "long", start: -90 }])
})

test("two full periods and a remainder add one earlier start inside the arc", () => {
  const index = cyclic([{ key: "long", offset: 10, duration: 250 }])

  assert.deepStrictEqual(hits(index.find(point(30))), [
    { key: "long", start: -190 },
    { key: "long", start: -90 },
    { key: "long", start: 10 },
  ])
  assert.deepStrictEqual(hits(index.find(point(80))), [
    { key: "long", start: -90 },
    { key: "long", start: 10 },
  ])
  assert.deepStrictEqual(hits(index.find(point(5))), [
    { key: "long", start: -190 },
    { key: "long", start: -90 },
  ])
})

test("a remainder that crosses the next anchor keeps the item offset", () => {
  const index = cyclic([{ key: "long", offset: 80, duration: 130 }])

  assert.deepStrictEqual(hits(index.find(point(80))), [
    { key: "long", start: -20 },
    { key: "long", start: 80 },
  ])
  assert.deepStrictEqual(hits(index.find(point(90))), [
    { key: "long", start: -20 },
    { key: "long", start: 80 },
  ])
  assert.deepStrictEqual(hits(index.find(point(0))), [
    { key: "long", start: -120 },
    { key: "long", start: -20 },
  ])
  assert.deepStrictEqual(hits(index.find(point(5))), [
    { key: "long", start: -120 },
    { key: "long", start: -20 },
  ])
  assert.deepStrictEqual(hits(index.find(point(9))), [
    { key: "long", start: -120 },
    { key: "long", start: -20 },
  ])
  assert.deepStrictEqual(hits(index.find(point(10))), [{ key: "long", start: -20 }])
  assert.deepStrictEqual(hits(index.find(point(79))), [{ key: "long", start: -20 }])
})

test("a zero duration matches no phase", () => {
  const index = cyclic([
    { key: "mark", offset: 50, duration: 0 },
    { key: "origin", offset: 0, duration: 0 },
  ])

  assert.deepStrictEqual(hits(index.find(point(50))), [])
  assert.deepStrictEqual(hits(index.find(point(0))), [])
  assert.deepStrictEqual(hits(index.find(point(49))), [])
})

test("an empty index has no hits", () => {
  assert.deepStrictEqual(hits(cyclic([]).find(point(0))), [])
})

test("equal starts keep their place in the input", () => {
  const index = cyclic([
    { key: "first", offset: 10, duration: 5 },
    { key: "second", offset: 10, duration: 5 },
  ])

  assert.deepStrictEqual(hits(index.find(point(12)), false), [
    { key: "first", start: 10 },
    { key: "second", start: 10 },
  ])
})

test("long items come first in input order and short ones follow by offset", () => {
  const index = cyclic([
    { key: "second-arc", offset: 12, duration: 5 },
    { key: "long", offset: 10, duration: 200 },
    { key: "first-arc", offset: 10, duration: 5 },
  ])

  assert.deepStrictEqual(hits(index.find(point(12)), false), [
    { key: "long", start: -90 },
    { key: "long", start: 10 },
    { key: "first-arc", start: 10 },
    { key: "second-arc", start: 12 },
  ])
})

test("construction rejects a bad spacing, duration, or offset", () => {
  assert.throws(() => cyclic([], 0), /spacing/)
  assert.throws(() => cyclic([], -10), /spacing/)
  assert.throws(() => cyclic([], Number.NaN), /spacing/)
  assert.throws(() => cyclic([{ key: "bad", offset: 0, duration: -1 }]), /duration/)
  assert.throws(() => cyclic([{ key: "bad", offset: Number.NaN, duration: 1 }]), /start/)
  assert.throws(
    () => cyclic([{ key: "bad", offset: 0, duration: Number.POSITIVE_INFINITY }]),
    /duration/
  )
})

test("find agrees with listing every start", () => {
  const random = seededIntegers(2)
  const period = 100

  for (let round = 0; round < 500; round += 1) {
    const spans = Array.from({ length: random(0, 6) }, (_, index) => ({
      key: `${index}`,
      offset: random(-250, 250),
      duration: random(0, 2) === 0 ? random(0, 350) : random(0, 60),
    }))
    const start = random(-300, 300)
    const window = QueryWindow.fromRange(start, random(0, 1) * random(0, 250))
    const expected = spans.flatMap(span => {
      const rows: { key: string; start: number }[] = []
      for (let lap = -12; lap <= 12; lap += 1) {
        const at = span.offset + lap * period
        if (window.meets(at, span.duration)) rows.push({ key: span.key, start: at })
      }
      return rows
    })

    assert.deepStrictEqual(
      hits(cyclic(spans, period).find(window)),
      sorted(expected),
      JSON.stringify({ spans, window })
    )
  }
})

test("a hit names the anchor it counts from", () => {
  const index = cyclic([{ key: "ten", offset: 10, duration: 5 }])

  assert.deepStrictEqual(
    index.find(point(212)).map(hit => ({ index: hit.index, start: hit.start })),
    [{ index: 2, start: 210 }]
  )
})

test("find agrees with listing every start on an uneven scale", () => {
  const random = seededIntegers(3)
  const anchors = Array.from({ length: 41 }, (_, index) => uneven.anchorAt(index - 20))

  for (let round = 0; round < 500; round += 1) {
    const spans = Array.from({ length: random(0, 6) }, (_, index) => ({
      key: `${index}`,
      offset: random(-150, 150),
      duration: random(0, 2) === 0 ? random(0, 300) : random(0, 40),
    }))
    const start = random(-300, 300)
    const window = QueryWindow.fromRange(start, random(0, 1) * random(0, 250))
    const expected = spans.flatMap(span =>
      anchors
        .map(anchor => anchor + span.offset)
        .filter(at => window.meets(at, span.duration))
        .map(at => ({ key: span.key, start: at }))
    )
    const index = new AnchoredIndex({
      items: spans,
      startOf: span => span.offset,
      durationOf: span => span.duration,
      scale: uneven,
      spacing: 70,
    })

    assert.deepStrictEqual(
      hits(index.find(window)),
      sorted(expected),
      JSON.stringify({ spans, window })
    )
  }
})

// Helpers

/** Anchors at 0, 130, 200, 330, 400, …: steps of 130 and 70 in turn. */
const uneven: AnchorScale = {
  indexAt: position => {
    const index = Math.floor(position / 100)
    return index % 2 !== 0 && position < index * 100 + 30 ? index - 1 : index
  },
  anchorAt: index => index * 100 + (index % 2 !== 0 ? 30 : 0),
}

function cyclic(spans: DeepReadonly<Span[]>, period: number = 100): AnchoredIndex<Span> {
  return new AnchoredIndex({
    items: spans,
    startOf: span => span.offset,
    durationOf: span => span.duration,
    scale: {
      indexAt: position => Math.floor(position / period),
      anchorAt: index => index * period,
    },
    spacing: period,
  })
}

function point(at: number): QueryWindow {
  return QueryWindow.fromPoint(at)
}

function hits(found: AnchoredIndexHit<Span>[], sort: boolean = true): Row[] {
  const rows = found.map(hit => ({ key: hit.item.key, start: hit.start }))
  return sort ? sorted(rows) : rows
}

function sorted(rows: Row[]): Row[] {
  return rows.sort((left, right) => left.start - right.start || left.key.localeCompare(right.key))
}
