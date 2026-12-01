import { bulletLines, contactParts, inlineParts, pdfDataKey, plainText, skillLine, visibleSections } from './resume.js'
import { getResumeLayout, paperSizes, spacingPresets } from './resume-layout.js'
import { entryDate } from './entry-order.js'

const margins = [48, 42, 48, 42]

function pdfInline(parts) {
  return parts.map(({ text, link, bold, italics, underline }) => link || bold || italics || underline
    ? { text, link, bold, italics, decoration: underline ? 'underline' : undefined }
    : text)
}

function entryColumns(left, right, italics = false) {
  const inline = Array.isArray(left) ? left : inlineParts(left)
  return right
    ? { columns: [
      { text: pdfInline(inline), italics, width: '*' },
      { text: pdfInline(inlineParts(right)), italics, width: '32%', alignment: 'right' },
    ], columnGap: 10 }
    : { text: pdfInline(inline), italics }
}

function entryNodes(entry, project, spacing) {
  const title = inlineParts(entry.title).map((part) => ({ ...part, bold: true }))
  if (project && entry.detail) {
    title.push({ text: entry.title ? ' | ' : '' }, ...inlineParts(entry.detail).map((part) => ({ ...part, italics: true })))
  }
  const hasDetail = Boolean((!project && entry.detail.trim()) || entry.location.trim())
  const rows = [entryColumns(title, entryDate(entry))]
  if (hasDetail) {
    rows.push(entryColumns(project ? '' : entry.detail, entry.location, true))
  }
  const bullets = bulletLines(entry.bullets).map((bullet) => ({ text: pdfInline(inlineParts(bullet)) }))
  return [
    { stack: rows, unbreakable: true, margin: [0, spacing.entry, 0, 0] },
    ...(bullets.length ? [{ ul: bullets, margin: [9, spacing.bullets, 0, 0] }] : []),
  ]
}

function sectionNodes(section, ruled, spacing, lineWidth) {
  const anchor = `section-${section.sourceIndex}`
  const heading = {
    stack: [
      { text: pdfInline(inlineParts(section.name.trim() || 'Untitled section')
        .map((part) => ({ ...part, text: part.text.toUpperCase() }))), fontSize: 10.5, bold: !ruled, id: anchor },
    ],
    headlineLevel: 1,
    unbreakable: true,
    margin: [0, spacing.section, 0, 0],
  }
  if (ruled) {
    heading.stack.push({
      canvas: [{ type: 'line', x1: 0, y1: 0, x2: lineWidth, y2: 0, lineWidth: 0.55 }],
      margin: [0, 1, 0, 0],
    })
  }
  const content = typeof section.text === 'string'
    ? section.text.trim().split(/\r?\n/).map((line, index) => {
      const [label, text] = section.name === 'Technical Skills' ? skillLine(line) : ['', line]
      return {
        text: [{ text: label, bold: true }, ...pdfInline(inlineParts(text || ' '))],
        margin: [0, index === 0 ? spacing.entry : 0, 0, 0],
      }
    })
    : section.entries.flatMap((entry) => entryNodes(entry, section.name === 'Projects', spacing))
  return [heading, ...content]
}

export function pdfDefinition(resume) {
  const contact = pdfInline(contactParts(resume.contact))
  const name = plainText(resume.name).trim()
  const sections = visibleSections(resume)
  const { headerAlignment, sectionHeadings, spacing, paperSize } = getResumeLayout(resume)
  const lineWidth = paperSizes[paperSize].width - margins[0] - margins[2]
  return {
    pageSize: paperSize,
    pageMargins: margins,
    defaultStyle: { font: 'Tinos', fontSize: 10.5, lineHeight: 1.12, color: '#171717' },
    info: { title: name ? `${name} - Resume` : 'Resume', author: name, [pdfDataKey]: JSON.stringify(resume) },
    content: [
      ...(name ? [{ text: pdfInline(inlineParts(resume.name.trim())), fontSize: 27, lineHeight: 1, bold: true, alignment: headerAlignment }] : []),
      ...(contact.length ? [{ text: contact, fontSize: 9, alignment: headerAlignment, margin: [0, 3, 0, 0] }] : []),
      ...sections.flatMap((section) => sectionNodes(
        section, sectionHeadings === 'ruled', spacingPresets[spacing], lineWidth,
      )),
    ],
    pageBreakBefore: (node, page) => node.headlineLevel === 1 && page.getFollowingNodesOnPage().length === 0,
  }
}
