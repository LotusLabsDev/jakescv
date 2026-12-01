import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { AlignCenter, AlignLeft, AlignRight, ArrowDown, ArrowUp, Bold, ChevronDown, Italic, Link2, Minus, Plus, Trash2, Underline } from 'lucide-react'
import { entryDate, entryDateRange, formatDateRange, parseDateRange, sortEntriesByDate } from './entry-order.js'
import { formatSelection, linkSelection } from './inline-formatting.js'
import ResumePreview from './ResumePreview.jsx'
import { blankEntry, contactParts, emptyResume, entryKeys, fieldDefinitions, loadResume, plainText, redundantLinkPrefixes, storageKey, visibleSections, wholeFieldLink } from './resume.js'
import { getResumeLayout, layoutFields, paperSizes } from './resume-layout.js'
import { usePreviewViewport } from './preview-viewport.js'

const [headerAlignment, ...documentLayoutFields] = layoutFields
const alignmentIcons = { left: AlignLeft, center: AlignCenter, right: AlignRight }
const formattingButtons = [
  ['bold', 'Bold', Bold],
  ['italics', 'Italic', Italic],
  ['underline', 'Underline', Underline],
]

export default function App() {
  const [resume, setResume] = useState(loadResume)
  const [openSection, setOpenSection] = useState('personal')
  const [mobileView, setMobileView] = useState('editor')
  const [status, setStatus] = useState(null)
  const [busy, setBusy] = useState('')
  const [saved, setSaved] = useState(true)
  const [pagination, setPagination] = useState(null)
  const picker = useRef(null)
  const hasContent = Boolean(resume.name.trim() || contactParts(resume.contact).length || visibleSections(resume).length)
  const layout = getResumeLayout(resume)
  const paper = paperSizes[layout.paperSize]
  const preview = usePreviewViewport(pagination, paper, mobileView)
  const pageCount = hasContent ? pagination?.count : null
  const laterSection = hasContent ? pagination?.sections[0] : null

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(resume))
      setSaved(true)
    } catch {
      setSaved(false)
    }
  }, [resume])

  function replaceResume(next, message, section = 'personal') {
    setStatus({ message, undo: resume })
    setResume(next)
    setOpenSection(section)
    setMobileView('editor')
    preview.trackTarget(null)
  }

  async function handleImport(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setBusy('import')
    setStatus(null)
    try {
      const { importPdf } = await import('./pdf-import.js')
      const { resume: next, restored } = await importPdf(file)
      replaceResume(
        next,
        restored ? 'Resume imported.' : 'PDF text imported. Review the formatting.',
        restored ? 'personal' : 0,
      )
    } catch (error) {
      setStatus({ message: error.message || 'The PDF could not be imported.', error: true })
    } finally {
      setBusy('')
    }
  }

  async function handleExport() {
    setBusy('export')
    try {
      const { downloadPdf } = await import('./pdf-export.js')
      await downloadPdf(resume)
    } catch {
      setStatus({ message: 'The PDF could not be downloaded. Try again.', error: true })
    } finally {
      setBusy('')
    }
  }

  function editSection(index, next) {
    setResume((current) => ({
      ...current,
      sections: current.sections.map((section, i) => i === index ? next : section),
    }))
  }

  function moveSection(index, step) {
    const destination = index + step
    setResume((current) => {
      const sections = [...current.sections]
      const [section] = sections.splice(index, 1)
      sections.splice(destination, 0, section)
      return { ...current, sections }
    })
    setOpenSection((current) => {
      if (current === index) return destination
      if (current === destination) return index
      return current
    })
    preview.trackTarget(null)

    const nextStep = resume.sections[destination + step] ? step : -step
    requestAnimationFrame(() => document.getElementById(`move-section-${destination}-${nextStep}`)?.focus())
  }

  function toggle(section) {
    setOpenSection((current) => current === section ? null : section)
  }

  function editLayout(key, value) {
    setResume((current) => ({ ...current, layout: { ...getResumeLayout(current), [key]: value } }))
  }

  function trackPreviewTarget(event) {
    if (event.target.matches('input, textarea, select')) {
      preview.trackTarget(event.target.closest('[data-edit-anchor]')?.dataset.editAnchor ?? null)
    }
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-workspace text-ink">
      <header className="shrink-0 border-b border-line bg-editor">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 p-2 pl-3">
          <h1 className="font-brand text-base font-normal text-accent"><span className="font-semibold">jakescv</span> builder</h1>
          <PreviewControls preview={preview} mobileView={mobileView} />
          <div className="flex w-full items-center gap-1.5 sm:w-auto sm:gap-2">
            <ConfirmButton label="Start blank" className="button shrink-0" idleClassName="text-muted hover:bg-hover hover:text-ink"
              disabled={busy === 'import' || !hasContent} onConfirm={() => replaceResume(emptyResume(), 'Blank resume created.')} />
            <input hidden ref={picker} type="file" accept=".pdf,application/pdf" onChange={handleImport} />
            <button className="button button-secondary flex-1 sm:flex-none" type="button" onClick={() => picker.current.click()} disabled={Boolean(busy)}>
              {busy === 'import' ? 'Importing…' : 'Import PDF'}
            </button>
            {pageCount && <span className="shrink-0 whitespace-nowrap text-xs text-muted" role="status"
              title="Estimated from the live preview">{pageCount} {pageCount === 1 ? 'page' : 'pages'}</span>}
            <button className="button button-primary flex-1 sm:flex-none" type="button" onClick={handleExport} disabled={Boolean(busy) || !hasContent}>
              {busy === 'export' ? 'Exporting…' : 'Export PDF'}
            </button>
          </div>
        </div>
        {laterSection && (
          <p className="px-2 pb-2 text-right text-xs text-muted" role="status">
            {laterSection.name} starts on page {laterSection.page}.
          </p>
        )}
      </header>

      <main className="flex min-h-0 flex-1 flex-col">
        {status && (
          <div className={`flex shrink-0 flex-wrap items-center justify-between gap-x-4 border-b border-line px-4 py-1 text-sm ${status.error ? 'bg-danger-surface text-danger' : 'bg-editor text-ink'}`}>
            <p role={status.error ? 'alert' : 'status'}>{status.message}</p>
            <div className="flex gap-4">
              {status.undo && <button type="button" className="min-h-11 font-semibold underline" onClick={() => {
                setResume(status.undo)
                setOpenSection('personal')
                setStatus(null)
              }}>Undo</button>}
              <button type="button" className="min-h-11 font-semibold underline" onClick={() => setStatus(null)}>Dismiss</button>
            </div>
          </div>
        )}

        <div className="grid shrink-0 grid-cols-2 border-b border-line bg-editor lg:hidden" role="group" aria-label="Workspace view">
          {[['editor', 'Edit resume'], ['preview', 'Preview']].map(([view, label]) => (
            <button key={view} type="button" aria-pressed={mobileView === view} onClick={() => setMobileView(view)}
              className="min-h-11 rounded-t-control border-b-2 border-transparent px-2 text-sm font-medium text-muted aria-[pressed=false]:hover:bg-hover aria-pressed:border-accent aria-pressed:text-ink">
              {label}
            </button>
          ))}
        </div>

        <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] lg:grid-cols-[clamp(22rem,32vw,34rem)_minmax(0,1fr)]">
          <section className={`min-h-0 min-w-0 flex-col bg-editor ${mobileView === 'editor' ? 'flex' : 'hidden'} lg:flex lg:border-r lg:border-line`} aria-label="Resume editor">
            <fieldset className="min-h-0 min-w-0 flex-1 space-y-2 overflow-y-auto overscroll-contain p-3 sm:p-4" disabled={busy === 'import'}
              onFocusCapture={trackPreviewTarget} onChangeCapture={trackPreviewTarget}>
              <EditorSection title="Personal details" open={openSection === 'personal'} onToggle={() => toggle('personal')} id="personal">
                <Field label="Full name" value={resume.name} placeholder="Alex Morgan" onChange={(name) => setResume({ ...resume, name })} />
                <Field label="Contact details" value={resume.contact} rows={2} splitAtPipes placeholder="Email | [LinkedIn](linkedin.com/in/your-name)" onChange={(contact) => setResume({ ...resume, contact })} />
                <LayoutChoices field={headerAlignment} value={layout.headerAlignment} onChange={editLayout} icons={alignmentIcons} />
              </EditorSection>
              <EditorSection title="Layout" open={openSection === 'layout'} onToggle={() => toggle('layout')} id="layout">
                {documentLayoutFields.map((field) => (
                  <LayoutChoices key={field.key} field={field} value={layout[field.key]} onChange={editLayout} />
                ))}
              </EditorSection>
              {resume.sections.map((section, index) => (
                <EditorSection key={index} title={plainText(section.name) || 'Untitled section'}
                  open={openSection === index} onToggle={() => toggle(index)} id={index}
                  sectionCount={resume.sections.length} onMove={(step) => moveSection(index, step)}>
                  <SectionFields section={section} sectionIndex={index} onChange={(next) => editSection(index, next)} onRemove={() => {
                    setStatus({ message: 'Section removed.', undo: resume })
                    setResume({ ...resume, sections: resume.sections.filter((_, i) => index !== i) })
                    setOpenSection(null)
                    preview.trackTarget(null)
                  }} />
                </EditorSection>
              ))}
              <button className="text-button text-accent"
                type="button" onClick={() => {
                  setOpenSection(resume.sections.length)
                  setResume({ ...resume, sections: [...resume.sections, { name: 'New section', text: '' }] })
                }}>
                <Plus size={16} aria-hidden="true" /> Add section
              </button>
            </fieldset>
            {!saved && <p className="shrink-0 px-5 pb-4 text-sm text-danger" role="status">Autosave unavailable</p>}
            <footer className="mx-3 shrink-0 space-y-1 border-t border-line px-2 pt-3 pb-4 text-xs leading-relaxed text-muted sm:mx-4">
              <div className="flex items-baseline justify-between gap-3">
                <p>a simple tool because one didnt exist... by <a href="https://lotuslabs.dev" rel="noreferrer" className="font-medium text-accent underline underline-offset-2 hover:text-accent-hover">lotuslabs</a> :)</p>
                <a href="https://github.com/lotuslabsdev/jakescv" rel="noreferrer" className="shrink-0 font-medium text-accent underline underline-offset-2 hover:text-accent-hover">GitHub</a>
              </div>
              <p className="font-bold">This is an offline tool. Your data stays on device and is not uploaded anywhere.</p>
            </footer>
          </section>

          <section ref={preview.viewport} className={`min-h-0 min-w-0 overflow-auto overscroll-contain p-3 focus-visible:outline-offset-[-2px] sm:p-5 ${mobileView === 'preview' ? 'block' : 'hidden'} lg:block`}
            aria-label="Resume preview" tabIndex={0}>
            <ResumePreview resume={resume} width={preview.paperWidth} paper={paper} layout={layout}
              onPagination={setPagination} />
          </section>
        </div>
      </main>
    </div>
  )
}

