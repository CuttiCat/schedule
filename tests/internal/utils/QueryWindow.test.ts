import assert from "node:assert/strict"
import { test } from "node:test"
import { QueryWindow } from "#/internal/utils/QueryWindow.ts"

test("a point is met from the start up to the exclusive end", () => {
  const point = QueryWindow.fromPoint(10)

  assert.strictEqual(point.meets(10, 5), true)
  assert.strictEqual(QueryWindow.fromPoint(14).meets(10, 5), true)
  assert.strictEqual(QueryWindow.fromPoint(15).meets(10, 5), false)
  assert.strictEqual(QueryWindow.fromPoint(9).meets(10, 5), false)
})

test("a zero duration meets no point", () => {
  assert.strictEqual(QueryWindow.fromPoint(10).meets(10, 0), false)
})

test("a window meets a range that overlaps it", () => {
  assert.strictEqual(QueryWindow.fromBounds(0, 11).meets(10, 5), true)
  assert.strictEqual(QueryWindow.fromBounds(14, 20).meets(10, 5), true)
  assert.strictEqual(QueryWindow.fromBounds(0, 10).meets(10, 5), false)
  assert.strictEqual(QueryWindow.fromBounds(15, 20).meets(10, 5), false)
})

test("a zero duration meets only the strict interior of a window", () => {
  assert.strictEqual(QueryWindow.fromBounds(5, 15).meets(10, 0), true)
  assert.strictEqual(QueryWindow.fromBounds(10, 15).meets(10, 0), false)
  assert.strictEqual(QueryWindow.fromBounds(5, 10).meets(10, 0), false)
})

test("a point has no length and a range does", () => {
  const point = QueryWindow.fromPoint(10)
  const range = QueryWindow.fromRange(10, 5)

  assert.strictEqual(point.isPoint, true)
  assert.strictEqual(point.duration, 0)
  assert.strictEqual(range.isPoint, false)
  assert.strictEqual(range.duration, 5)
  assert.deepStrictEqual(range, QueryWindow.fromBounds(10, 15))
  assert.deepStrictEqual(QueryWindow.fromRange(10, undefined), point)
})

test("shift moves both ends", () => {
  assert.deepStrictEqual(QueryWindow.fromBounds(10, 15).shift(-4), QueryWindow.fromBounds(6, 11))
})
