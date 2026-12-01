import { Lexer } from 'marked'

export const storageKey = 'jakes-resume-v1'
export const pdfDataKey = 'JakesResumeV1'

const sectionDefinitions = [
  { name: 'Education', item: 'education', fields: ['School', 'Degree', 'Dates', 'Location'] },
  { name: 'Experience', item: 'experience', fields: ['Role', 'Organization', 'Dates', 'Location'] },
  { name: 'Projects', item: 'project', fields: ['Project name', 'Technologies', 'Dates', 'Link or location'] },
  { name: 'Technical Skills' },
]

export function emptyResume() {
  return {
    name: '',
    contact: '',
    sections: sectionDefinitions.map(({ name, fields }) =>
      fields ? { name, entries: [] } : { name, text: '' },
    ),
  }
}

export const fieldDefinitions = (name) => sectionDefinitions.find((section) => section.name === name)

export const blankEntry = { title: '', detail: '', date: '', location: '', bullets: '' }
export const entryKeys = ['title', 'detail', 'date', 'location']

export const sampleResume = {
  name: 'Alex Morgan',
  contact: 'alex.morgan@example.com | (415) 555-0132 | github.com/alexmorgan | San Francisco, CA',
  sections: [
    {
      name: 'Education',
      entries: [{
        ...blankEntry,
        title: 'University of California, Berkeley',
        detail: 'B.S. in Computer Science',
        date: 'Aug 2019 - May 2023',
        location: 'Berkeley, CA',
      }],
    },
    {
      name: 'Experience',
      entries: [
        {
          title: 'Software Engineer',
          detail: 'Northstar Labs',
          date: 'Jun 2023 - Present',
          location: 'San Francisco, CA',
          bullets: 'Built internal dashboards in React and TypeScript to track billing and product usage.\nReduced API response times by 35% by profiling slow queries and adding targeted indexes.\nIntroduced end-to-end tests for onboarding and checkout flows.',
        },
        {
          title: 'Engineering Intern',
          detail: 'Cedar Systems',
          date: 'May 2022 - Aug 2022',
          location: 'Remote',
          bullets: 'Developed a Python tool to validate incoming data and flag errors before ingestion.\nDocumented local setup and added CI checks for incoming pull requests.',
        },
      ],
    },
    {
      name: 'Projects',
      entries: [{
        ...blankEntry,
        title: 'Trailhead',
        detail: 'React, Node.js, PostgreSQL',
        date: '2023',
        bullets: 'Built a web app for finding, saving, and sharing local hiking routes.\nDesigned a REST API and added geospatial filters for distance and elevation.',
      }],
    },
    {
      name: 'Technical Skills',
      text: 'Languages: JavaScript, TypeScript, Python, SQL\nFrameworks: React, Node.js, Express\nTools: Git, Docker, PostgreSQL, GitHub Actions',
    },
  ],
}

export function parseResume(value) {
  const resume = JSON.parse(value)
  const validSection = (section) => {
    if (typeof section?.name !== 'string') return false
    if (typeof section.text === 'string') return true
    return Array.isArray(section.entries) && section.entries.every((entry) =>
      Object.keys(blankEntry).every((key) => typeof entry?.[key] === 'string'),
    )
  }
  if (
    typeof resume?.name !== 'string' ||
    typeof resume.contact !== 'string' ||
    !Array.isArray(resume.sections) ||
    !resume.sections.every(validSection)
  ) {
    throw new Error('Invalid resume data.')
  }
  return resume
}

export function loadResume() {
  try {
    const saved = localStorage.getItem(storageKey)
    if (saved) return parseResume(saved)
  } catch {
    return sampleResume
  }
  return sampleResume
}

export function bulletLines(value) {
  return value.split(/\r?\n/).map((line) => line.trim().replace(/^(?:[•●▪]|[-*]\s)\s*/, '')).filter(Boolean)
}

export function visibleSections(resume) {
  return resume.sections.flatMap((section, sourceIndex) => {
    if (typeof section.text === 'string') return section.text.trim() ? [{ ...section, sourceIndex }] : []
    const entries = section.entries.filter((entry) => Object.keys(blankEntry).some((key) => entry[key].trim()))
    return entries.length ? [{ ...section, entries, sourceIndex }] : []
  })
}

