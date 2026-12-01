import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatSelection, linkSelection } from '../src/inline-formatting.js'
import { inlineParts } from '../src/resume.js'

test('toolbar formatting can be combined and toggled around an existing selection', () => {
  const bold = formatSelection('React', 0, 5, 'bold')
  const both = formatSelection(bold.text, bold.start, bold.end, 'italics')
  assert.deepEqual(both, { text: '***React***', start: 0, end: 11 })
  assert.equal(formatSelection(both.text, 3, 8, 'bold').text, '*React*')
})

test('toolbar formatting preserves bullet prefixes and contact separators', () => {
  const bullets = '- First\n- Second'
  const contacts = 'Email | Website'
  assert.equal(formatSelection(bullets, 0, bullets.length, 'underline').text, '- <u>First</u>\n- <u>Second</u>')
  assert.equal(formatSelection(contacts, 0, contacts.length, 'bold', true).text, '**Email** | **Website**')
})

test('link toolbar wraps selected text and requires a valid destination', () => {
  const result = linkSelection('My portfolio is here', 3, 12, 'example.com/work')
  assert.equal(result.text, 'My [portfolio](example.com/work) is here')
  assert.equal(inlineParts(result.text).find(({ link }) => link).link, 'https://example.com/work')
  assert.equal(linkSelection('portfolio', 0, 0, 'example.com'), null)
  assert.equal(linkSelection('portfolio', 0, 9, 'javascript:alert(1)'), null)

  const bracketed = linkSelection('Work [2025]', 0, 11, 'https://example.com/work_(2025)')
  assert.equal(inlineParts(bracketed.text).map(({ text }) => text).join(''), 'Work [2025]')
})