function PreviewControls({ preview, mobileView }) {
  return (
    <div className={`order-last w-full items-center gap-1 lg:order-none lg:flex lg:w-auto ${mobileView === 'preview' ? 'flex' : 'hidden'}`}
      role="group" aria-label="Preview controls">
      <button type="button" className="text-button shrink-0 text-muted aria-pressed:bg-hover aria-pressed:text-accent max-[319px]:px-1"
        aria-label="Follow editor" aria-pressed={preview.follow} onClick={preview.toggleFollow}>
        Follow
      </button>
      <button type="button" className="text-button shrink-0 text-muted aria-pressed:bg-hover aria-pressed:text-accent max-[319px]:px-1"
        aria-pressed={preview.fitting} onClick={preview.fit}>
        Fit screen
      </button>
      <div className="flex items-center">
        <button type="button" className="text-button size-11 justify-center text-muted disabled:opacity-40"
          aria-label="Zoom out" disabled={!preview.canZoomOut} onClick={() => preview.changeZoom(-10)}>
          <Minus size={16} aria-hidden="true" />
        </button>
        <span className="w-9 text-center text-xs tabular-nums text-muted" aria-live="polite">{preview.percent}%</span>
        <button type="button" className="text-button size-11 justify-center text-muted disabled:opacity-40"
          aria-label="Zoom in" disabled={!preview.canZoomIn} onClick={() => preview.changeZoom(10)}>
          <Plus size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

function EditorSection({ title, open, onToggle, children, id, sectionCount, onMove }) {
  return (
    <div className="overflow-hidden rounded-xl border border-line" data-edit-anchor={id === 'layout' ? undefined : `section-${id}`}>
      <div className={`flex items-center ${open ? 'bg-hover' : ''}`}>
        <h3 className="min-w-0 flex-1">
          <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={`section-${id}`}
            className="flex min-h-12 w-full items-center gap-3 px-5 py-2.5 text-left text-sm font-semibold hover:bg-hover focus-visible:outline-offset-[-2px] aria-expanded:bg-hover">
            <span className="min-w-0 flex-1 break-words">{title}</span>
            <ChevronDown className={`shrink-0 text-muted ${open ? 'rotate-180' : ''}`} size={16} aria-hidden="true" />
          </button>
        </h3>
        {sectionCount > 1 && (
          <div className="flex shrink-0 pr-1">
            {[[ArrowUp, -1, 'up'], [ArrowDown, 1, 'down']].map(([Icon, step, direction]) => (
              <button key={step} id={`move-section-${id}-${step}`} type="button"
                aria-label={`Move ${title} section ${direction}`} title={`Move section ${direction}`}
                disabled={id + step < 0 || id + step >= sectionCount} onClick={() => onMove(step)}
                className="grid size-11 place-items-center rounded-control text-muted focus-visible:outline-offset-[-2px] enabled:hover:bg-workspace enabled:hover:text-ink disabled:opacity-35">
                <Icon size={16} aria-hidden="true" />
              </button>
            ))}
          </div>
        )}
      </div>
      <div hidden={!open} id={`section-${id}`}>
        {open && <div className="space-y-3 px-5 py-4">{children}</div>}
      </div>
    </div>
  )
}

function LayoutChoices({ field, value, onChange, icons }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-[13px] font-semibold">{field.label}</legend>
      <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-control border border-control bg-workspace p-1">
        {field.options.map(([option, label]) => {
          const Icon = icons?.[option]
          return (
            <label className="min-w-0" key={option}>
              <input type="radio" name={field.key} value={option} checked={value === option}
                onChange={() => onChange(field.key, option)} className="peer sr-only" />
              <span className="flex min-h-11 cursor-pointer items-center justify-center rounded-md px-1 text-center text-xs font-medium text-muted peer-not-checked:hover:bg-hover peer-checked:bg-accent peer-checked:text-accent-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-accent peer-disabled:cursor-default peer-disabled:opacity-50"
                title={Icon ? label : undefined}>
                {Icon ? <><Icon size={18} aria-hidden="true" /><span className="sr-only">{label}</span></> : label}
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

function Field({ label, value, onChange, placeholder, rows, splitAtPipes }) {
  const id = useId()
  const textareaRef = useRef(null)
  const linkInput = useRef(null)
  const [hasSelection, setHasSelection] = useState(false)
  const [linkRange, setLinkRange] = useState(null)
  const [linkUrl, setLinkUrl] = useState('')
  const [linkError, setLinkError] = useState(false)
  const existingLink = !rows && value.includes('](') ? wholeFieldLink(value) : null
  const props = { id, value, placeholder, className: 'field', onChange: (event) => {
    setHasSelection(false)
    setLinkRange(null)
    onChange(event.target.value)
  } }
  const prefixes = redundantLinkPrefixes(value, splitAtPipes)

  useLayoutEffect(() => {
    if (!rows || CSS.supports('field-sizing', 'content')) return

    const textarea = textareaRef.current
    function resize() {
      textarea.style.height = '0'
      textarea.style.height = `${textarea.scrollHeight + textarea.offsetHeight - textarea.clientHeight}px`
    }
    resize()
    let width = textarea.clientWidth
    const observer = new ResizeObserver(() => {
      if (width === textarea.clientWidth) return
      width = textarea.clientWidth
      resize()
    })
    observer.observe(textarea)
    return () => observer.disconnect()
  }, [rows, value])

  function focusSelection(start, end) {
    requestAnimationFrame(() => {
      const textarea = textareaRef.current
      if (!textarea) return
      textarea.focus()
      textarea.setSelectionRange(start, end)
      setHasSelection(Boolean(textarea.value.slice(start, end).trim()))
    })
  }

  function applyFormat(format) {
    const textarea = textareaRef.current
    const { text, start, end } = formatSelection(value, textarea.selectionStart, textarea.selectionEnd, format, splitAtPipes)
    setLinkRange(null)
    onChange(text)
    focusSelection(start, end)
  }

  function openLink() {
    const field = textareaRef.current
    const start = rows ? field.selectionStart : 0
    const end = rows ? field.selectionEnd : value.length
    if (!value.slice(start, end).trim()) return
    setLinkRange({ start, end, value })
    setLinkUrl(existingLink?.url ?? '')
    setLinkError(false)
    requestAnimationFrame(() => linkInput.current?.focus())
  }

  function dismissLink() {
    setLinkRange(null)
    focusSelection(linkRange.start, linkRange.end)
  }

  function insertLink(event) {
    event.preventDefault()
    if (value !== linkRange.value) {
      setLinkRange(null)
      return
    }
    const label = existingLink?.label
    const result = label
      ? linkSelection(label, 0, label.length, linkUrl)
      : linkSelection(value, linkRange.start, linkRange.end, linkUrl, splitAtPipes)
    if (!result) {
      setLinkError(true)
      linkInput.current?.focus()
      return
    }
    setLinkRange(null)
    onChange(result.text)
    focusSelection(result.start, result.end)
  }

  return (
    <div className="min-w-0 space-y-1.5" onBlur={(event) => {
      if (linkRange && !event.currentTarget.contains(event.relatedTarget)) setLinkRange(null)
    }}>
      <div className="flex flex-wrap items-center justify-between gap-x-1.5">
        <label htmlFor={id} className="block text-[13px] font-semibold">{label}</label>
        {rows && (
          <div className="flex shrink-0 items-center" role="group" aria-label={`${label} formatting`}>
            {formattingButtons.map(([format, name, Icon]) => (
              <button key={format} type="button" className="grid size-11 place-items-center rounded-control text-muted hover:bg-hover hover:text-ink"
                aria-label={name} title={name} onMouseDown={(event) => event.preventDefault()} onClick={() => applyFormat(format)}>
                <Icon size={16} aria-hidden="true" />
              </button>
            ))}
            <button type="button" className="grid size-11 place-items-center rounded-control text-muted hover:bg-hover hover:text-ink aria-disabled:cursor-default aria-disabled:opacity-50"
              aria-label="Link" aria-expanded={Boolean(linkRange)} aria-controls={linkRange ? `${id}-link-form` : undefined}
              aria-disabled={!hasSelection} title={hasSelection ? 'Insert link' : 'Select text to add a link'}
              onMouseDown={(event) => event.preventDefault()} onClick={linkRange ? dismissLink : openLink}>
              <Link2 size={16} aria-hidden="true" />
            </button>
          </div>
        )}
        {!rows && (
          <button type="button" className="min-h-11 shrink-0 rounded-control px-1 text-xs font-medium text-accent hover:bg-hover disabled:opacity-45"
            disabled={!value.trim()} aria-label={`${existingLink ? 'Edit' : 'Add'} link for ${label}`}
            aria-expanded={Boolean(linkRange)} aria-controls={linkRange ? `${id}-link-form` : undefined}
            onMouseDown={(event) => event.preventDefault()} onClick={linkRange ? dismissLink : openLink}>
            {existingLink ? 'Edit link' : 'Add link'}
          </button>
        )}
      </div>
      {!rows && <input {...props} ref={textareaRef} aria-describedby={prefixes.length ? `${id}-link-notice` : undefined} />}
      {linkRange && (
        <form id={`${id}-link-form`} aria-label="Insert link" onSubmit={insertLink}
          className="space-y-2 rounded-control border border-control bg-workspace p-2"
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault()
              dismissLink()
            }
          }}>
          <div className="flex flex-wrap items-center gap-1">
            <input ref={linkInput} type="text" inputMode="url" aria-label="Link destination" placeholder="example.com"
              className="field min-w-0 flex-1 basis-24" value={linkUrl} aria-invalid={linkError}
              aria-describedby={linkError ? `${id}-link-error` : undefined} onChange={(event) => {
                setLinkUrl(event.target.value)
                setLinkError(false)
              }} />
            <button type="submit" className="button button-primary shrink-0">Insert</button>
          </div>
          {linkError && <p id={`${id}-link-error`} role="alert" className="text-xs text-danger">Enter a valid link.</p>}
        </form>
      )}
      {rows
        ? <textarea {...props} ref={textareaRef} rows={2}
          className="field min-h-[calc(2lh+1rem+2px)] field-sizing-content resize-none overflow-hidden"
          aria-describedby={prefixes.length ? `${id}-link-notice` : undefined}
          onSelect={(event) => {
            const { value, selectionStart, selectionEnd } = event.currentTarget
            setHasSelection(Boolean(value.slice(selectionStart, selectionEnd).trim()))
          }} />
        : null}
      {prefixes.length > 0 && (
        <p id={`${id}-link-notice`} role="status" className="text-xs leading-relaxed text-muted">
          You can omit {new Intl.ListFormat('en').format(prefixes)}. Links are created automatically.
        </p>
      )}
    </div>
  )
}

function EntryDates({ entry, label, onChange }) {
  const id = useId()
  const range = entryDateRange(entry)

  function updateRange(next) {
    onChange({ date: formatDateRange(next), dateRange: next })
  }

  function toggleMode() {
    if (range) onChange({ date: entryDate(entry), dateRange: null })
    else updateRange(parseDateRange(entry.date) ?? { start: entry.date, end: '' })
  }

  return (
    <div className="min-w-0 space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-x-1.5">
        <span id={id} className="text-[13px] font-semibold">{label}</span>
        <button type="button" className="min-h-11 shrink-0 rounded-control px-1 text-xs font-medium text-accent hover:bg-hover"
          onClick={toggleMode}>{range ? 'Custom date' : 'Date range'}</button>
      </div>
      {range ? (
        <div role="group" aria-labelledby={id} className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1">
          <input className="field px-2" aria-label="Start date" placeholder="Start" value={range.start}
            onChange={(event) => updateRange({ ...range, start: event.target.value })} />
          <span className="text-sm text-muted" aria-hidden="true">{'\u2013'}</span>
          <input className="field px-2" aria-label="End date" placeholder="End" value={range.end}
            onChange={(event) => updateRange({ ...range, end: event.target.value })} />
        </div>
      ) : (
        <input className="field" aria-labelledby={id} value={entry.date}
          onChange={(event) => onChange({ date: event.target.value, dateRange: null })} />
      )}
    </div>
  )
}

function ConfirmButton({ label, className, idleClassName = '', disabled, onConfirm, children }) {
  const [confirming, setConfirming] = useState(false)
  useEffect(() => {
    if (!confirming) return
    if (disabled) {
      setConfirming(false)
      return
    }
    const timer = setTimeout(() => setConfirming(false), 5000)
    return () => clearTimeout(timer)
  }, [confirming, disabled])

  return (
    <button className={`${className} ${confirming ? 'bg-danger-surface text-danger hover:bg-danger-surface' : idleClassName}`}
      type="button" disabled={disabled} onClick={() => {
        if (confirming) {
          setConfirming(false)
          onConfirm()
        } else {
          setConfirming(true)
        }
      }}>
      {children}
      <span aria-live="polite">{confirming ? 'Are you sure?' : label}</span>
    </button>
  )
}

function SectionFields({ section, sectionIndex, onChange, onRemove }) {
  const orderId = useId()
  if (typeof section.text === 'string') {
    const skills = section.name === 'Technical Skills'

    return (
      <>
        <Field label="Section title" value={section.name} onChange={(name) => onChange({ ...section, name })} />
        <Field label={skills ? 'Skills' : 'Content'} value={section.text} onChange={(text) => onChange({ ...section, text })}
          rows={skills ? 4 : 8} placeholder={skills ? 'Languages: JavaScript, Python' : '[LinkedIn](linkedin.com/in/your-name)'} />
        <ConfirmButton label="Remove section" className="text-button text-danger" onConfirm={onRemove}>
          <Trash2 size={15} aria-hidden="true" />
        </ConfirmButton>
      </>
    )
  }

  const definition = fieldDefinitions(section.name)
  const item = definition?.item || 'entry'
  const fields = definition?.fields || ['Title', 'Details', 'Dates', 'Location']
  const canReorder = section.entries.length > 1

  function moveEntry(index, step) {
    const destination = index + step
    const entries = [...section.entries]
    entries[index] = entries[destination]
    entries[destination] = section.entries[index]
    onChange({ ...section, entries })

    const nextStep = entries[destination + step] ? step : -step
    requestAnimationFrame(() => document.getElementById(`${orderId}-${destination}-${nextStep}`)?.focus())
  }

  return (
    <>
      {canReorder && (
        <div className="flex justify-end">
          <button type="button" className="text-button text-accent" onClick={() => onChange({
            ...section, entries: sortEntriesByDate(section.entries),
          })}>
            Sort newest first
          </button>
        </div>
      )}
      {section.entries.map((entry, index) => {
        const title = plainText(entry.title) || `Entry ${index + 1}`
        const updateEntry = (changes) => onChange({
          ...section, entries: section.entries.map((row, i) => i === index ? { ...row, ...changes } : row),
        })
        return (
          <div key={index} className="space-y-3 border-b border-line pb-4" data-edit-anchor={`section-${sectionIndex}-entry-${index}`}>
            <div className="flex items-center justify-between gap-2">
              <h4 className="min-w-0 break-words text-sm font-medium text-muted">{title}</h4>
              <div className="flex shrink-0 gap-0.5">
                {canReorder && [[ArrowUp, -1, 'up'], [ArrowDown, 1, 'down']].map(([Icon, step, direction]) => (
                  <button key={step} id={`${orderId}-${index}-${step}`} type="button"
                    className="grid size-11 place-items-center rounded-control text-muted enabled:hover:bg-hover enabled:hover:text-ink disabled:opacity-35"
                    disabled={!section.entries[index + step]} aria-label={`Move ${title} ${direction}`} title={`Move ${direction}`}
                    onClick={() => moveEntry(index, step)}>
                    <Icon size={16} aria-hidden="true" />
                  </button>
                ))}
                <button type="button" className="grid size-11 place-items-center rounded-control text-muted hover:bg-danger-surface hover:text-danger"
                  aria-label={`Remove ${title}`} onClick={() => onChange({
                    ...section, entries: section.entries.filter((_, i) => i !== index),
                  })}>
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="grid gap-3 min-[420px]:grid-cols-2">
              {entryKeys.map((key, fieldIndex) => key === 'date'
                ? <EntryDates key={key} entry={entry} label={fields[fieldIndex]} onChange={updateEntry} />
                : <Field key={key} label={fields[fieldIndex]} value={entry[key]}
                  onChange={(value) => updateEntry({ [key]: value })} />)}
            </div>
            <Field label="Bullet points" value={entry.bullets} rows={4} placeholder="One bullet per line"
              onChange={(bullets) => updateEntry({ bullets })} />
          </div>
        )
      })}
      <button className="text-button text-accent" type="button" onClick={() => onChange({ ...section, entries: [...section.entries, { ...blankEntry }] })}>
        <Plus size={16} aria-hidden="true" /> Add {item}
      </button>
    </>
  )
}
