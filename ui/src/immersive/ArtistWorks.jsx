import { useMemo, useRef, useState } from 'react'
import {
  Button,
  ButtonBase,
  LinearProgress,
  makeStyles,
  Paper,
  Tab,
  Tabs,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
  useMediaQuery,
} from '@material-ui/core'
import Pagination from '@material-ui/lab/Pagination'
import PlayArrow from '@material-ui/icons/PlayArrow'
import { ListContextProvider, useGetList, useTranslate } from 'react-admin'
import { useDispatch } from 'react-redux'
import { playTracks } from '../actions/player'
import AlbumGridView from '../album/AlbumGridView'
import ArtistActions from '../artist/ArtistActions'
import {
  ArtistLinkField,
  DurationField,
  LoveButton,
  SongTitleField,
} from '../common'
import { Artwork } from '../common/Artwork'
import { AlbumLinkField } from '../song/AlbumLinkField'
import { groupWorks } from './credits'
import { useLabels } from './preferences'

const useStyles = makeStyles((theme) => ({
  panel: {
    margin: '8px 1em 1em',
    scrollMarginTop: 72,
    [theme.breakpoints.down('xs')]: { margin: '8px 0' },
  },
  tabs: { borderBottom: '1px solid ' + theme.palette.divider },
  tab: { minWidth: 0, padding: '6px 16px', textTransform: 'none' },
  count: {
    marginLeft: 7,
    padding: '1px 7px',
    fontSize: '0.8em',
    borderRadius: 12,
    fontVariantNumeric: 'tabular-nums',
    background: theme.palette.action.hover,
  },
  table: {
    tableLayout: 'fixed',
    '& td, & th': { padding: '9px 12px', overflowWrap: 'anywhere' },
  },
  row: {
    cursor: 'pointer',
    '&:hover $play, &:focus-within $play': { opacity: 1 },
  },
  title: { display: 'flex', alignItems: 'center', gap: 12 },
  button: { borderRadius: 4, overflow: 'hidden', flexShrink: 0 },
  cover: { width: 42, height: 42 },
  play: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    padding: 8,
    color: 'white',
    background: 'rgba(0,0,0,.55)',
    opacity: 0,
    transition: 'opacity 150ms',
  },
  pager: { display: 'flex', justifyContent: 'center', padding: '16px 0' },
}))

