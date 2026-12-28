import { render, screen, fireEvent, cleanup, act } from '@testing-library/react'
import subsonic from '../subsonic'
import { ImmersivePlayer } from './ImmersivePlayer'
import { readPreferences } from './preferences'
import { normalizeLyrics, activeIndex } from './timeline'
import labels from '../i18n/en.json'

vi.mock('react-admin', () => ({
  useLocale: () => 'zh-Hans',
  useTranslate: () => (key) => key.split('.').reduce((v, k) => v[k], labels),
}))
vi.mock('../subsonic', () => ({
  default: { getCoverArtUrl: () => '/cover.png', getLyricsBySongId: vi.fn() },
}))
const lyrics = [
  {
    synced: true,
    line: [
      { start: 1000, value: 'First' },
      { start: 4000, value: 'Second' },
    ],
  },
]
function show(trackId = 'a', data = lyrics) {
  const audio = document.createElement('audio')
  audio.currentTime = 1.5
  const onClose = vi.fn()
  const stage = (id, sources) => (
    <ImmersivePlayer
      audio={audio}
      onClose={onClose}
      track={
        id && {
          trackId: id,
          song: {
            title: id,
            album: 'Record',
            albumId: 'record-1',
            artist: 'Artist',
            artistId: 'artist-1',
            lyrics: JSON.stringify(sources),
          },
        }
      }
    />
  )
  const view = render(stage(trackId, data))
  return { audio, onClose, view, stage }
}
afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.resetAllMocks()
})
it('orders timestamps, coalesces translations and does not activate a line during the intro', () => {
  const rows = normalizeLyrics([
    {
      synced: true,
      offset: 300,
      line: [
        { start: 5000, value: 'B' },
        { start: 1000, value: 'A' },
        { start: 1000, value: 'C' },
      ],
    },
  ])
  expect(rows).toEqual([
    { start: 700, text: 'A\nC' },
    { start: 4700, text: 'B' },
  ])
  expect(activeIndex(rows, 699)).toBe(-1)
  expect(activeIndex(rows, 4700)).toBe(1)
})
it('keeps a bilingual pair under one timestamp and lets either line seek', () => {
  const { audio } = show('pair', [
    {
      synced: true,
      line: [
        { start: 1000, value: 'Original ｜ 中文译文' },
        { start: 4000, value: 'Second|第二句' },
      ],
    },
  ])
  const original = screen.getByText('Original')
  const translation = screen.getByText('中文译文')
  expect(translation).toHaveClass('ol-translation')
  expect(translation.closest('button')).toBe(original.closest('button'))
  expect(translation.closest('button')).toHaveAttribute('aria-current', 'true')
  fireEvent.click(screen.getByText('第二句'))
  expect(audio.currentTime).toBe(4)
  fireEvent.timeUpdate(audio)
  expect(screen.getByText('Second').closest('button')).toHaveAttribute(
    'aria-current',
    'true',
  )
  fireEvent.click(original)
  expect(audio.currentTime).toBe(1)
})
it('formats untimed pairs while leaving ordinary separators and single lines intact', () => {
  show('plain', [
    {
      synced: false,
      line: [
        { value: 'Bonjour | 你好' },
        { value: 'A | B' },
        { value: '独白' },
        { value: '中文 ｜ 中文' },
      ],
    },
  ])
  expect(screen.getByText('你好')).toHaveClass('ol-translation')
  for (const text of ['A | B', '独白', '中文 ｜ 中文'])
    expect(screen.getByText(text).tagName).toBe('P')
})
it('seeks in the existing player, updates on time changes, pauses the animation, then closes on Escape', () => {
  const { audio, onClose } = show()
  expect(screen.getByText('First')).toHaveAttribute('aria-current', 'true')
  fireEvent.click(screen.getByText('Second'))
  expect(audio.currentTime).toBe(4)
  fireEvent.timeUpdate(audio)
  expect(screen.getByText('Second')).toHaveAttribute('aria-current', 'true')
  Object.defineProperty(audio, 'paused', { value: false, configurable: true })
  fireEvent.play(audio)
  expect(document.querySelector('.ol-turntable')).toHaveClass('ol-spinning')
  Object.defineProperty(audio, 'paused', { value: true })
  fireEvent.pause(audio)
  expect(document.querySelector('.ol-turntable')).not.toHaveClass('ol-spinning')
  fireEvent.keyDown(window, { key: 'Escape' })
  expect(onClose).toHaveBeenCalledOnce()
})
it('fits below the current app bar and only covers it in fullscreen', () => {
  const bar = document.createElement('header')
  bar.className = 'MuiAppBar-root'
  bar.getBoundingClientRect = () => ({ bottom: 56 })
  document.body.prepend(bar)
  Object.defineProperty(document, 'fullscreenElement', {
    configurable: true,
    writable: true,
    value: null,
  })
  try {
    show()
    const panel = screen.getByRole('region')
    expect(panel.style.top).toBe('56px')
    document.fullscreenElement = document.documentElement
    fireEvent(document, new Event('fullscreenchange'))
    expect(panel.style.top).toBe('0px')
    document.fullscreenElement = null
    fireEvent(document, new Event('fullscreenchange'))
    expect(panel.style.top).toBe('56px')
  } finally {
    delete document.fullscreenElement
    bar.remove()
  }
})
it('allows page-only expansion and Escape when native fullscreen is unavailable', () => {
  const { onClose } = show()
  const panel = screen.getByRole('region')
  const top = panel.style.top
  fireEvent.click(
    screen.getByRole('button', { name: labels.openlib.zh.expand }),
  )
  expect(panel.style.top).toBe('0px')
  fireEvent.keyDown(window, { key: 'Escape' })
  expect(panel.style.top).toBe(top)
  expect(onClose).not.toHaveBeenCalled()
})
it('hides fullscreen controls after 2500ms of inactivity and wakes from the external playback bar', () => {
  vi.useFakeTimers()
  try {
    show()
    const button = (key) =>
      screen.queryByRole('button', { name: labels.openlib.zh[key] })
    const advance = (ms) =>
      act(() => {
        vi.advanceTimersByTime(ms)
      })
    advance(3000)
    expect(button('expand')).toBeVisible()
    fireEvent.click(button('text'))
    fireEvent.click(button('expand'))
    advance(2499)
    expect(button('shrink')).toBeVisible()
    fireEvent.pointerMove(document.body)
    advance(2499)
    expect(button('shrink')).toBeVisible()
    advance(1)
    expect(button('shrink')).toBeNull()
    expect(screen.getByRole('region')).toHaveClass('ol-text')
    expect(screen.getByText('First')).toHaveAttribute('aria-current', 'true')
    fireEvent.pointerMove(window)
    expect(button('shrink')).toBeVisible()
    advance(2500)
    expect(button('shrink')).toBeNull()
    fireEvent.keyDown(window, { key: 'Escape' })
    advance(3000)
    expect(button('expand')).toBeVisible()
  } finally {
    vi.useRealTimers()
  }
})
it('keeps the song details with vinyl and synced lyrics and restores the chosen layout on Escape', () => {
  const { audio, onClose } = show()
  fireEvent.click(screen.getByText(labels.openlib.zh.text))
  fireEvent.click(screen.getByRole('button', { name: '沉浸模式' }))
  expect(screen.getByRole('heading', { name: 'a' })).toBeVisible()
  expect(screen.getByText('Artist')).toBeVisible()
  expect(screen.getByText('Record')).toBeVisible()
  expect(
    screen.getByRole('button', { name: labels.openlib.zh.exitFocus }),
  ).toHaveAttribute('aria-keyshortcuts', 'Escape')
  expect(
    screen.queryByRole('button', { name: labels.openlib.zh.adjust }),
  ).toBeNull()
  expect(document.querySelector('.ol-vinyl .ol-record img')).toBeInTheDocument()
  fireEvent.click(screen.getByText('Second'))
  expect(audio.currentTime).toBe(4)
  fireEvent.keyDown(window, { key: 'Escape' })
  expect(onClose).not.toHaveBeenCalled()
  expect(screen.getByRole('heading')).toBeVisible()
  expect(document.querySelector('.ol-record')).toBeNull()
  expect(readPreferences().mode).toBe('text')
})
it('toggles focus from artwork, title and background without changing the chosen layout', () => {
  const { onClose } = show()
  const panel = screen.getByRole('region')
  for (const [mode, target] of [
    ['vinyl', '.ol-record img'],
    ['square', '.ol-record img'],
    ['text', 'h1'],
    ['text', '.ol-content'],
  ]) {
    fireEvent.click(screen.getByText(labels.openlib.zh[mode]))
    fireEvent.doubleClick(panel.querySelector(target))
    expect(panel).toHaveClass('ol-focus', 'ol-vinyl')
    fireEvent.doubleClick(panel)
    expect(panel).not.toHaveClass('ol-focus')
    expect(panel).toHaveClass('ol-' + mode)
  }
  expect(onClose).not.toHaveBeenCalled()
})
it('keeps lyrics, links and settings independent from the fullscreen double click shortcut', () => {
  show()
  const panel = screen.getByRole('region')
  fireEvent.click(
    screen.getByRole('button', { name: labels.openlib.zh.expand }),
  )
  fireEvent.click(
    screen.getByRole('button', { name: labels.openlib.zh.adjust }),
  )
  for (const target of [
    '.ol-verse',
    '.ol-lines button',
    '.ol-meta a',
    '.ol-album svg',
    '.ol-prefs input',
    '.ol-switch button',
  ]) {
    fireEvent.doubleClick(panel.querySelector(target))
    expect(panel).toHaveClass('ol-full')
  }
  fireEvent.doubleClick(panel)
  expect(panel).toHaveClass('ol-focus')
  expect(panel.querySelector('.ol-prefs')).toBeNull()
  fireEvent.doubleClick(panel.querySelector('h1'))
  expect(panel).toHaveClass('ol-full')
})
it('links the artist in details and lets a double click on the plain credit exit focus', () => {
  const { onClose } = show()
  const artist = () => screen.getByText('Artist').closest('a')
  expect(artist()).toHaveAttribute('href', '#/artist/artist-1/show')
  fireEvent.doubleClick(artist())
  expect(screen.getByRole('region')).not.toHaveClass('ol-focus')
  fireEvent.click(screen.getByRole('button', { name: labels.openlib.zh.focus }))
  expect(artist()).toBeNull()
  fireEvent.doubleClick(screen.getByText('Artist'))
  expect(artist()).toBeVisible()
  expect(onClose).not.toHaveBeenCalled()
})
it('exits focus on double click outside the lyrics and preserves fullscreen', () => {
  const { onClose } = show()
  const panel = screen.getByRole('region')
  fireEvent.click(
    screen.getByRole('button', { name: labels.openlib.zh.expand }),
  )
  for (const target of ['.ol-record img', 'h1', '.ol-meta', '.ol-content']) {
    fireEvent.click(
      screen.getByRole('button', { name: labels.openlib.zh.focus }),
    )
    fireEvent.doubleClick(screen.getByText('First'))
    fireEvent.doubleClick(panel.querySelector('.ol-lines'))
    expect(panel).toHaveClass('ol-focus')
    fireEvent.doubleClick(panel.querySelector(target))
    expect(panel).toHaveClass('ol-full')
    expect(onClose).not.toHaveBeenCalled()
  }
})
it('makes the album a link in details but leaves it as text in focus mode', () => {
  const { onClose } = show()
  const album = () => screen.queryByRole('link', { name: '查看专辑 · Record' })
  expect(album()).toHaveAttribute('href', '#/album/record-1/show')
  fireEvent.click(screen.getByRole('button', { name: labels.openlib.zh.focus }))
  expect(album()).toBeNull()
  fireEvent.doubleClick(screen.getByText('Record'))
  expect(onClose).not.toHaveBeenCalled()
  expect(album()).toBeVisible()
})
it('shrinks the vinyl column before removing it on return to lyrics only', async () => {
  show()
  fireEvent.click(screen.getByText(labels.openlib.zh.text))
  fireEvent.click(screen.getByRole('button', { name: labels.openlib.zh.focus }))
  const content = document.querySelector('.ol-content')
  let finish
  content.getAnimations = () => [
    {
      transitionProperty: 'grid-template-columns',
      finished: new Promise((resolve) => {
        finish = resolve
      }),
    },
  ]
  fireEvent.keyDown(window, { key: 'Escape' })
  expect(document.querySelector('.ol-vinyl .ol-record')).toBeInTheDocument()
  await act(async () => finish())
  expect(document.querySelector('.ol-record')).toBeNull()
})
it('preserves the spinning record and the active lyric through both focus transitions', () => {
  const { audio } = show()
  Object.defineProperty(audio, 'paused', { value: false })
  fireEvent.play(audio)
  const disc = document.querySelector('.ol-vinyl .ol-spinning img')
  const current = screen.getByText('First')
  fireEvent.click(screen.getByRole('button', { name: labels.openlib.zh.focus }))
  expect(document.querySelector('.ol-focus.ol-vinyl .ol-spinning img')).toBe(
    disc,
  )
  expect(current).toHaveAttribute('aria-current', 'true')
  fireEvent.click(
    screen.getByRole('button', { name: labels.openlib.zh.exitFocus }),
  )
  expect(document.querySelector('.ol-vinyl .ol-spinning img')).toBe(disc)
  expect(screen.getByText('First')).toBe(current)
})
it('hides the exit hint until the next pointer interaction and returns to the previous fullscreen view', () => {
  vi.useFakeTimers()
  try {
    const { onClose } = show()
    fireEvent.click(
      screen.getByRole('button', { name: labels.openlib.zh.expand }),
    )
    fireEvent.click(screen.getByRole('button', { name: '沉浸模式' }))
    const exit = () => screen.queryByRole('button', { name: '退出沉浸模式' })
    expect(exit()).toBeVisible()
    act(() => {
      vi.advanceTimersByTime(3000)
    })
    expect(exit()).toBeNull()
    fireEvent.pointerMove(screen.getByRole('region'))
    expect(exit()).toBeVisible()
    expect(
      screen.queryByRole('button', { name: labels.openlib.zh.shrink }),
    ).toBeNull()
    expect(
      screen.queryByRole('button', { name: labels.openlib.zh.adjust }),
    ).toBeNull()
    act(() => {
      vi.advanceTimersByTime(3000)
    })
    expect(exit()).toBeNull()
    fireEvent.pointerDown(screen.getByRole('region'))
    fireEvent.click(exit())
    expect(
      screen.getByRole('button', { name: labels.openlib.zh.shrink }),
    ).toBeVisible()
    expect(onClose).not.toHaveBeenCalled()
    act(() => {
      vi.advanceTimersByTime(2500)
    })
    expect(
      screen.queryByRole('button', { name: labels.openlib.zh.shrink }),
    ).toBeNull()
    fireEvent.pointerMove(document.body)
    expect(
      screen.getByRole('button', { name: labels.openlib.zh.shrink }),
    ).toBeVisible()
    expect(exit()).toBeNull()
  } finally {
    vi.useRealTimers()
  }
})
it('keeps the panel until the slide ends and ignores an interrupted close', async () => {
  const { view, stage } = show()
  const panel = screen.getByRole('region')
  let finish
  panel.getAnimations = () => [
    {
      transitionProperty: 'transform',
      finished: new Promise((resolve) => {
        finish = resolve
      }),
    },
  ]
  view.rerender(stage(null))
  expect(panel).toBeInTheDocument()
  view.rerender(stage('a', lyrics))
  await act(async () => finish())
  expect(screen.getByRole('region')).toBe(panel)
  view.rerender(stage(null))
  await act(async () => finish())
  expect(panel).not.toBeInTheDocument()
  expect(document.body).not.toHaveClass('ol-listening')
})
it('closes immediately when there is no slide transition', () => {
  const { view, stage } = show()
  screen.getByRole('region').getAnimations = () => []
  view.rerender(stage(null))
  expect(screen.queryByRole('region')).toBeNull()
})
it('resizes lyrics with the viewport until a manual size is chosen and lets the listener resume auto sizing', () => {
  const resize = (width, height) => {
    vi.stubGlobal('innerWidth', width)
    vi.stubGlobal('innerHeight', height)
    fireEvent(window, new Event('resize'))
  }
  try {
    resize(1920, 945)
    show()
    const stage = screen.getByRole('region')
    const size = () => stage.style.getPropertyValue('--ol-size')
    expect(size()).toBe('26px')
    resize(3840, 2160)
    expect(size()).toBe('42px')
    fireEvent.click(
      screen.getByRole('button', { name: labels.openlib.zh.adjust }),
    )
    fireEvent.change(
      screen.getByRole('slider', { name: labels.openlib.zh.size }),
      {
        target: { value: '30' },
      },
    )
    resize(810, 600)
    expect(size()).toBe('30px')
    fireEvent.click(
      screen.getByRole('button', { name: labels.openlib.zh.autoSize }),
    )
    expect(size()).toBe('18px')
    expect(readPreferences().size).toBeNull()
  } finally {
    vi.unstubAllGlobals()
  }
})
it('auto sizes fullscreen lyrics independently of the saved window size and remembers both overrides', () => {
  vi.stubGlobal('innerWidth', 1920)
  vi.stubGlobal('innerHeight', 1080)
  const click = (key) =>
    fireEvent.click(
      screen.getByRole('button', { name: labels.openlib.zh[key] }),
    )
  const chooseSize = (value, key) => {
    click('adjust')
    fireEvent.change(
      screen.getByRole('slider', { name: labels.openlib.zh[key] }),
      {
        target: { value },
      },
    )
    click('close')
  }
  const size = () =>
    screen.getByRole('region').style.getPropertyValue('--ol-size')
  try {
    const { view } = show()
    chooseSize('23', 'size')
    click('expand')
    expect(size()).toBe('30px')
    vi.stubGlobal('innerHeight', 901)
    fireEvent(window, new Event('resize'))
    expect(size()).toBe('29px')
    vi.stubGlobal('innerHeight', 1080)
    fireEvent(window, new Event('resize'))
    chooseSize('32', 'fullscreenSize')
    click('shrink')
    expect(size()).toBe('23px')
    view.unmount()
    show()
    click('expand')
    expect(size()).toBe('32px')
    click('adjust')
    click('autoSize')
    expect(size()).toBe('30px')
    expect(readPreferences().size).toBe(23)
  } finally {
    vi.unstubAllGlobals()
  }
})
it('colors the player from the dominant visible cover hue and clears it on a missing cover', () => {
  const context = vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue({
      drawImage: vi.fn(),
      getImageData: () => ({
        data: new Uint8ClampedArray([
          0, 0, 255, 255, 220, 25, 25, 255, 255, 50, 50, 255, 0, 0, 255, 0, 0,
          0, 255, 0,
        ]),
      }),
    })
  try {
    const { view, stage } = show()
    const tint = (name) =>
      screen.getByRole('region').style.getPropertyValue(name)
    fireEvent.load(document.querySelector('.ol-record img'))
    expect(tint('--ol-tint')).toMatch(/^hsl\(0 /)
    expect(tint('--ol-accent')).toMatch(/^hsl\(240 /)
    view.rerender(stage('other', lyrics))
    fireEvent.error(document.querySelector('.ol-record img'))
    expect(tint('--ol-tint')).toBe('')
    expect(tint('--ol-accent')).toBe('')
  } finally {
    context.mockRestore()
  }
})
it('persists layout and text size, and closes settings independently', () => {
  const { onClose } = show()
  fireEvent.click(screen.getByText(labels.openlib.zh.text))
  expect(document.querySelector('.ol-record')).toBeNull()
  fireEvent.click(
    screen.getByRole('button', { name: labels.openlib.zh.adjust }),
  )
  fireEvent.change(screen.getAllByRole('slider')[0], {
    target: { value: '30' },
  })
  expect(readPreferences()).toMatchObject({ mode: 'text', size: 30 })
  const hiddenDialog = document.createElement('aside')
  hiddenDialog.setAttribute('role', 'dialog')
  hiddenDialog.hidden = true
  document.body.append(hiddenDialog)
  fireEvent.keyDown(window, { key: 'Escape' })
  hiddenDialog.remove()
  expect(onClose).not.toHaveBeenCalled()
  expect(screen.queryByRole('slider')).toBeNull()
})
it('aborts a pending lookup on song change and ignores its late response', async () => {
  let resolve
  subsonic.getLyricsBySongId
    .mockReturnValueOnce(
      new Promise((done) => {
        resolve = done
      }),
    )
    .mockResolvedValueOnce([])
  const { view, stage } = show('a', [])
  const signal = subsonic.getLyricsBySongId.mock.calls[0][1]
  view.rerender(stage('b', []))
  expect(signal.aborted).toBe(true)
  await act(async () => resolve(lyrics))
  expect(await screen.findByText(labels.openlib.zh.missing)).toBeInTheDocument()
  expect(screen.queryByText('First')).toBeNull()
})
it('loads missing queue metadata and supports untimed lyrics', async () => {
  subsonic.getLyricsBySongId.mockResolvedValue([
    { synced: false, line: [{ value: 'Plain text' }] },
  ])
  show('id', [])
  expect((await screen.findByText('Plain text')).tagName).toBe('P')
})
