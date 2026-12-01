import { bulletLines, contactParts, inlineParts, pdfDataKey, skillLine, visibleSections } from './resume.js'
import { getResumeLayout, spacingPresets } from './resume-layout.js'

const margins = [48, 42, 48, 42]
const lineWidth = 612 - margins[0] - margins[2]

function pdfInline(parts) {
  return parts.map(({ text, link, bold, italics, underline }) => link || bold || italics || underline
    ? { text, link, bold, italics, decoration: underline ? 'underline' : undefined }
    : text)
}

function entryColumns(left, right, italics = false) {
  return right
    ? { columns: [
      { text: left, italics, width: '*' },
      { text: right, italics, width: '32%', alignment: 'right' },
    ], columnGap: 10 }
    : { text: left, italics }
}

function entryNodes(entry, project, spacing) {
  const title = [{ text: entry.title, bold: true }]
  if (project && entry.detail) {
    title.push({ text: entry.title ? ' | ' : '' }, { text: entry.detail, italics: true })
  }
  const rows = [entryColumns(title, entry.date)]
  if ((!project && entry.detail) || entry.location) {
    rows.push(entryColumns(project ? '' : entry.detail, entry.location, true))
  }
  const bullets = bulletLines(entry.bullets).map((bullet) => ({ text: pdfInline(inlineParts(bullet)) }))
  return [
    { stack: rows, unbreakable: true, margin: [0, spacing.entry, 0, 0] },
    ...(bullets.length ? [{ ul: bullets, margin: [9, spacing.bullets, 0, 0] }] : []),
  ]
}

function sectionNodes(section, ruled, spacing) {
  const heading = {
    stack: [
      { text: section.name.toUpperCase(), fontSize: 10.5, bold: !ruled },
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
  const name = resume.name.trim()
  const sections = visibleSections(resume)
  const { headerAlignment, sectionHeadings, spacing } = getResumeLayout(resume)
  return {
    pageSize: 'LETTER',
    pageMargins: margins,
    defaultStyle: { font: 'Tinos', fontSize: 10.5, lineHeight: 1.12, color: '#171717' },
    info: { title: name ? `${name} - Resume` : 'Resume', author: name, [pdfDataKey]: JSON.stringify(resume) },
    content: [
      ...(name ? [{ text: name, fontSize: 27, lineHeight: 1, bold: true, alignment: headerAlignment }] : []),
      ...(contact.length ? [{ text: contact, fontSize: 9, alignment: headerAlignment, margin: [0, 3, 0, 0] }] : []),
      ...sections.flatMap((section) => sectionNodes(section, sectionHeadings === 'ruled', spacingPresets[spacing])),
    ],
    pageBreakBefore: (node, page) => node.headlineLevel === 1 && page.getFollowingNodesOnPage().length === 0,
  }
}
