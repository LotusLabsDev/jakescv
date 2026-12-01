import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sortEntriesByDate } from '../src/entry-order.js'

test('sorts resume entries by end date, then start date, leaving undated entries at the end', () => {
  const dates = [
    '', 'August 2021 - Present', '2023', 'Spring semester', '2021-2024',
    '2024-02-2025-12', 'Sept. 2024 to Current', '01/2025', 'May 2022 - Aug 2022', '2023',
  ]
  const entries = dates.map((date, index) => ({ date, index }))
  const sorted = sortEntriesByDate(entries)

  assert.deepEqual(sorted.map(({ index }) => index), [6, 1, 5, 7, 4, 2, 9, 8, 0, 3])
  assert.deepEqual(entries.map(({ date }) => date), dates)
})
