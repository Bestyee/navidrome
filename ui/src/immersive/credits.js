export function trackArtists(song) {
  return song.participants?.artist?.length
    ? song.participants.artist
    : [{ id: song.artistId, name: song.artist }]
}

function available({ ids, data }) {
  return Array.from(new Set(ids)).filter((id) => data[id] && !data[id].missing)
}

export function groupWorks(artistId, tracks, releases) {
  // Navidrome's artists_id includes album credits even on unrelated tracks.
  const songs = available(tracks).filter((id) =>
    trackArtists(tracks.data[id]).some((artist) => artist.id === artistId),
  )
  const featured = new Set(songs.map((id) => tracks.data[id].albumId))
  const albums = []
  const appearances = []
  for (const id of available(releases)) {
    const album = releases.data[id]
    const artists = album.participants?.albumartist
    const own = artists?.length
      ? artists.some((artist) => artist.id === artistId)
      : album.albumArtistId === artistId
    if (own) albums.push(id)
    else if (featured.has(id)) appearances.push(id)
  }
  return Object.fromEntries(
    Object.entries({ songs, albums, appearances }).filter(
      ([, ids]) => ids.length,
    ),
  )
}
