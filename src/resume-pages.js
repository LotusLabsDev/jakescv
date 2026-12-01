export function paginateBlocks(blocks, pageHeight, lineHeight) {
  const pages = [[]]
  let used = 0

  function nextPage() {
    pages.push([])
    used = 0
  }

  for (const [index, block] of blocks.entries()) {
    const next = blocks[index + 1]
    const together = block.keepNext && next ? (next.height > pageHeight ? lineHeight : next.height) : 0
    const required = block.height > pageHeight ? lineHeight : Math.min(pageHeight, block.height + together)
    if (used && used + required > pageHeight) nextPage()

    if (block.height <= pageHeight) {
      pages.at(-1).push({ index })
      used += block.height
      continue
    }

    let offset = 0
    while (offset < block.height) {
      const room = pageHeight - used
      const remaining = block.height - offset
      const height = remaining <= room ? remaining : Math.floor(room / lineHeight) * lineHeight
      if (!height) {
        nextPage()
        continue
      }
      pages.at(-1).push({ index, offset, height })
      offset += height
      used += height
      if (offset < block.height) nextPage()
    }
  }
  return pages
}
