import pdfMake from 'pdfmake/build/pdfmake'
import regular from './fonts/Tinos-Regular.ttf?url'
import bold from './fonts/Tinos-Bold.ttf?url'
import italic from './fonts/Tinos-Italic.ttf?url'
import boldItalic from './fonts/Tinos-BoldItalic.ttf?url'
import { pdfDefinition } from './pdf-layout.js'
import { plainText } from './resume.js'

const absoluteUrl = (url) => new URL(url, location.href).href
const fonts = {
  normal: absoluteUrl(regular),
  bold: absoluteUrl(bold),
  italics: absoluteUrl(italic),
  bolditalics: absoluteUrl(boldItalic),
}
pdfMake.setUrlAccessPolicy((url) => Object.values(fonts).includes(url))
pdfMake.setUrlResourceCaching(true)
pdfMake.addFonts({ Tinos: fonts })

export function downloadPdf(resume) {
  const name = plainText(resume.name).replace(/[<>:"/\\|?*]/g, '').trim()
  return pdfMake.createPdf(pdfDefinition(resume)).download(name ? `${name} - Resume.pdf` : 'Resume.pdf')
}
