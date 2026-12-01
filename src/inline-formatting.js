import { linkDestination } from './resume.js'

const markers = {
  bold: ['**', '**'],
  italics: ['*', '*'],
  underline: ['<u>', '</u>'],
}

const linePrefix = /^\s*(?:(?:[•●▪]|[-*][ \t]+)[ \t]*)?/

function formatLine(line, format) {
  const [open, close] = markers[format]
  const prefix = line.match(linePrefix)[0]
  const text = line.slice(prefix.length).trimEnd()
  if (!text) return line

  const suffix = line.slice(prefix.length + text.length)
  if (format === 'underline') {
    const wrapped = text.startsWith(open) && text.endsWith(close)
    return prefix + (wrapped ? text.slice(open.length, -close.length) : open + text + close) + suffix
  }

  const wrapped = text.match(/^(\*{1,3})([^*\s](?:.*?[^*\s])?)\1$/)
  const current = wrapped?.[1].length ?? 0
  const marker = '*'.repeat(current ^ open.length)
  return prefix + marker + (wrapped?.[2] ?? text) + marker + suffix
}

export function linkSelection(value, start, end, url, splitAtPipes = false) {
  const address = url.trim()
  const destination = linkDestination(address)
  if (!destination || !value.slice(start, end).trim()) return null

  const safeAddress = (/\s/.test(address) ? destination.link : address).replaceAll('|', '%7C')
  const target = /[()]/.test(safeAddress) ? `<${safeAddress}>` : safeAddress
  const lines = value.slice(start, end).split(splitAtPipes ? /(\r?\n|\|)/ : /(\r?\n)/)
  const formatted = lines.map((line, index) => {
    if (index % 2) return line
    const prefix = line.match(linePrefix)[0]
    const text = line.slice(prefix.length).trimEnd()
    if (!text) return line
    const label = text.replace(/(?<!\\)[\[\]]/g, '\\$&')
    return `${prefix}[${label}](${target})${line.slice(prefix.length + text.length)}`
  }).join('')
  if (formatted === value.slice(start, end)) return null
  return { text: value.slice(0, start) + formatted + value.slice(end), start, end: start + formatted.length }
}

export function formatSelection(value, start, end, format, splitAtPipes = false) {
  const [open, close] = markers[format]
  let selected = value.slice(start, end)
  if (!selected) {
    const cursor = start + open.length
    return { text: value.slice(0, start) + open + close + value.slice(end), start: cursor, end: cursor }
  }

  if (!/[\r\n]/.test(selected)) {
    const before = value.slice(0, start)
    const after = value.slice(end)
    const left = format === 'underline' ? open : before.match(/(?<!\*)\*{1,3}$/)?.[0]
    const right = format === 'underline' ? close : after.match(/^\*{1,3}(?!\*)/)?.[0]
    if (
      left && right && before.endsWith(left) && after.startsWith(right) &&
      (format === 'underline' || (left === right && !selected.startsWith('*') && !selected.endsWith('*')))
    ) {
      start -= left.length
      end += right.length
      selected = value.slice(start, end)
    }
  }

  const lines = selected.split(splitAtPipes ? /(\r?\n|\|)/ : /(\r?\n)/)
  const formatted = lines.map((part, index) => index % 2 ? part : formatLine(part, format)).join('')
  return { text: value.slice(0, start) + formatted + value.slice(end), start, end: start + formatted.length }
}
