export const layoutFields = [
  {
    key: 'headerAlignment',
    label: 'Header alignment',
    defaultValue: 'center',
    options: [['left', 'Left'], ['center', 'Centre'], ['right', 'Right']],
  },
  {
    key: 'sectionHeadings',
    label: 'Section headings',
    options: [['ruled', 'With divider'], ['plain', 'Without divider']],
  },
  {
    key: 'spacing',
    label: 'Spacing',
    options: [['standard', 'Standard'], ['compact', 'Compact']],
  },
]

export const spacingPresets = {
  standard: { section: 11, entry: 5, bullets: 2 },
  compact: { section: 8, entry: 3, bullets: 1 },
}

export function getResumeLayout(resume) {
  return Object.fromEntries(layoutFields.map(({ key, options, defaultValue = options[0][0] }) => {
    const saved = resume.layout?.[key]
    return [key, options.some(([value]) => value === saved) ? saved : defaultValue]
  }))
}
