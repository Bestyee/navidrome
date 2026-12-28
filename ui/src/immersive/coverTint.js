export function coverTint(image) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 32
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  let pixels
  try {
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data
  } catch {
    // A cross-origin cover may be visible but unreadable from a canvas.
    return
  }

  // Group similar hues so shadows and highlights vote for the same color.
  const weights = new Float32Array(24)
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i]
    const g = pixels[i + 1]
    const b = pixels[i + 2]
    const chroma = Math.max(r, g, b) - Math.min(r, g, b)
    if (chroma < 16 || pixels[i + 3] < 128) continue
    const angle = Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b)
    const bin = Math.round((angle * 12) / Math.PI)
    weights[(bin + 24) % 24] += chroma
  }
  const peak = Math.max(...weights)
  if (!peak) return
  const dominant = weights.indexOf(peak)
  // Skip neighboring hues so a single-color cover keeps a single glow.
  for (let i = -3; i <= 3; i++) weights[(dominant + i + 24) % 24] = 0
  const second = Math.max(...weights)
  return {
    primary: `hsl(${dominant * 15} 32% 24%)`,
    accent:
      second >= peak * 0.2
        ? `hsl(${weights.indexOf(second) * 15} 35% 23%)`
        : undefined,
  }
}
