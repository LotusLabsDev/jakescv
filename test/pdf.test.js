import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import pdfMake from 'pdfmake'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { pdfDefinition } from '../src/pdf-layout.js'
import { extractLines, resumeFromLines } from '../src/pdf-text.js'
import { contactParts, inlineParts, parseResume, pdfDataKey, redundantLinkPrefixes, sampleResume } from '../src/resume.js'

const fontPath = (name) => fileURLToPath(new URL(`../src/fonts/Tinos-${name}.ttf`, import.meta.url))
const fonts = {
  normal: fontPath('Regular'),
  bold: fontPath('Bold'),
  italics: fontPath('Italic'),
  bolditalics: fontPath('BoldItalic'),
}
pdfMake.setUrlAccessPolicy(() => false)
pdfMake.setLocalAccessPolicy((path) => Object.values(fonts).includes(path))
pdfMake.addFonts({ Tinos: fonts })

async function checkPdf(definition, check) {
  const buffer = await pdfMake.createPdf(definition).getBuffer()
  const task = getDocument({ data: new Uint8Array(buffer) })
  try {
    await check(await task.promise)
  } finally {
    await task.destroy()
  }
}

test('PDF export includes selectable resume text, links and the editable draft', async () => {
  const draft = { ...sampleResume, name: 'Łukasz Müller' }
  await checkPdf(pdfDefinition(draft), async (pdf) => {
    assert.equal(pdf.numPages, 1)
    const { info } = await pdf.getMetadata()
    assert.deepEqual(parseResume(info.Custom[pdfDataKey]), draft)
    const page = await pdf.getPage(1)
    const lines = extractLines((await page.getTextContent()).items)
    assert.equal(lines[0], draft.name)
    assert.ok(lines.some((line) => line.includes('Jun 2023 \u2013 Present')))
    assert.ok(lines.includes('TECHNICAL SKILLS'))
    assert.ok(lines.some((line) => line.includes('Developed a Python tool')))
    const annotations = await page.getAnnotations()
    assert.ok(annotations.some(({ url }) => url === 'https://github.com/alexmorgan'))
  })
})

test('PDF export applies and preserves the chosen resume layout', async () => {
  const layout = { headerAlignment: 'right', sectionHeadings: 'plain', spacing: 'compact' }
  const draft = { ...sampleResume, layout }
  const definition = pdfDefinition(draft)
  const heading = definition.content.find((node) => node.headlineLevel === 1)
  const standardHeading = pdfDefinition(sampleResume).content.find((node) => node.headlineLevel === 1)
  assert.equal(heading.stack.length, 1)
  assert.equal(heading.stack[0].bold, true)
  assert.ok(heading.margin[1] < standardHeading.margin[1])

  await checkPdf(definition, async (pdf) => {
    const { info } = await pdf.getMetadata()
    assert.deepEqual(parseResume(info.Custom[pdfDataKey]).layout, layout)
    const page = await pdf.getPage(1)
    const { items } = await page.getTextContent()
    const textItems = items.filter((item) => item.str?.trim())
    const rows = [...new Set(textItems.map(({ transform }) => transform[5]))].sort((a, b) => b - a)
    assert.equal(extractLines(textItems)[0], draft.name)
    assert.match(extractLines(textItems)[1], /San Francisco, CA$/)
    for (const y of rows.slice(0, 2)) {
      const rightEdge = Math.max(...textItems.filter(({ transform }) => transform[5] === y)
        .map(({ transform, width }) => transform[4] + width))
      assert.ok(Math.abs(rightEdge - 564) < 1)
    }
  })
})

test('labeled web links render in the PDF and round-trip as editable markup', async () => {
  const draft = {
    ...sampleResume,
    contact: 'alex.morgan@example.com | [LinkedIn](https://www.linkedin.com/in/alex)',
    sections: [{ name: 'Links', text: 'See [Portfolio](alex.example/work_(archive))\n[Unsafe](javascript:alert(1))' }],
  }
  await checkPdf(pdfDefinition(draft), async (pdf) => {
    const page = await pdf.getPage(1)
    const lines = extractLines((await page.getTextContent()).items)
    assert.match(lines[1], /\|\s+LinkedIn$/)
    assert.ok(lines.includes('See Portfolio'))
    assert.ok(lines.includes('[Unsafe](javascript:alert(1))'))

    const links = new Set((await page.getAnnotations()).map(({ url }) => url))
    assert.deepEqual(links, new Set([
      'mailto:alex.morgan@example.com',
      'https://www.linkedin.com/in/alex',
      'https://alex.example/work_(archive)',
    ]))
    assert.deepEqual(parseResume((await pdf.getMetadata()).info.Custom[pdfDataKey]), draft)
  })
})

test('a linked project name is clickable in the exported PDF', async () => {
  const project = sampleResume.sections[2]
  const title = '[Trailhead](https://example.com/trailhead)'
  const draft = { ...sampleResume, sections: [{ ...project, entries: [{ ...project.entries[0], title }] }] }
  await checkPdf(pdfDefinition(draft), async (pdf) => {
    const page = await pdf.getPage(1)
    assert.ok(extractLines((await page.getTextContent()).items).some((line) => line.startsWith('Trailhead |')))
    assert.ok((await page.getAnnotations()).some(({ url }) => url === 'https://example.com/trailhead'))
    assert.equal(parseResume((await pdf.getMetadata()).info.Custom[pdfDataKey]).sections[0].entries[0].title, title)
  })
})

