import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { bulletLines, contactParts, inlineParts, plainText, skillLine, visibleSections } from './resume.js'
import { spacingPresets } from './resume-layout.js'
import { paginateBlocks } from './resume-pages.js'
import { entryDate } from './entry-order.js'

const verticalMargin = 42

function InlineText({ text, parts = inlineParts(text) }) {
  return parts.map(({ text, link, bold, italics, underline }, index) => {
    const classes = [bold && 'font-bold', italics && 'italic', underline && 'underline underline-offset-2'].filter(Boolean).join(' ')
    if (link) {
      return <a key={index} className={classes} href={link} target={/^https?:/.test(link) ? '_blank' : undefined}
        rel="noreferrer">{text}</a>
    }
    return classes ? <span key={index} className={classes}>{text}</span> : text
  })
}

function entryBlocks(entry, project, anchor) {
  const { title, detail, location } = entry
  const date = entryDate(entry)
  const bullets = bulletLines(entry.bullets)
  const rows = (
    <>
      {(title || date || (project && detail)) && (
        <div className="resume-row">
          <div>
            <strong><InlineText text={title} /></strong>
            {project && detail && <>{title && ' | '}<em><InlineText text={detail} /></em></>}
          </div>
          {date && <span className="resume-aside"><InlineText text={date} /></span>}
        </div>
      )}
      {((!project && detail) || location) && (
        <div className="resume-row italic">
          <span>{!project && <InlineText text={detail} />}</span>
          {location && <span className="resume-aside"><InlineText text={location} /></span>}
        </div>
      )}
    </>
  )

  return [
    { anchor, className: 'resume-entry', keepNext: bullets.length > 0, node: rows },
    ...bullets.map((bullet, index) => ({
      anchor,
      className: index === 0 ? 'resume-bullets' : '',
      node: <ul className="resume-bullet list-disc"><li><InlineText text={bullet} /></li></ul>,
    })),
  ]
}

function previewBlocks(resume, alignment, ruled) {
  const contact = contactParts(resume.contact)
  const name = resume.name.trim()
  const header = name || contact.length ? [{
    anchor: 'section-personal',
    node: (
      <header style={{ textAlign: alignment }}>
        {name && <h2 className="resume-name font-bold"><InlineText text={name} /></h2>}
        {contact.length > 0 && <p className="resume-contact"><InlineText parts={contact} /></p>}
      </header>
    ),
  }] : []
  return [...header, ...visibleSections(resume).flatMap((section) => {
    const anchor = `section-${section.sourceIndex}`
    const title = section.name.trim() || 'Untitled section'
    const heading = {
      section: plainText(title),
      anchor,
      keepNext: true,
      className: 'resume-section',
      node: <h3 className={`resume-section-title ${ruled ? 'resume-section-rule' : 'font-bold'}`}><InlineText text={title} /></h3>,
    }
    const content = typeof section.text === 'string'
      ? section.text.trim().split(/\r?\n/).map((line, index) => {
        const [label, text] = section.name === 'Technical Skills' ? skillLine(line) : ['', line]
        return { anchor, className: index === 0 ? 'resume-entry' : '',
          node: <div className="whitespace-pre-wrap"><strong>{label}</strong><InlineText text={text || '\u00a0'} /></div> }
      })
      : section.entries.flatMap((entry) => {
        const index = resume.sections[section.sourceIndex].entries.indexOf(entry)
        return entryBlocks(entry, section.name === 'Projects', `${anchor}-entry-${index}`)
      })
    return [heading, ...content]
  })]
}

function Block({ block, measure = false }) {
  return <div className={`flow-root ${block.className ?? ''}`} data-preview-anchor={measure ? undefined : block.anchor}>
    {block.node}
  </div>
}

export default function ResumePreview({ resume, width, paper, layout, onPagination }) {
  const measure = useRef(null)
  const [pages, setPages] = useState([[]])
  const { headerAlignment, sectionHeadings, spacing } = layout
  const blocks = useMemo(() => previewBlocks(resume, headerAlignment, sectionHeadings === 'ruled'),
    [resume, headerAlignment, sectionHeadings])
  const measurementWidth = paper.width * 4 / 3
  const frameStyle = { '--paper-point': `${100 / paper.width}cqw` }
  const paperStyle = Object.fromEntries(Object.entries(spacingPresets[spacing])
    .map(([key, value]) => [`--resume-${key}-gap`, `calc(var(--paper-point) * ${value})`]))

  useLayoutEffect(() => {
    let current = true
    function measurePages() {
      if (!current) return
      const element = measure.current
      const measured = Array.from(element.children, (child, index) => ({
        ...blocks[index], height: child.getBoundingClientRect().height,
      }))
      const next = paginateBlocks(measured, (paper.height - verticalMargin * 2) * 4 / 3,
        parseFloat(getComputedStyle(element).lineHeight))
      const sections = next.flatMap((page, index) => index ? page.flatMap(({ index: blockIndex, offset }) =>
        !offset && blocks[blockIndex].section ? [{ name: blocks[blockIndex].section, page: index + 1 }] : []) : [])
      setPages(next)
      onPagination({ count: next.length, sections })
    }
    measurePages()
    if (document.fonts.status === 'loading') void document.fonts.ready.then(measurePages)
    return () => { current = false }
  }, [blocks, onPagination, paper, spacing])

  return (
    <div className="space-y-5" style={{ width }} aria-label="Resume document">
      {createPortal(
        <div className="invisible pointer-events-none fixed left-0 top-0 h-0 w-0 overflow-hidden" aria-hidden="true" inert>
          <div className="paper-frame" style={{ ...frameStyle, width: measurementWidth }}>
            <div ref={measure} className="resume-paper" style={paperStyle}>
              {blocks.map((block, index) => <Block key={index} block={block} measure />)}
            </div>
          </div>
        </div>, document.body,
      )}
      {pages.map((page, index) => (
        <figure key={index} className="paper-frame" aria-label={`Page ${index + 1} of ${pages.length}`} style={frameStyle}>
          <figcaption className="mb-1 text-xs text-muted">Page {index + 1} of {pages.length}</figcaption>
          <article className="resume-paper bg-white text-[#171717]" style={{ ...paperStyle, height: width * paper.height / paper.width }}>
            {!blocks.length && <p className="pt-8 text-center text-neutral-500">Your resume will appear here.</p>}
            {page.map(({ index: blockIndex, offset, height }) => {
              const block = blocks[blockIndex]
              if (!block) return null
              if (height === undefined) return <Block key={blockIndex} block={block} />
              return (
                <div key={blockIndex} className="overflow-hidden" style={{ height: height * width / measurementWidth }}
                  aria-hidden={offset > 0 || undefined} inert={offset > 0 || undefined}>
                  <div style={{ transform: `translateY(${-offset * width / measurementWidth}px)` }}>
                    <Block block={block} />
                  </div>
                </div>
              )
            })}
          </article>
        </figure>
      ))}
    </div>
  )
}
