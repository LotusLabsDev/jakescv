import { useLayoutEffect, useRef, useState } from 'react'

const pageWidth = 816
const pageHeight = 1056
const minZoom = 10
const maxZoom = 250

export function usePreviewViewport(resume, mobileView) {
  const viewport = useRef(null)
  const pendingScroll = useRef(null)
  const [size, setSize] = useState(null)
  const [zoom, setZoom] = useState('width')
  const [follow, setFollow] = useState(true)
  const [target, setTarget] = useState(null)
  const widthScale = size ? Math.min(size.width / pageWidth, maxZoom / 100) : 1
  const fitScale = size ? Math.min(widthScale, size.height / pageHeight) : 1
  const scale = zoom === 'fit' ? fitScale : zoom === 'width' ? widthScale : zoom / 100
  const paperWidth = Math.max(1, Math.floor(pageWidth * scale))
  const percent = Math.round(scale * 100)

  useLayoutEffect(() => {
    const pane = viewport.current
    const observer = new ResizeObserver(([{ contentRect: { width, height } }]) => {
      if (width > 0 && height > 0) setSize({ width, height })
    })
    const clearPendingScroll = () => { pendingScroll.current = null }
    observer.observe(pane)
    pane.addEventListener('scrollend', clearPendingScroll)
    return () => {
      observer.disconnect()
      pane.removeEventListener('scrollend', clearPendingScroll)
    }
  }, [])

  useLayoutEffect(() => {
    const pane = viewport.current
    if (!follow || zoom === 'fit' || !target || !pane.clientHeight) return

    const find = (id) => pane.querySelector(`[data-preview-anchor="${id}"]`)
    const anchor = find(target) ?? find(target.split('-entry-')[0])
    if (!anchor) return

    const { top, height } = anchor.getBoundingClientRect()
    const entryCenter = top - pane.getBoundingClientRect().top + height / 2
    const destination = Math.round(pane.scrollTop + entryCenter - pane.clientHeight / 2)
    const next = Math.max(0, Math.min(destination, pane.scrollHeight - pane.clientHeight))
    const now = performance.now()
    const pending = pendingScroll.current
    const animating = pending && now - pending.started < 750
    if (animating ? pending.top === next : pane.scrollTop === next) return

    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    pendingScroll.current = smooth && pane.scrollTop !== next ? { top: next, started: now } : null
    pane.scrollTo({ top: next, behavior: smooth ? 'smooth' : 'instant' })
  }, [follow, mobileView, resume, size, target, zoom])

  function trackTarget(next) {
    if (next === target) return
    setTarget(next)
    if (follow && next) setZoom('width')
  }

  function toggleFollow() {
    if (follow) {
      const pane = viewport.current
      pendingScroll.current = null
      pane.scrollTo({ top: pane.scrollTop, behavior: 'instant' })
    } else {
      setZoom('width')
    }
    setFollow(!follow)
  }

  return {
    viewport,
    paperWidth,
    percent,
    follow,
    trackTarget,
    toggleFollow,
    fitting: zoom === 'fit',
    fit: () => {
      pendingScroll.current = null
      viewport.current.scrollTo({ top: 0, left: 0, behavior: 'instant' })
      setZoom('fit')
    },
    canZoomOut: percent > minZoom,
    canZoomIn: percent < maxZoom,
    changeZoom: (step) => setZoom(Math.min(maxZoom, Math.max(minZoom, percent + step))),
  }
}
