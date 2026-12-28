import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { useMediaQuery } from '@material-ui/core'
import AudioTitle from './AudioTitle'

vi.mock('@material-ui/core', async () => {
  const actual = await import('@material-ui/core')
  return {
    ...actual,
    useMediaQuery: vi.fn(),
  }
})

vi.mock('react-router-dom', () => ({
  // eslint-disable-next-line react/display-name
  Link: React.forwardRef(({ to, children, ...props }, ref) => (
    <a href={to} ref={ref} {...props}>
      {children}
    </a>
  )),
}))

vi.mock('react-dnd', () => ({
  useDrag: vi.fn(() => [null, () => {}]),
}))

describe('<AudioTitle />', () => {
  const baseSong = {
    id: 'song-1',
    albumId: 'album-1',
    playlistId: 'playlist-1',
    title: 'Test Song',
    artist: 'Artist',
    album: 'Album',
    year: '2020',
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('links to playlist when playlistId is provided', () => {
    const audioInfo = { trackId: 'track-1', song: baseSong }
    render(<AudioTitle audioInfo={audioInfo} gainInfo={{}} isMobile={false} />)
    const link = screen.getByRole('link')
    expect(link.getAttribute('href')).toBe('/playlist/playlist-1/show')
  })

  it('falls back to album link when no playlistId', () => {
    const audioInfo = {
      trackId: 'track-1',
      song: { ...baseSong, playlistId: undefined },
    }
    render(<AudioTitle audioInfo={audioInfo} gainInfo={{}} isMobile={false} />)
    const link = screen.getByRole('link')
    expect(link.getAttribute('href')).toBe('/album/album-1/show')
  })

  it('separates album navigation from opening details for a song in a playlist', () => {
    useMediaQuery.mockReturnValue(true)
    const audioInfo = { trackId: 'track-1', song: baseSong }
    const onOpen = vi.fn(() => true)
    const onAlbum = vi.fn()
    render(
      <AudioTitle
        audioInfo={audioInfo}
        isMobile={false}
        onOpen={onOpen}
        onNavigate={onAlbum}
      />,
    )
    const album = screen.getByText('Album').closest('a')
    expect(album).toHaveAttribute('href', '#/album/album-1/show')
    fireEvent.click(screen.getByText('Test Song'))
    expect(onOpen).toHaveBeenCalledWith(audioInfo)
    expect(onAlbum).not.toHaveBeenCalled()
    album.addEventListener('click', (e) => e.preventDefault())
    fireEvent.click(album, { ctrlKey: true })
    expect(onAlbum).not.toHaveBeenCalled()
    fireEvent.click(album)
    expect(onAlbum).toHaveBeenCalledOnce()
    expect(onOpen).toHaveBeenCalledOnce()
  })

  it('links each credited artist separately even without an album', () => {
    useMediaQuery.mockReturnValue(true)
    const song = {
      ...baseSong,
      album: '',
      albumId: undefined,
      artist: 'Alice feat. Bob',
      participants: {
        artist: [
          { id: 'a', name: 'Alice' },
          { id: 'b', name: 'Bob' },
        ],
      },
    }
    const onOpen = vi.fn()
    const onNavigate = vi.fn()
    render(
      <AudioTitle
        audioInfo={{ song }}
        onOpen={onOpen}
        onNavigate={onNavigate}
      />,
    )
    const first = screen.getByText('Alice')
    const second = screen.getByText('Bob')
    expect(first).toHaveAttribute('href', '#/artist/a/show')
    expect(second).toHaveAttribute('href', '#/artist/b/show')
    expect(first.parentElement).toHaveTextContent(song.artist)
    second.addEventListener('click', (e) => e.preventDefault())
    fireEvent.click(second, { ctrlKey: true })
    expect(onNavigate).not.toHaveBeenCalled()
    fireEvent.click(second)
    expect(onNavigate).toHaveBeenCalledOnce()
    expect(onOpen).not.toHaveBeenCalled()
  })

  it('keeps all five artist links when the display tag only names the lead', () => {
    useMediaQuery.mockReturnValue(true)
    const artists = ['Lead', 'Guest A', 'Guest B', 'Guest C', 'Guest D'].map(
      (name, i) => ({ id: 'artist-' + i, name }),
    )
    const song = {
      ...baseSong,
      artist: 'Lead',
      participants: { artist: artists },
    }
    render(<AudioTitle audioInfo={{ song }} onNavigate={vi.fn()} />)
    for (const { name, id } of artists) {
      expect(screen.getByText(name)).toHaveAttribute(
        'href',
        '#/artist/' + id + '/show',
      )
    }
    expect(
      screen.queryByRole('button', { name: 'openlib.en.allArtists' }),
    ).toBeNull()
  })

  it('offers every artist in a menu when the credits overflow', () => {
    useMediaQuery.mockReturnValue(true)
    const width = vi
      .spyOn(HTMLElement.prototype, 'scrollWidth', 'get')
      .mockReturnValue(500)
    const client = vi
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockReturnValue(120)
    const song = {
      ...baseSong,
      artist: 'Alice • Bob',
      participants: {
        artist: [
          { id: 'a', name: 'Alice' },
          { id: 'b', name: 'Bob' },
        ],
      },
    }
    const onNavigate = vi.fn()
    try {
      render(<AudioTitle audioInfo={{ song }} onNavigate={onNavigate} />)
      fireEvent.click(
        screen.getByRole('button', { name: 'openlib.en.allArtists' }),
      )
      const bob = screen.getByRole('menuitem', { name: 'Bob' })
      expect(bob).toHaveAttribute('href', '#/artist/b/show')
      bob.addEventListener('click', (e) => e.preventDefault())
      fireEvent.click(bob)
      expect(onNavigate).toHaveBeenCalledOnce()
    } finally {
      width.mockRestore()
      client.mockRestore()
    }
  })

  it('shows sample rate and bit depth for lossless songs', () => {
    useMediaQuery.mockReturnValue(true)
    const audioInfo = {
      trackId: 'track-1',
      song: { ...baseSong, suffix: 'flac', sampleRate: 96000, bitDepth: 24 },
    }
    render(<AudioTitle audioInfo={audioInfo} gainInfo={{}} isMobile={false} />)
    expect(screen.getByText('FLAC 96/24')).toBeInTheDocument()
  })
})
