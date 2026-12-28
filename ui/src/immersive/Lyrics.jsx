import { useState, useRef, useEffect, useLayoutEffect, useMemo } from 'react'
import subsonic from '../subsonic'
import { normalizeLyrics, activeIndex } from './timeline'
import { useLabels } from './preferences'
import { RiMusic2Line, RiPlayCircleLine } from 'react-icons/ri'

export function Lyrics({ track, audio, prefs }) {
  const t = useLabels()
  const [retry, setRetry] = useState(0)
  const initial = useMemo(
    () => normalizeLyrics(track.song.lyrics),
    [track.song.lyrics],
  )
  const [lines, setLines] = useState(initial)
  const [status, setStatus] = useState(initial.length ? 'ready' : 'loading')
  const [index, setIndex] = useState(-1)
  const [manual, setManual] = useState(false)
  const scroll = useRef(null)
  const timer = useRef()
  useEffect(() => {
    if (initial.length) return
    const controller = new AbortController()
    setStatus('loading')
    subsonic
      .getLyricsBySongId(track.trackId, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return
        const rows = normalizeLyrics(data)
        setLines(rows)
        setStatus(rows.length ? 'ready' : 'missing')
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('error')
      })
    return () => controller.abort()
  }, [initial, track.trackId, retry])

  useEffect(() => {
    if (!audio || !lines.length) return
    const update = () =>
      setIndex(activeIndex(lines, audio.currentTime * 1000 + prefs.offset))
    const events = [
      'timeupdate',
      'seeked',
      'seeking',
      'loadedmetadata',
      'play',
      'pause',
    ]
    update()
    events.forEach((event) => audio.addEventListener(event, update))
    return () =>
      events.forEach((event) => audio.removeEventListener(event, update))
  }, [audio, lines, prefs.offset])
  useEffect(() => () => clearTimeout(timer.current), [])
  const synced = lines[0]?.start != null
  useLayoutEffect(() => {
    const el = scroll.current
    if (!el || manual || !synced) return
    const center = (animate) => {
      const row = el.children[Math.max(0, index)]
      if (row)
        el.scrollTo?.({
          top: row.offsetTop + (row.offsetHeight - el.clientHeight) / 2,
          behavior:
            animate &&
            prefs.motion &&
            !window.matchMedia('(prefers-reduced-motion: reduce)').matches
              ? 'smooth'
              : 'auto',
        })
    }
    center(true)
    if (!window.ResizeObserver) return
    let width = el.clientWidth,
      height = el.clientHeight
    const observer = new ResizeObserver(() => {
      if (width === el.clientWidth && height === el.clientHeight) return
      width = el.clientWidth
      height = el.clientHeight
      center(false)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [
    manual,
    index,
    synced,
    lines,
    prefs.font,
    prefs.size,
    prefs.mode,
    prefs.motion,
  ])

  function browse() {
    if (!synced) return
    setManual(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setManual(false), 4500)
  }
  function resume() {
    clearTimeout(timer.current)
    setManual(false)
  }
  const seek = (start) => {
    if (!audio) return
    audio.currentTime = Math.max(0, (start - prefs.offset) / 1000)
    resume()
  }
  if (status !== 'ready')
    return (
      <div className="ol-placeholder" role="status">
        <RiMusic2Line />
        {t(status)}
        {status === 'error' && (
          <button onClick={() => setRetry((n) => n + 1)}>{t('retry')}</button>
        )}
      </div>
    )
  return (
    <div className="ol-verse">
      <div
        className={'ol-lines' + (synced ? '' : ' ol-plain')}
        ref={scroll}
        onWheel={browse}
        onTouchStart={browse}
        onPointerDown={browse}
        onKeyDown={(e) => {
          if (
            ['PageUp', 'PageDown', 'ArrowDown', 'ArrowUp', 'Tab'].includes(
              e.key,
            )
          )
            browse()
        }}
      >
        {lines.map(({ start, text, translation }, i) => {
          const content = translation ? (
            <>
              <span>{text}</span>
              <span className="ol-translation">{translation}</span>
            </>
          ) : (
            text
          )
          return synced ? (
            <button
              type="button"
              key={start}
              aria-current={i === index ? 'true' : undefined}
              onClick={() => seek(start)}
            >
              {content}
            </button>
          ) : (
            <p key={i}>{content}</p>
          )
        })}
      </div>
      {manual && (
        <button className="ol-follow" onClick={resume}>
          <RiPlayCircleLine />
          {t('follow')}
        </button>
      )}
    </div>
  )
}
