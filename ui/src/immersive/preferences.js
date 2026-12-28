import { useLocale, useTranslate } from 'react-admin'

export const layouts = ['vinyl', 'square', 'text']
export const fonts = {
  system: 'inherit',
  sans: '"Microsoft YaHei UI", "Microsoft YaHei", sans-serif',
  serif: '"Songti SC", "SimSun", serif',
}
export const defaults = {
  mode: 'vinyl',
  font: 'sans',
  size: null,
  fullscreenSize: null,
  color: '#fbf7f1',
  motion: true,
  offset: 0,
}
const key = () =>
  'openlib:player:v1:' + (localStorage.getItem('userId') || 'local')
const lyricSize = (value) =>
  Number.isInteger(value) && value >= 16 && value <= 42 ? value : null
export function readPreferences() {
  try {
    const p = JSON.parse(localStorage.getItem(key()))
    if (!p) return defaults
    return {
      mode: [...layouts, 'native'].includes(p.mode) ? p.mode : defaults.mode,
      font: Object.hasOwn(fonts, p.font) ? p.font : defaults.font,
      size: lyricSize(p.size),
      fullscreenSize: lyricSize(p.fullscreenSize),
      color: /^#[a-f0-9]{6}$/i.test(p.color) ? p.color : defaults.color,
      motion: p.motion !== false,
      offset:
        Number.isInteger(p.offset) && Math.abs(p.offset) <= 3000 ? p.offset : 0,
    }
  } catch {
    return defaults
  }
}
export function savePreferences(value) {
  try {
    localStorage.setItem(key(), JSON.stringify(value))
  } catch {
    /* Private browsing may disable storage. */
  }
}
export function useLabels() {
  const translate = useTranslate()
  const lang = useLocale()?.startsWith('zh') ? 'zh' : 'en'
  return (key) => translate('openlib.' + lang + '.' + key)
}