test('link prefixes are optional when the plain value resolves to the same link', () => {
  const prefixed = 'https://example.com | emailto:alex@example.com | phoneto:+44 7700 900123'
  const plain = 'example.com | alex@example.com | +44 7700 900123'
  assert.deepEqual(contactParts(prefixed).map(({ link }) => link), contactParts(plain).map(({ link }) => link))
  assert.deepEqual(redundantLinkPrefixes(prefixed, true), ['https://', 'emailto:', 'phoneto:'])
  assert.deepEqual(redundantLinkPrefixes(plain, true), [])

  const markdown = '[Email](mailto:alex@example.com) [Phone](tel:+447700900123)'
  assert.deepEqual(redundantLinkPrefixes(markdown), ['mailto:', 'tel:'])
  assert.equal(inlineParts('[Email](alex@example.com)')[0].link, 'mailto:alex@example.com')
  assert.deepEqual(redundantLinkPrefixes('https://localhost | http://example.com | tel:invalid', true), [])
})

test('PDF export renders inline formatting in contact details, bullets and custom sections', async () => {
  const draft = {
    ...sampleResume,
    contact: '**alex.morgan@example.com**',
    sections: [
      { name: 'Projects', entries: [{ ...sampleResume.sections[2].entries[0], bullets: 'Added *search*' }] },
      { name: 'Summary', text: '<u>***Full stack***</u> engineer' },
    ],
  }
  const definition = pdfDefinition(draft)
  const textRuns = definition.content.flatMap((node) => node.ul ?? [node])
    .flatMap((node) => Array.isArray(node.text) ? node.text : [])
  assert.ok(textRuns.some((run) => run.text === 'Full stack' && run.bold && run.italics && run.decoration === 'underline'))
  assert.ok(textRuns.some((run) => run.text === 'search' && run.italics))
  assert.ok(textRuns.some((run) => run.text === 'alex.morgan@example.com' && run.bold && run.link))

  await checkPdf(definition, async (pdf) => {
    const page = await pdf.getPage(1)
    const lines = extractLines((await page.getTextContent()).items)
    assert.ok(lines.includes('Full stack engineer'))
    assert.ok(lines.some((line) => line.endsWith('Added search')))
    assert.deepEqual(parseResume((await pdf.getMetadata()).info.Custom[pdfDataKey]), draft)
  })
})

test('an external text PDF imports as editable sections', async () => {
  const definition = pdfDefinition(sampleResume)
  delete definition.info[pdfDataKey]
  await checkPdf(definition, async (pdf) => {
    const page = await pdf.getPage(1)
    const draft = resumeFromLines(extractLines((await page.getTextContent()).items))
    assert.equal(draft.name, 'Alex Morgan')
    assert.match(draft.contact, /alex\.morgan@example\.com/)
    assert.deepEqual(draft.sections.map(({ name }) => name), ['Education', 'Experience', 'Projects', 'Technical Skills'])
    assert.match(draft.sections[1].text, /Engineering Intern/)
  })
})

test('a longer resume keeps its text across page breaks', async () => {
  const lines = Array.from({ length: 95 }, (_, index) => `Achievement number ${index + 1}.`)
  const draft = { ...sampleResume, sections: [{ name: 'Achievements', text: lines.join('\n') }] }
  await checkPdf(pdfDefinition(draft), async (pdf) => {
    assert.ok(pdf.numPages > 1)
    const extracted = []
    for (let number = 1; number <= pdf.numPages; number += 1) {
      const page = await pdf.getPage(number)
      extracted.push(...extractLines((await page.getTextContent()).items))
    }
    assert.deepEqual(extracted.slice(-lines.length), lines)
  })
})

test('paper size changes pagination and section destinations', async () => {
  const resume = {
    name: 'Alex',
    contact: '',
    sections: [
      { name: 'Experience', text: Array.from({ length: 48 }, (_, index) => `Achievement ${index + 1}`).join('\n') },
      { name: 'Technical Skills', text: 'JavaScript, React' },
    ],
  }
  for (const [paperSize, width, height, skillsPage] of [['LETTER', 612, 792, 2], ['A4', 595.28, 841.89, 1]]) {
    const draft = { ...resume, layout: { paperSize } }
    await checkPdf(pdfDefinition(draft), async (pdf) => {
      assert.equal(pdf.numPages, skillsPage)
      const page = await pdf.getPage(skillsPage)
      assert.deepEqual(page.view, [0, 0, width, height])
      const [pageRef] = await pdf.getDestination('section-1')
      assert.equal(await pdf.getPageIndex(pageRef), skillsPage - 1)
      assert.ok(extractLines((await page.getTextContent()).items).includes('TECHNICAL SKILLS'))
      assert.equal(parseResume((await pdf.getMetadata()).info.Custom[pdfDataKey]).layout.paperSize, paperSize)
    })
  }
})

test('image-only PDFs and malformed draft data fail validation', () => {
  assert.throws(() => resumeFromLines([]), /no selectable text/)
  assert.throws(() => parseResume('{"name":"Alex","contact":"","sections":[{"name":"Projects","entries":[{}]}]}'), /Invalid resume data/)
})
