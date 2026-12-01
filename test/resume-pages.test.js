import assert from 'node:assert/strict'
import { test } from 'node:test'
import { paginateBlocks } from '../src/resume-pages.js'

test('preview pagination keeps headings with content and responds to paper height', () => {
  const blocks = [{ height: 75 }, { height: 10, keepNext: true }, { height: 20 }]
  assert.deepEqual(paginateBlocks(blocks, 100, 10).map((page) => page.map(({ index }) => index)), [[0], [1, 2]])
  assert.equal(paginateBlocks(blocks, 110, 10).length, 1)
})

test('preview pagination splits an oversized block without losing its content', () => {
  const pages = paginateBlocks([{ height: 10, keepNext: true }, { height: 240 }], 100, 10)
  assert.equal(pages.length, 3)
  assert.deepEqual(pages.flat().filter(({ index }) => index === 1).map(({ offset, height }) => [offset, height]),
    [[0, 90], [90, 100], [190, 50]])
})
