import assert from "node:assert/strict"
import { test } from "node:test"
import { countAtMost } from "#/internal/utils/binary-search.ts"
import { seededIntegers } from "../random.ts"

test("countAtMost counts the numbers at most the value", () => {
  assert.strictEqual(countAtMost([], 5), 0)
  assert.strictEqual(countAtMost([1, 3, 3, 7], 0), 0)
  assert.strictEqual(countAtMost([1, 3, 3, 7], 3), 3)
  assert.strictEqual(countAtMost([1, 3, 3, 7], 4), 3)
  assert.strictEqual(countAtMost([1, 3, 3, 7], 7), 4)
  assert.strictEqual(countAtMost([1, 3, 3, 7], 2.5), 1)
})

test("countAtMost agrees with a linear count", () => {
  const random = seededIntegers(4)

  for (let round = 0; round < 500; round += 1) {
    const sorted = Array.from({ length: random(0, 12) }, () => random(-20, 20)).sort(
      (left, right) => left - right
    )
    const value = random(-25, 25)

    assert.strictEqual(
      countAtMost(sorted, value),
      sorted.filter(number => number <= value).length,
      JSON.stringify({ sorted, value })
    )
  }
})
