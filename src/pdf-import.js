import { getDocument, GlobalWorkerOptions, PasswordResponses } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { parseResume, pdfDataKey } from './resume.js'
import { extractLines, resumeFromLines } from './pdf-text.js'

GlobalWorkerOptions.workerSrc = workerUrl

export async function importPdf(file) {
  const task = getDocument({ data: await file.arrayBuffer(), isEvalSupported: false })
  task.onPassword = (updatePassword) => updatePassword(new Error('Remove the PDF password before importing.'))

  try {
    const pdf = await task.promise
    const metadata = await pdf.getMetadata().catch(() => null)
    const saved = metadata?.info.Custom?.[pdfDataKey]
    if (typeof saved === 'string') {
      try {
        return { resume: parseResume(saved), restored: true }
      } catch {
        // A PDF editor can strip or alter metadata. Its text is still usable.
      }
    }

    const lines = []
    for (let number = 1; number <= pdf.numPages; number += 1) {
      const page = await pdf.getPage(number)
      lines.push(...extractLines((await page.getTextContent()).items))
      page.cleanup()
    }
    return { resume: resumeFromLines(lines), restored: false }
  } catch (error) {
    if (error.code === PasswordResponses.NEED_PASSWORD || error.name === 'PasswordException') {
      throw new Error('Remove the PDF password before importing.')
    }
    if (error.name === 'InvalidPDFException') throw new Error('This file could not be read as a PDF.')
    throw error
  } finally {
    await task.destroy()
  }
}
