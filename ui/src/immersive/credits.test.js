import { expect, it } from 'vitest'
import { groupWorks } from './credits'

const list = (...items) => ({
  ids: items.map((item) => item.id),
  data: Object.fromEntries(items.map((item) => [item.id, item])),
})

it('separates track and album credits by ID, even on a shared release', () => {
  const guest = { id: 'guest', name: 'Alex' }
  const other = { id: 'other', name: 'Alex' }
  const songs = list(
    { id: 'duet', albumId: 'shared', participants: { artist: [other, guest] } },
    {
      id: 'unrelated',
      albumId: 'mine',
      artistId: 'guest',
      participants: { artist: [other] },
    },
    { id: 'solo', albumId: 'mine', artistId: 'guest' },
    { id: 'missing', albumId: 'absent', artistId: 'guest', missing: true },
    { id: 'duet', albumId: 'shared', participants: { artist: [other, guest] } },
  )
  const albums = list(
    { id: 'shared', participants: { albumartist: [other] } },
    { id: 'mine', participants: { albumartist: [other, guest] } },
    { id: 'another', albumArtistId: 'guest' },
    { id: 'absent', albumArtistId: 'other' },
  )
  expect(groupWorks('guest', songs, albums)).toEqual({
    songs: ['duet', 'solo'],
    albums: ['mine', 'another'],
    appearances: ['shared'],
  })
})

it('shows only nonempty categories and never treats a guest as the album owner', () => {
  const songs = list({ id: 'one', artistId: 'artist', albumId: 'ost' })
  const albums = list({ id: 'ost', albumArtistId: 'studio' })
  expect(groupWorks('artist', songs, albums)).toEqual({
    songs: ['one'],
    appearances: ['ost'],
  })
  expect(groupWorks('studio', songs, albums)).toEqual({ albums: ['ost'] })
  expect(groupWorks('unknown', songs, albums)).toEqual({})
})
