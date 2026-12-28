import { useState, useEffect, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import {
  RiArrowDownSLine,
  RiMoonClearLine,
  RiCollapseDiagonalLine,
  RiEqualizerLine,
  RiFullscreenLine,
  RiFullscreenExitLine,
  RiCloseLine,
  RiCheckLine,
  RiMusic2Line,
} from 'react-icons/ri'
import subsonic from '../subsonic'
import { Lyrics } from './Lyrics'
import { coverTint } from './coverTint'
import { AlbumLink, ArtistLinks } from './TrackLinks'
import {
  readPreferences,
  savePreferences,
  fonts,
  layouts,
  defaults,
  useLabels,
} from './preferences'
import './player.css'

function Icon({ label, icon: IconComponent, ...props }) {
  return (
    <button type="button" title={label} aria-label={label} {...props}>
      <IconComponent />
    </button>
  )
}

function viewportLyricSize(full) {
  const { innerHeight: height, innerWidth: width } = window
  const base = Math.min(height * 0.028, width * 0.023)
  const size = full
    ? Math.max(base, Math.min(width * 0.015, height * 0.032))
    : base
  return Math.max(18, Math.min(42, Math.round(size)))
}

function useLyricSize(size, full) {
  const [autoSize, setAutoSize] = useState(() => viewportLyricSize(full))
  useLayoutEffect(() => {
    if (size != null) return
    const resize = () => setAutoSize(viewportLyricSize(full))
    resize()
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [size, full])
  return size ?? autoSize
}

function Settings({ prefs, size, sizeKey, change, close }) {
  const t = useLabels()
  const autoSize = prefs[sizeKey] == null
  const field = (key) => ({
    value: prefs[key],
    onChange: (e) => change({ [key]: e.target.value }),
  })
  return (
    <aside className="ol-prefs" aria-label={t('adjust')}>
      <div>
        <strong>{t('adjust')}</strong>
        <Icon icon={RiCloseLine} label={t('close')} onClick={close} />
      </div>
      <label>
        {t('font')}
        <select {...field('font')}>
          {Object.keys(fonts).map((key) => (
            <option value={key} key={key}>
              {t(key)}
            </option>
          ))}
        </select>
      </label>
      <div>
        <label htmlFor="ol-size">{t(sizeKey)}</label>
        <output htmlFor="ol-size">{size} px</output>
        <button
          type="button"
          className="ol-auto-size"
          aria-pressed={autoSize}
          onClick={() => change({ [sizeKey]: autoSize ? size : null })}
        >
          {t('autoSize')}
        </button>
        <input
          id="ol-size"
          type="range"
          min="16"
          max="42"
          value={size}
          onChange={(e) => change({ [sizeKey]: e.target.valueAsNumber })}
        />
      </div>
      <label>
        {t('color')}
        <input type="color" {...field('color')} />
      </label>
      <label>
        {t('motion')}
        <input
          type="checkbox"
          checked={prefs.motion}
          onChange={(e) => change({ motion: e.target.checked })}
        />
      </label>
      <label>
        {t('offset')}
        <output>{prefs.offset}</output>
        <input
          type="range"
          min="-3000"
          max="3000"
          step="100"
          value={prefs.offset}
          onChange={(e) => change({ offset: e.target.valueAsNumber })}
        />
      </label>
      <button type="button" onClick={() => change(defaults)}>
        {t('reset')}
      </button>
    </aside>
  )
}

function Artwork({ track, playing, hidden, onTint }) {
  const [failed, setFailed] = useState(false)
  const src = track.song.album
    ? subsonic.getCoverArtUrl({ ...track.song, id: track.trackId }, 900)
    : track.cover
  const cover = !failed && src && (
    <img
      hidden={hidden}
      draggable="false"
      src={src}
      alt=""
      onLoad={(e) => onTint(coverTint(e.currentTarget))}
      onError={() => {
        setFailed(true)
        onTint(undefined)
      }}
    />
  )
  if (hidden) return cover || null
  return (
    <div
      className={'ol-turntable' + (playing ? ' ol-spinning' : '')}
      aria-hidden="true"
    >
      <div className="ol-record">{cover || <RiMusic2Line />}</div>
      <svg className="ol-arm" viewBox="0 0 280 112" fill="none">
        <defs>
          <linearGradient id="ol-steel" x2="0" y2="1">
            <stop stopColor="#fffcf4" />
            <stop offset=".5" stopColor="#b6bac2" />
            <stop offset="1" stopColor="#757782" />
          </linearGradient>
        </defs>
        <circle cx="27" cy="27" r="25" fill="#1c1d23" stroke="#ffffff30" />
        <path
          d="M27 27 L124 27 Q143 27 158 39 L230 92"
          stroke="#080812"
          strokeWidth="15"
        />
        <path
          d="M27 27 L124 27 Q143 27 158 39 L230 92"
          stroke="url(#ol-steel)"
          strokeWidth="10"
        />
        <circle cx="27" cy="27" r="17" fill="url(#ol-steel)" />
        <circle cx="27" cy="27" r="7" fill="#6c7079" />
        <g transform="translate(216 82) rotate(36)">
          <rect
            x="-19"
            y="-8"
            width="51"
            height="16"
            rx="4"
            fill="url(#ol-steel)"
          />
          <rect x="9" y="-13" width="27" height="26" rx="4" fill="#e3dfd5" />
          <path d="M27 -9v18" stroke="#958675" strokeWidth="3" />
        </g>
      </svg>
    </div>
  )
}

function useRetainedUntilExit(value, element, property) {
  const [retained, setRetained] = useState(value)
  useLayoutEffect(() => {
    if (value) {
      setRetained(value)
      return
    }
    // Reduced motion and an immediate reversal may produce no transition.
    const transition = element.current
      ?.getAnimations?.()
      .find((animation) => animation.transitionProperty === property)
    if (!transition) {
      setRetained(null)
      return
    }
    let closing = true
    const finish = () => {
      if (closing) setRetained(null)
    }
    transition.finished.then(finish, finish)
    return () => {
      closing = false
    }
  }, [value, element, property])
  return value || retained
}

export function ImmersivePlayer({ track, ...props }) {
  const panel = useRef(null)
  const current = useRetainedUntilExit(track, panel, 'transform')
  if (!current) return null
  return (
    <PlayerDetails {...props} track={current} panel={panel} closing={!track} />
  )
}

function usePlayerIdle(mode, panel) {
  const [idleMode, setIdleMode] = useState(null)
  useLayoutEffect(() => {
    setIdleMode(null)
    if (!mode) return
    const stage = panel.current
    if (mode === 'focus') stage.focus({ preventScroll: true })
    let timer
    const hide = () => {
      if (
        document.activeElement?.closest(
          '.ol-stage header, .ol-exit-focus, .ol-prefs, .music-player-panel, .audio-lists-panel',
        )
      )
        stage.focus({ preventScroll: true })
      setIdleMode(mode)
    }
    const reveal = () => {
      setIdleMode(null)
      clearTimeout(timer)
      timer = setTimeout(hide, 2500)
    }
    const keyboard = (e) => {
      if (e.key === 'Tab') reveal()
    }
    // The playback bar lives outside the details portal.
    reveal()
    window.addEventListener('pointermove', reveal, true)
    window.addEventListener('pointerdown', reveal, true)
    window.addEventListener('keydown', keyboard, true)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('pointermove', reveal, true)
      window.removeEventListener('pointerdown', reveal, true)
      window.removeEventListener('keydown', keyboard, true)
    }
  }, [mode, panel])
  return Boolean(mode && idleMode === mode)
}

function FocusExit({ visible, onExit }) {
  const t = useLabels()
  return (
    <button
      className="ol-exit-focus"
      type="button"
      aria-label={t('exitFocus')}
      aria-keyshortcuts="Escape"
      title={t('exitFocus') + ' (Esc)'}
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      onClick={onExit}
    >
      <RiCollapseDiagonalLine />
    </button>
  )
}

function PlayerDetails({ audio, track, onClose, panel, closing }) {
  const t = useLabels()
  const [prefs, setPrefs] = useState(readPreferences)
  const [palette, setPalette] = useState(null)
  const tint = palette?.id === track.trackId ? palette?.colors : null
  const [playing, setPlaying] = useState(false)
  const [settings, setSettings] = useState(false)
  const [focused, setFocused] = useState(false)
  const layout = focused ? 'vinyl' : prefs.mode
  const content = useRef(null)
  const artwork = useRetainedUntilExit(
    layout === 'text' ? null : layout,
    content,
    'grid-template-columns',
  )
  const focusButton = useRef(null)
  const [full, setFull] = useState(Boolean(document.fullscreenElement))
  const sizeKey = full ? 'fullscreenSize' : 'size'
  const size = useLyricSize(prefs[sizeKey], full)
  const idle = usePlayerIdle(
    focused ? 'focus' : full ? 'fullscreen' : null,
    panel,
  )
  const hideControls = focused || idle
  const [appBarBottom, setAppBarBottom] = useState(48)
  const ownsFull = useRef(false)
  const back = useRef()
  const { song } = track
  const onNavigate = focused ? undefined : onClose
  const toggleFocus = () => {
    setSettings(false)
    setFocused((active) => !active)
  }
  const change = (patch) => {
    const next = { ...prefs, ...patch }
    setPrefs(next)
    savePreferences(next)
  }
  useEffect(() => {
    if (!audio) return
    const sync = () => setPlaying(!audio.paused && !audio.ended)
    sync()
    const events = ['play', 'pause', 'playing', 'ended', 'emptied']
    events.forEach((name) => audio.addEventListener(name, sync))
    return () => events.forEach((name) => audio.removeEventListener(name, sync))
  }, [audio])
  useLayoutEffect(() => {
    const bar = document.querySelector('header.MuiAppBar-root')
    if (!bar) return
    const measure = () => setAppBarBottom(bar.getBoundingClientRect().bottom)
    measure()
    if (!window.ResizeObserver) return
    const observer = new ResizeObserver(measure)
    observer.observe(bar)
    return () => observer.disconnect()
  }, [])
  useLayoutEffect(() => {
    const last = document.activeElement
    document.body.classList.add('ol-listening')
    back.current?.focus({ preventScroll: true })
    const sync = () => setFull(Boolean(document.fullscreenElement))
    window.addEventListener('hashchange', onClose)
    document.addEventListener('fullscreenchange', sync)
    return () => {
      document.body.classList.remove('ol-listening')
      window.removeEventListener('hashchange', onClose)
      document.removeEventListener('fullscreenchange', sync)
      if (ownsFull.current && document.fullscreenElement)
        document.exitFullscreen().catch(() => {})
      last?.focus?.({ preventScroll: true })
    }
  }, [onClose])
  useEffect(() => {
    const key = (e) => {
      if (
        e.key !== 'Escape' ||
        e.target.closest?.('[role="dialog"],[role="listbox"],[role="menu"]')
      )
        return
      if (focused) {
        e.stopPropagation()
        setFocused(false)
      } else if (settings) setSettings(false)
      else if (full && !document.fullscreenElement) setFull(false)
      else onClose()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [settings, full, onClose, focused])
  useLayoutEffect(() => {
    if (!focused && document.activeElement === panel.current) {
      focusButton.current?.focus({ preventScroll: true })
    }
  }, [focused, panel])
  const toggleFull = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {})
      return
    }
    // Embedded browsers can advertise fullscreen but ignore the request.
    setFull(!full)
    if (!full && document.fullscreenEnabled) {
      ownsFull.current = true
      document.documentElement.requestFullscreen().catch(() => {
        ownsFull.current = false
      })
    }
  }
  return createPortal(
    <section
      ref={panel}
      data-closing={closing || undefined}
      className={
        'ol-stage' +
        (artwork ? ' ol-' + artwork : '') +
        (layout === 'text' ? ' ol-text' : '') +
        (focused ? ' ol-focus' : full ? ' ol-full' : '') +
        (idle ? ' ol-idle' : '') +
        (prefs.motion ? '' : ' ol-still')
      }
      tabIndex={-1}
      aria-label={focused ? t('focus') : t('title')}
      style={{
        top: focused || full ? 0 : appBarBottom,
        '--ol-size': size + 'px',
        '--ol-tint': tint?.primary,
        '--ol-accent': tint?.accent,
        '--ol-color': prefs.color,
        '--ol-font': fonts[prefs.font],
      }}
      onPointerDown={(e) => {
        if (!e.target.closest('.ol-prefs,.ol-adjust')) setSettings(false)
      }}
      onDoubleClick={(e) => {
        if (
          e.target.closest(
            'a, button, .ol-verse, .ol-placeholder, .ol-prefs, .ol-switch',
          )
        )
          return
        toggleFocus()
      }}
    >
      {focused && (
        <FocusExit visible={!idle} onExit={() => setFocused(false)} />
      )}
      <header aria-hidden={hideControls} inert={hideControls ? '' : undefined}>
        <button
          className="ol-back"
          type="button"
          ref={back}
          onClick={onClose}
          aria-label={t('collapse')}
          title={t('collapse') + ' (Esc)'}
        >
          <RiArrowDownSLine />
        </button>
        <div className="ol-switch" role="group" aria-label={t('mode')}>
          {layouts.map((mode) => (
            <button
              key={mode}
              type="button"
              aria-pressed={prefs.mode === mode}
              onClick={() => change({ mode })}
            >
              {prefs.mode === mode && <RiCheckLine />}
              {t(mode)}
            </button>
          ))}
        </div>
        <div className="ol-actions">
          <button
            ref={focusButton}
            className="ol-enter-focus"
            type="button"
            onClick={toggleFocus}
          >
            <RiMoonClearLine />
            {t('focus')}
          </button>
          <Icon
            className="ol-adjust"
            icon={RiEqualizerLine}
            label={t('adjust')}
            aria-expanded={settings}
            onClick={() => setSettings(!settings)}
          />
          <Icon
            icon={full ? RiFullscreenExitLine : RiFullscreenLine}
            label={t(full ? 'shrink' : 'expand')}
            onClick={toggleFull}
          />
        </div>
      </header>
      {settings && (
        <Settings
          prefs={prefs}
          size={size}
          sizeKey={sizeKey}
          change={change}
          close={() => setSettings(false)}
        />
      )}
      <div className="ol-content" ref={content}>
        <Artwork
          key={track.trackId}
          track={track}
          playing={playing}
          hidden={!artwork}
          onTint={(colors) => setPalette({ id: track.trackId, colors })}
        />
        <div className="ol-info">
          <div className="ol-meta">
            <h1 title={song.title}>{song.title}</h1>
            <div className="ol-artist" title={song.artist}>
              <ArtistLinks song={song} onNavigate={onNavigate} />
            </div>
            {song.album && (
              <div className="ol-album">
                <AlbumLink song={song} onNavigate={onNavigate} />
              </div>
            )}
          </div>
          <Lyrics
            key={track.trackId}
            track={track}
            audio={audio}
            prefs={{ ...prefs, size }}
          />
        </div>
      </div>
    </section>,
    document.body,
  )
}
