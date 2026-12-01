import { plainText } from './resume.js'

const months = 'january february march april may june july august september october november december'.split(' ')
const unknown = -1

function calendarRank(year, month, day = 0) {
  if (month < 1 || month > 12 || day > 31) return unknown
  return Number(year) * 10000 + Number(month) * 100 + Number(day)
}

function dateRank(date) {
  const text = date.trim().toLowerCase()
  if (/^(present|current|ongoing|now)$/.test(text)) return Number.MAX_SAFE_INTEGER
  if (/^\d{4}$/.test(text)) return Number(text) * 10000

  const iso = text.match(/^(\d{4})[-/](\d{1,2})(?:[-/](\d{1,2}))?$/)
  if (iso) return calendarRank(iso[1], iso[2], iso[3])

  const numeric = text.match(/^(\d{1,2})[/.-](\d{4})$/)
  if (numeric) return calendarRank(numeric[2], numeric[1])

  const named = text.match(/^([a-z]+)\.?\s+(\d{4})$/)
  if (!named) return unknown
  const name = named[1] === 'sept' ? 'sep' : named[1]
  const month = months.findIndex((monthName) => monthName === name || monthName.slice(0, 3) === name)
  return calendarRank(named[2], month + 1)
}

export function parseDateRange(date) {
  if (!date.trim() || dateRank(date) !== unknown) return { start: date.trim(), end: '' }

  for (const separator of date.matchAll(/[-\u2013\u2014]|\s+to\s+/gi)) {
    const start = date.slice(0, separator.index).trim()
    const end = date.slice(separator.index + separator[0].length).trim()
    if (dateRank(start) !== unknown && dateRank(end) !== unknown) return { start, end }
  }

  return null
}

export function entryDateRange(entry) {
  const range = entry.dateRange
  if (range === null) return null
  if (typeof range?.start === 'string' && typeof range?.end === 'string') return range
  return parseDateRange(entry.date)
}

export function formatDateRange({ start, end }) {
  return [start.trim(), end.trim()].filter(Boolean).join(' \u2013 ')
}

export function entryDate(entry) {
  const range = entryDateRange(entry)
  return range ? formatDateRange(range) : entry.date
}

function dateRanks(entry) {
  const range = entryDateRange(entry) ?? parseDateRange(plainText(entry.date))
  if (!range) return { start: unknown, end: unknown }
  const start = dateRank(range.start)
  const end = dateRank(range.end)
  return { start, end: end === unknown ? start : end }
}

export function sortEntriesByDate(entries) {
  return entries
    .map((entry) => ({ entry, ...dateRanks(entry) }))
    .sort((a, b) => b.end - a.end || b.start - a.start)
    .map(({ entry }) => entry)
}
