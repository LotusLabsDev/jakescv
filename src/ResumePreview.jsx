import { bulletLines, contactParts, inlineParts, skillLine, visibleSections } from './resume.js'
import { getResumeLayout, spacingPresets } from './resume-layout.js'

const paperUnits = (points) => `${points / 612 * 100}cqw`

export default function ResumePreview({ resume, width }) {
  const sections = visibleSections(resume)
  const contact = contactParts(resume.contact)
  const name = resume.name.trim()
  const empty = !name && !contact.length && !sections.length
  const layout = getResumeLayout(resume)
  const spacing = spacingPresets[layout.spacing]

  return (
    <div className="paper-frame" style={{ width }}>
      <article className="resume-paper min-h-[129.41cqw] bg-white text-[#171717]" aria-label="Resume document"
        style={{
          '--resume-section-gap': paperUnits(spacing.section),
          '--resume-entry-gap': paperUnits(spacing.entry),
          '--resume-bullets-gap': paperUnits(spacing.bullets),
        }}>
        {empty && <p className="pt-[12cqw] text-center text-neutral-500">Your resume will appear here.</p>}
        {(name || contact.length > 0) && (
          <header style={{ textAlign: layout.headerAlignment }} data-preview-anchor="section-personal">
            {name && <h2 className="resume-name font-bold">{name}</h2>}
            {contact.length > 0 && (
              <p className="resume-contact">
                <InlineText parts={contact} />
              </p>
            )}
          </header>
        )}
        {sections.map((section) => (
          <section className="resume-section" key={section.sourceIndex} data-preview-anchor={`section-${section.sourceIndex}`}>
            <h3 className={`resume-section-title ${layout.sectionHeadings === 'ruled' ? 'resume-section-rule' : 'font-bold'}`}>{section.name}</h3>
            {typeof section.text === 'string'
              ? <div className="resume-text whitespace-pre-wrap">
                {section.text.trim().split(/\r?\n/).map((line, lineIndex) => {
                  const [label, text] = section.name === 'Technical Skills' ? skillLine(line) : ['', line]
                  return <div key={lineIndex}><strong>{label}</strong><InlineText parts={inlineParts(text || '\u00a0')} /></div>
                })}
              </div>
              : section.entries.map((entry) => {
                const index = resume.sections[section.sourceIndex].entries.indexOf(entry)
                return <ResumeEntry key={index} entry={entry} project={section.name === 'Projects'}
                  anchor={`section-${section.sourceIndex}-entry-${index}`} />
              })}
          </section>
        ))}
      </article>
    </div>
  )
}

function InlineText({ parts }) {
  return parts.map(({ text, link, bold, italics, underline }, index) => {
    const classes = [bold && 'font-bold', italics && 'italic', underline && 'underline underline-offset-2'].filter(Boolean).join(' ')
    if (link) {
      return <a key={index} className={classes} href={link} target={/^https?:/.test(link) ? '_blank' : undefined}
        rel="noreferrer">{text}</a>
    }
    return classes ? <span key={index} className={classes}>{text}</span> : text
  })
}

function ResumeEntry({ entry, project, anchor }) {
  const bullets = bulletLines(entry.bullets)
  return (
    <div className="resume-entry" data-preview-anchor={anchor}>
      {(entry.title || entry.date || (project && entry.detail)) && (
        <div className="resume-row">
          <div>
            <strong>{entry.title}</strong>
            {project && entry.detail && <>{entry.title && ' | '}<em>{entry.detail}</em></>}
          </div>
          {entry.date && <span className="resume-aside">{entry.date}</span>}
        </div>
      )}
      {((!project && entry.detail) || entry.location) && (
        <div className="resume-row italic">
          <span>{!project && entry.detail}</span>
          {entry.location && <span className="resume-aside">{entry.location}</span>}
        </div>
      )}
      {bullets.length > 0 && (
        <ul className="resume-bullets list-disc">
          {bullets.map((bullet, index) => <li key={index}><InlineText parts={inlineParts(bullet)} /></li>)}
        </ul>
      )}
    </div>
  )
}