function SongTable({ tracks, ids }) {
  const classes = useStyles()
  const dispatch = useDispatch()
  const translate = useTranslate()
  const small = useMediaQuery('(max-width:1050px)')
  const label = (key) => translate('resources.song.fields.' + key)
  return (
    <Table className={classes.table} size="small">
      <colgroup>
        <col />
        {!small && <col style={{ width: '23%' }} />}
        {!small && <col style={{ width: '26%' }} />}
        <col style={{ width: 72 }} />
        <col style={{ width: 54 }} />
      </colgroup>
      <TableHead>
        <TableRow>
          <TableCell>{label('title')}</TableCell>
          {!small && <TableCell>{label('artist')}</TableCell>}
          {!small && <TableCell>{label('album')}</TableCell>}
          <TableCell align="right">{label('duration')}</TableCell>
          <TableCell />
        </TableRow>
      </TableHead>
      <TableBody>
        {ids.map((id) => {
          const song = tracks.data[id]
          const play = () => dispatch(playTracks(tracks.data, tracks.ids, id))
          const artists = (
            <ArtistLinkField record={song} source="artist" limit={Infinity} />
          )
          const album = song.albumId && <AlbumLinkField record={song} />
          return (
            <TableRow hover key={id} className={classes.row} onClick={play}>
              <TableCell>
                <div className={classes.title}>
                  <ButtonBase
                    className={classes.button}
                    aria-label={
                      translate('resources.album.actions.playAll') +
                      ' · ' +
                      song.title
                    }
                  >
                    <Artwork
                      record={song}
                      size={96}
                      className={classes.cover}
                    />
                    <PlayArrow className={classes.play} />
                  </ButtonBase>
                  <div>
                    <SongTitleField record={song} />
                    {small && (
                      <Typography component="div" variant="caption">
                        <div>{artists}</div>
                        <div>{album}</div>
                      </Typography>
                    )}
                  </div>
                </div>
              </TableCell>
              {!small && <TableCell>{artists}</TableCell>}
              {!small && <TableCell>{album}</TableCell>}
              <TableCell align="right">
                <DurationField record={song} source="duration" />
              </TableCell>
              <TableCell>
                <LoveButton
                  resource="song"
                  record={song}
                  aria-label={label('starred')}
                />
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}

const all = { page: 1, perPage: 0 }
const pageSize = 48

export default function ArtistWorks({ record, classes, Details }) {
  const t = useLabels()
  const styles = useStyles()
  const panel = useRef(null)
  const [selected, setSelected] = useState('songs')
  const [page, setPage] = useState(1)
  const songs = useGetList(
    'song',
    all,
    { field: 'album', order: 'ASC' },
    { artists_id: record.id, missing: false },
  )
  const albums = useGetList(
    'album',
    all,
    { field: 'max_year', order: 'DESC' },
    { artist_id: record.id, missing: false },
  )
  const groups = useMemo(
    () =>
      groupWorks(
        record.id,
        { ids: songs.ids, data: songs.data },
        { ids: albums.ids, data: albums.data },
      ),
    [record.id, songs.ids, songs.data, albums.ids, albums.data],
  )
  const keys = Object.keys(groups)
  const active = groups[selected] ? selected : keys[0]
  const tracks = { ids: groups.songs || [], data: songs.data }
  const total = groups[active]?.length || 0
  const pages = Math.ceil(total / pageSize)
  const current = Math.min(page, pages)
  const ids = groups[active]?.slice(
    (current - 1) * pageSize,
    current * pageSize,
  )
  const error = songs.error || albums.error
  const ready = !error && songs.loaded && albums.loaded
  const list = {
    resource: 'album',
    basePath: '/album',
    data: albums.data,
    ids,
    filterValues: active === 'albums' ? { artist_id: record.id } : {},
  }
  return (
    <>
      <Details>
        {ready && total > 0 && (
          <Typography variant="body2" color="textSecondary" gutterBottom>
            {keys.map((key) => t(key) + ' ' + groups[key].length).join('　·　')}
          </Typography>
        )}
      </Details>
      <div className={classes.actionsContainer}>
        <ArtistActions
          record={record}
          tracks={tracks}
          className={classes.actions}
        />
      </div>
      <Paper className={styles.panel} ref={panel}>
        {error ? (
          <Button
            onClick={() => {
              songs.refetch()
              albums.refetch()
            }}
          >
            {t('retryWorks')}
          </Button>
        ) : !ready ? (
          <LinearProgress />
        ) : !active ? (
          <Typography align="center" paragraph>
            {t('noWorks')}
          </Typography>
        ) : (
          <>
            <Tabs
              value={active}
              variant="scrollable"
              scrollButtons="auto"
              className={styles.tabs}
              onChange={(_, key) => {
                setSelected(key)
                setPage(1)
              }}
            >
              {keys.map((key) => (
                <Tab
                  key={key}
                  className={styles.tab}
                  value={key}
                  label={
                    <span>
                      {t(key)}
                      <span className={styles.count}>{groups[key].length}</span>
                    </span>
                  }
                />
              ))}
            </Tabs>
            {active === 'songs' ? (
              <SongTable tracks={tracks} ids={ids} />
            ) : (
              <ListContextProvider value={list}>
                <AlbumGridView {...list} />
              </ListContextProvider>
            )}
            {pages > 1 && (
              <Pagination
                count={pages}
                page={current}
                className={styles.pager}
                onChange={(_, next) => {
                  setPage(next)
                  panel.current.scrollIntoView({ block: 'start' })
                }}
              />
            )}
          </>
        )}
      </Paper>
    </>
  )
}
