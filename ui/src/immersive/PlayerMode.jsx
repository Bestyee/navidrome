import { useState } from 'react'
import { TextField, MenuItem } from '@material-ui/core'
import {
  useLabels,
  layouts,
  readPreferences,
  savePreferences,
} from './preferences'

export function PlayerMode() {
  const t = useLabels()
  const [mode, setMode] = useState(() => readPreferences().mode)
  return (
    <TextField
      select
      variant="outlined"
      margin="dense"
      label={t('mode')}
      value={mode}
      style={{ minWidth: 210 }}
      onChange={(event) => {
        const value = event.target.value
        savePreferences({ ...readPreferences(), mode: value })
        setMode(value)
      }}
    >
      {[...layouts, 'native'].map((name) => (
        <MenuItem key={name} value={name}>
          {t(name)}
        </MenuItem>
      ))}
    </TextField>
  )
}
