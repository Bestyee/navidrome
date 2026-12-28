import { useLayoutEffect, useRef, useState } from 'react'
import { Menu, MenuItem } from '@material-ui/core'
import { RiAlbumLine, RiArrowRightSLine } from 'react-icons/ri'
import { useLabels } from './preferences'
import { trackArtists } from './credits'

function followLink(e, onNavigate) {
  // The destination may already be open beneath the player.
  if (e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey)
    onNavigate()
}

function TrackLink({ resource, id, name, onNavigate, children }) {
  const t = useLabels()
  const label = t(resource) + ' · ' + name
  return (
    <a
      className={'ol-' + resource + '-link'}
      href={'#/' + resource + '/' + encodeURIComponent(id) + '/show'}
      title={label}
      aria-label={label}
      onClick={(e) => followLink(e, onNavigate)}
    >
      {children}
    </a>
  )
}

export function AlbumLink({ song, onNavigate }) {
  if (!song.albumId || !onNavigate)
    return <span title={song.album}>{song.album}</span>
  return (
    <TrackLink
      resource="album"
      id={song.albumId}
      name={song.album}
      onNavigate={onNavigate}
    >
      <RiAlbumLine aria-hidden="true" />
      <span className="songAlbum">{song.album}</span>
      <RiArrowRightSLine aria-hidden="true" />
    </TrackLink>
  )
}

export function ArtistLinks({ song, onNavigate }) {
  const artists = trackArtists(song)
  let display = song.artist || ''
  let offset = 0
  for (const { name } of artists) {
    const index = name ? display.indexOf(name, offset) : -1
    if (index < 0) {
      display = artists.map(({ name }) => name).join(' • ')
      break
    }
    offset = index + name.length
  }
  if (!onNavigate) return display

  // Keep the credited spelling and separators, including “feat.” and “&”.
  const parts = []
  let start = 0
  for (const { id, name } of artists) {
    if (!id || !name) continue
    const index = display.indexOf(name, start)
    if (index < 0) continue
    parts.push(display.slice(start, index))
    parts.push(
      <TrackLink
        key={index}
        resource="artist"
        id={id}
        name={name}
        onNavigate={onNavigate}
      >
        {name}
      </TrackLink>,
    )
    start = index + name.length
  }
  parts.push(display.slice(start))
  return parts
}

export function CompactArtists({ song, onNavigate }) {
  const t = useLabels()
  const container = useRef(null)
  const text = useRef(null)
  const [overflow, setOverflow] = useState(false)
  const [anchor, setAnchor] = useState(null)
  useLayoutEffect(() => {
    const measure = () => {
      // Compare with the whole slot, including space taken by the menu button.
      const width = container.current.clientWidth
      const clipped = width > 0 && text.current.scrollWidth > width
      setOverflow(clipped)
      if (!clipped) setAnchor(null)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(container.current)
    return () => observer.disconnect()
  }, [song])

  return (
    <span ref={container} className="ol-credits">
      <span ref={text} className="songArtist" title={song.artist}>
        <ArtistLinks song={song} onNavigate={onNavigate} />
      </span>
      {overflow && (
        <>
          <button
            type="button"
            className="ol-more-artists"
            aria-label={t('allArtists')}
            title={t('allArtists')}
            aria-haspopup="menu"
            aria-expanded={!!anchor}
            onClick={(e) => setAnchor(e.currentTarget)}
          >
            …
          </button>
          <Menu
            open={!!anchor}
            anchorEl={anchor}
            onClose={() => setAnchor(null)}
            getContentAnchorEl={null}
            anchorOrigin={{ vertical: 'top', horizontal: 'left' }}
            transformOrigin={{ vertical: 'bottom', horizontal: 'left' }}
          >
            {trackArtists(song).map(({ id, name }, index) => (
              <MenuItem
                key={index}
                component="a"
                href={
                  id
                    ? '#/artist/' + encodeURIComponent(id) + '/show'
                    : undefined
                }
                disabled={!id}
                style={{ whiteSpace: 'normal', overflowWrap: 'anywhere' }}
                onClick={(e) => {
                  setAnchor(null)
                  followLink(e, onNavigate)
                }}
              >
                {name}
              </MenuItem>
            ))}
          </Menu>
        </>
      )}
    </span>
  )
}
