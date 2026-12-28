function lyricRow(start, text) {
  const parts = text.split(/(?:[｜|]|\r?\n)/)
  if (
    parts.length === 2 &&
    /(?!\p{Script=Han})\p{L}/u.test(parts[0]) &&
    /\p{Script=Han}/u.test(parts[1])
  ) {
    return { start, text: parts[0].trim(), translation: parts[1].trim() }
  }
  return { start, text }
}

export function normalizeLyrics(data) {
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data)
    } catch {
      return []
    }
  }
  if (!Array.isArray(data)) return []
  const sources = data.filter(
    (source) =>
      Array.isArray(source?.line) && source.line.some((l) => l?.value?.trim()),
  )
  const source = sources.find((s) => s.synced) || sources[0]
  if (!source) return []
  const lines = source.line.filter((l) => l?.value?.trim())
  if (!source.synced) return lines.map((l) => lyricRow(null, l.value))
  const groups = new Map()
  for (const line of lines) {
    if (!Number.isFinite(line.start)) continue
    const start = Math.max(0, line.start - (Number(source.offset) || 0))
    if (!groups.has(start)) groups.set(start, new Set())
    groups.get(start).add(line.value.trim())
  }
  return [...groups]
    .sort(([a], [b]) => a - b)
    .map(([start, text]) => lyricRow(start, [...text].join('\n')))
}

export function activeIndex(lines, ms) {
  if (lines[0]?.start == null) return -1
  let lo = 0,
    hi = lines.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (lines[mid].start <= ms) lo = mid + 1
    else hi = mid
  }
  return lo - 1
}
