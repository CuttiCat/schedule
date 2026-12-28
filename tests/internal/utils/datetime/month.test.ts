import assert from "node:assert/strict"
import { test } from "node:test"
import { monthAt, monthStart } from "#/internal/utils/datetime/month.ts"

test("monthAt counts months from January 1970", () => {
  assert.strictEqual(monthAt(Date.parse("1970-01-01T00:00:00.000Z")), 0)
  assert.strictEqual(monthAt(Date.parse("1971-01-31T23:59:59.999Z")), 12)
  assert.strictEqual(monthAt(Date.parse("1969-12-31T23:59:59.999Z")), -1)
  assert.strictEqual(monthAt(Date.parse("2026-03-15T12:00:00.000Z")), 56 * 12 + 2)
})

test("monthAt keeps a fractional wall time in its month", () => {
  assert.strictEqual(monthAt(Date.parse("2026-03-01T00:00:00.000Z") - 0.5), 56 * 12 + 1)
  assert.strictEqual(monthAt(Date.parse("2026-03-01T00:00:00.000Z") + 0.5), 56 * 12 + 2)
})

test("monthStart is midnight on the 1st", () => {
  assert.strictEqual(monthStart(0), Date.parse("1970-01-01T00:00:00.000Z"))
  assert.strictEqual(monthStart(-1), Date.parse("1969-12-01T00:00:00.000Z"))
  assert.strictEqual(monthStart(56 * 12 + 1), Date.parse("2026-02-01T00:00:00.000Z"))
  assert.strictEqual(monthStart(54 * 12 + 2), Date.parse("2024-03-01T00:00:00.000Z"))
})

test("monthStart and monthAt agree", () => {
  for (const month of [-25, -1, 0, 1, 11, 12, 674, 1000])
    assert.strictEqual(monthAt(monthStart(month)), month)
})
