import assert from "node:assert/strict"
import { test } from "node:test"
import type { DeepReadonly } from "@cutticat/types"
import { IntervalIndex } from "#/internal/indexes/IntervalIndex.ts"
import { QueryWindow } from "#/internal/utils/QueryWindow.ts"
import { seededIntegers } from "../random.ts"

// Types

type Span = { key: string; start: number; duration: number }

// Tests

test("a point is covered by the half-open range", () => {
  const index = intervals([{ key: "ten", start: 10, duration: 5 }])

  assert.deepStrictEqual(keys(index.find(QueryWindow.fromPoint(10))), ["ten"])
  assert.deepStrictEqual(keys(index.find(QueryWindow.fromPoint(14))), ["ten"])
  assert.deepStrictEqual(keys(index.find(QueryWindow.fromPoint(15))), [])
  assert.deepStrictEqual(keys(index.find(QueryWindow.fromPoint(9))), [])
})

test("a zero duration covers no point", () => {
  const index = intervals([{ key: "mark", start: 10, duration: 0 }])

  assert.deepStrictEqual(keys(index.find(QueryWindow.fromPoint(10))), [])
})

test("a window keeps the ranges that overlap it", () => {
  const index = intervals([
    { key: "early", start: 0, duration: 10 },
    { key: "middle", start: 12, duration: 3 },
    { key: "late", start: 20, duration: 5 },
  ])

  assert.deepStrictEqual(keys(index.find(QueryWindow.fromBounds(9, 13))), ["early", "middle"])
  assert.deepStrictEqual(keys(index.find(QueryWindow.fromBounds(10, 12))), [])
  assert.deepStrictEqual(keys(index.find(QueryWindow.fromBounds(15, 21))), ["late"])
})

test("a window meets a zero duration only strictly inside", () => {
  const index = intervals([{ key: "mark", start: 10, duration: 0 }])

  assert.deepStrictEqual(keys(index.find(QueryWindow.fromBounds(5, 15))), ["mark"])
  assert.deepStrictEqual(keys(index.find(QueryWindow.fromBounds(10, 15))), [])
  assert.deepStrictEqual(keys(index.find(QueryWindow.fromBounds(5, 10))), [])
})

test("a long interval is found far from its start", () => {
  const index = intervals([
    { key: "short", start: 90, duration: 1 },
    { key: "long", start: -100, duration: 200 },
  ])

  assert.deepStrictEqual(keys(index.find(QueryWindow.fromPoint(95))), ["long"])
  assert.deepStrictEqual(keys(index.find(QueryWindow.fromBounds(85, 95))), ["long", "short"])
})

test("results follow start order and equal starts keep input order", () => {
  const index = intervals([
    { key: "second", start: 5, duration: 10 },
    { key: "first", start: 0, duration: 10 },
    { key: "third", start: 5, duration: 10 },
  ])

  assert.deepStrictEqual(keys(index.find(QueryWindow.fromPoint(7))), ["first", "second", "third"])
})

test("an empty index has no hits", () => {
  assert.deepStrictEqual(keys(intervals([]).find(QueryWindow.fromPoint(0))), [])
  assert.deepStrictEqual(keys(intervals([]).find(QueryWindow.fromBounds(0, 10))), [])
})

test("construction rejects a bad start or duration", () => {
  assert.throws(() => intervals([{ key: "bad", start: Number.NaN, duration: 1 }]), /start/)
  assert.throws(() => intervals([{ key: "bad", start: 0, duration: -1 }]), /duration/)
  assert.throws(
    () => intervals([{ key: "bad", start: 0, duration: Number.POSITIVE_INFINITY }]),
    /duration/
  )
})

test("find agrees with a linear scan", () => {
  const random = seededIntegers(1)

  for (let round = 0; round < 500; round += 1) {
    const spans = Array.from({ length: random(0, 8) }, (_, index) => ({
      key: `${index}`,
      start: random(-50, 50),
      duration: random(0, 3) === 0 ? random(0, 100) : random(0, 10),
    }))
    const start = random(-60, 60)
    const window = QueryWindow.fromRange(start, random(0, 1) * random(0, 30))
    const expected = spans.filter(span => window.meets(span.start, span.duration))

    assert.deepStrictEqual(
      keys(intervals(spans).find(window)).sort(),
      keys(expected).sort(),
      JSON.stringify({ spans, window })
    )
  }
})

// Helpers

function intervals(spans: DeepReadonly<Span[]>): IntervalIndex<Span> {
  return new IntervalIndex({
    items: spans,
    startOf: span => span.start,
    durationOf: span => span.duration,
  })
}

function keys(items: DeepReadonly<Span>[]): string[] {
  return items.map(item => item.key)
}