export function skillLine(line) {
  const label = line.match(/^([\w /&+-]{1,32}:)(\s+.*)$/)
  return label ? [label[1], label[2]] : ['', line]
}

function webLink(value) {
  const bareDomain = /^(?:[\w-]+\.)+[a-z]{2,}(?:[/?#]\S*)?$/i
  const address = bareDomain.test(value) ? `https://${value}` : value
  if (!/^https?:\/\//i.test(address) || /[\s\\<>\u0000-\u001f\u007f]/.test(address)) return
  try {
    return new URL(address).href
  } catch {
    return
  }
}

function underlineTags(tokens) {
  const opened = []
  const paired = new Set()
  for (const [index, token] of tokens.entries()) {
    if (token.type !== 'html') continue
    if (token.raw === '<u>') opened.push(index)
    else if (token.raw === '</u>' && opened.length) {
      paired.add(opened.pop())
      paired.add(index)
    }
  }
  return paired
}

function styledParts(tokens, inherited = {}) {
  const parts = []
  const tags = underlineTags(tokens)
  let underlineDepth = 0
  for (const [index, token] of tokens.entries()) {
    if (tags.has(index)) {
      underlineDepth += token.raw === '<u>' ? 1 : -1
      continue
    }

    const style = underlineDepth ? { ...inherited, underline: true } : inherited
    const destination = token.type === 'link' && linkDestination(token.href)
    if (token.type === 'strong' || token.type === 'em') {
      const format = token.type === 'strong' ? 'bold' : 'italics'
      parts.push(...styledParts(token.tokens, { ...style, [format]: true }))
    } else if (destination && token.text.trim()) {
      parts.push(...styledParts(token.tokens, { ...style, ...destination, underline: true }))
    } else {
      const text = token.type === 'text' || token.type === 'escape' ? token.text : token.raw
      parts.push({ text, ...style })
    }
  }
  return parts
}

export function inlineParts(text) {
  return styledParts(Lexer.lexInline(text, { gfm: false }))
}

export function plainText(text) {
  return inlineParts(text).map((part) => part.text).join('')
}

export function wholeFieldLink(text) {
  const [token, ...rest] = Lexer.lexInline(text.trim(), { gfm: false })
  return token?.type === 'link' && !rest.length && linkDestination(token.href)
    ? { label: token.text, url: token.href }
    : null
}

const optionalLinkPrefix = /^(https:\/\/|mailto:|emailto:|tel:|phoneto:)/i

export function linkDestination(text) {
  const prefix = text.match(optionalLinkPrefix)?.[0].toLowerCase()
  const value = prefix ? text.slice(prefix.length).trim() : text
  if ((!prefix || prefix === 'mailto:' || prefix === 'emailto:') && /^[\w.+-]+@[\w.-]+\.\w+$/.test(value)) {
    return { link: `mailto:${value}`, optionalPrefix: prefix }
  }
  if ((!prefix || prefix === 'tel:' || prefix === 'phoneto:') && isPhoneNumber(value)) {
    return { link: `tel:${value.replace(/[^+\d]/g, '')}`, optionalPrefix: prefix }
  }
  const link = webLink(text)
  if (link) return { link, optionalPrefix: prefix && webLink(value) === link ? prefix : undefined }
}

export function contactParts(contact) {
  return contact.split(/[|\r\n]+/).map((value) => value.trim()).filter(Boolean)
    .flatMap((text, index) => {
      const destination = linkDestination(text)
      const parts = destination ? [{ text, ...destination }] : inlineParts(text)
      const formattedLink = !destination && !parts.some((part) => part.link)
        && linkDestination(parts.map((part) => part.text).join(''))
      return [
        ...(index ? [{ text: '  |  ' }] : []),
        ...(formattedLink ? parts.map((part) => ({ ...part, ...formattedLink })) : parts),
      ]
    })
}

export function isPhoneNumber(text) {
  return /^\+?[\d(). -]+$/.test(text) && text.replace(/\D/g, '').length >= 7
}

export function redundantLinkPrefixes(value, contact = false) {
  if (!/(?:https:\/\/|e?mailto:|tel:|phoneto:)/i.test(value)) return []
  const parts = contact ? contactParts(value) : value.split(/\r?\n/).flatMap(inlineParts)
  return [...new Set(parts.map((part) => part.optionalPrefix).filter(Boolean))]
}
