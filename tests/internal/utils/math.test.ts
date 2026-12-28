import assert from "node:assert/strict"
import { test } from "node:test"
import { wrap } from "#/internal/utils/math.ts"

test("wrap folds a number into [0, period)", () => {
  assert.strictEqual(wrap(250, 100), 50)
  assert.strictEqual(wrap(-20, 100), 80)
  assert.strictEqual(wrap(-200, 100), 0)
  assert.strictEqual(wrap(-0, 100), 0)
  assert.strictEqual(wrap(100, 100), 0)
  assert.strictEqual(wrap(2.5, 100), 2.5)
})

test("wrap keeps a tiny negative number below the period", () => {
  const wrapped = wrap(-1e-13, 60_000)
  assert.ok(wrapped >= 0 && wrapped < 60_000, `got ${wrapped}`)
})
