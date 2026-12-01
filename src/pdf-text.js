import { emptyResume, isPhoneNumber } from './resume.js'

const headings = new Map(Object.entries({
  education: 'Education',
  experience: 'Experience',
  'work experience': 'Experience',
  'professional experience': 'Experience',
  employment: 'Experience',
  projects: 'Projects',
  'personal projects': 'Projects',
  skills: 'Technical Skills',
  'technical skills': 'Technical Skills',
  summary: 'Summary',
  'professional summary': 'Summary',
  profile: 'Profile',
  certifications: 'Certifications',
  publications: 'Publications',
  awards: 'Awards',
  volunteering: 'Volunteering',
  'volunteer experience': 'Volunteer Experience',
  languages: 'Languages',
}))

function sectionName(line) {
  return headings.get(line.toLowerCase().replace(/:$/, ''))
}

export function extractLines(items) {
  const fragments = items
    .filter((item) => typeof item.str === 'string' && item.str.trim())
    .sort((a, b) => b.transform[5] - a.transform[5])

  const rows = []
  for (const item of fragments) {
    const y = item.transform[5]
    const row = rows.at(-1)
    if (row && Math.abs(row.y - y) <= 2.5) row.items.push(item)
    else rows.push({ y, items: [item] })
  }

  return rows.map(({ items: row }) => {
    row.sort((a, b) => a.transform[4] - b.transform[4])
    let line = ''
    let end
    for (const item of row) {
      const x = item.transform[4]
      if (end !== undefined && x - end > 1 && !/\s$/.test(line) && !/^\s/.test(item.str)) {
        line += x - end > 36 ? '    ' : ' '
      }
      line += item.str
      end = x + item.width
    }
    return line.trim()
  })
}

export function resumeFromLines(lines) {
  if (!lines.length) {
    throw new Error('This PDF has no selectable text. Scans need OCR before import.')
  }

  const resume = { name: '', contact: '', sections: [] }
  const body = [...lines]
  const isContact = (line) => /@|https?:\/\/|\b(?:github|linkedin)\.com|\|/.test(line) || isPhoneNumber(line)
  if (!sectionName(body[0]) && !isContact(body[0]) && /^\p{L}[\p{L}\p{M} .,'’\-]{0,89}$/u.test(body[0])) {
    resume.name = body.shift()
  }

  const contact = []
  while (body.length && isContact(body[0])) contact.push(body.shift())
  resume.contact = contact.join(' | ')

  let current
  for (const line of body) {
    const heading = sectionName(line)
    if (heading) {
      current = { name: heading, text: '' }
      resume.sections.push(current)
    } else {
      if (!current) {
        current = { name: 'Imported text', text: '' }
        resume.sections.push(current)
      }
      current.text += current.text ? `\n${line}` : line
    }
  }

  if (!resume.sections.length) resume.sections = emptyResume().sections
  return resume
}
