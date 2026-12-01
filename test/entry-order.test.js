import assert from 'node:assert/strict'
import { test } from 'node:test'
import { entryDate, entryDateRange, sortEntriesByDate } from '../src/entry-order.js'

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

test('date fields split legacy ranges, preserve custom dates, and format partial ranges', () => {
  const legacy = { date: 'May 2022 - Present' }
  assert.deepEqual(entryDateRange(legacy), { start: 'May 2022', end: 'Present' })
  assert.equal(entryDate(legacy), 'May 2022 \u2013 Present')
  assert.deepEqual(entryDateRange({ date: '' }), { start: '', end: '' })
  assert.equal(entryDate({ date: 'Expected summer 2027' }), 'Expected summer 2027')
  assert.equal(entryDateRange({ ...legacy, dateRange: null }), null)
  assert.equal(entryDate({ ...legacy, dateRange: null }), legacy.date)
  assert.equal(entryDate({ date: 'Present', dateRange: { start: '', end: 'Present' } }), 'Present')
})
