import { isVideoUrl } from '@/lib/media'
import { ANIMATE_RESOLUTIONS, clampAnimateDuration, studioSetup } from '@/lib/studio'
import type { StudioSession, StudioSetup } from '@/types'
import type {
  FingertipsMmaVars,
  MegaGeneration,
  ModeFilter,
  Ratio,
  RatioFilter,
  TimeFilter,
} from '@/types/generation.types'

/**
 * Each filter button steps through its list and wraps back to the first entry,
 * which is always the unfiltered state.
 */
export const TIME_FILTERS = [
  { value: 'all', label: 'All time' },
  { value: 'today', label: 'Today' },
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
] as const satisfies readonly { value: TimeFilter; label: string }[]

export const MODE_FILTERS = [
  { value: 'all', label: 'Show all' },
  { value: 'motion', label: 'Motion' },
  { value: 'still', label: 'Still' },
] as const satisfies readonly { value: ModeFilter; label: string }[]

export const RATIO_FILTERS = [
  { value: 'all', label: 'Ratio' },
  { value: '2:3', label: '2:3' },
  { value: '1:1', label: '1:1' },
  { value: '9:16', label: '9:16' },
  { value: '3:4', label: '3:4' },
] as const satisfies readonly { value: RatioFilter; label: string }[]

/** The platform a creation was made for is what fixes its shape. */
const RATIO_BY_PLATFORM: Record<string, Ratio> = {
  tiktok: '9:16',
  print: '2:3',
  square: '1:1',
  'instagram-post': '3:4',
}

/** How many days back each time filter reaches. `all` reaches forever. */
const DAYS_BACK: Record<Exclude<TimeFilter, 'all' | 'today'>, number> = {
  '7d': 7,
  '30d': 30,
}

export function nextFilter<T>(options: readonly { value: T }[], current: T): T {
  const index = options.findIndex((option) => option.value === current)

  return options[(index + 1) % options.length]!.value
}

export function labelFor<T>(options: readonly { value: T; label: string }[], current: T) {
  return options.find((option) => option.value === current)?.label ?? ''
}

export function ratioOf(generation: MegaGeneration) {
  return RATIO_BY_PLATFORM[generation.mg_platform ?? '']
}

/** A video: an Animate, or an edit whose result is a video (Crop), shown, filtered and liked as one. */
export function isMotion(generation: MegaGeneration) {
  return generation.mg_mma_mode?.toLowerCase() === 'video' || isVideoUrl(generation.mg_output_url ?? '')
}

/** An Animate, not an edit whose result happens to be a video. */
export function isAnimate(generation: MegaGeneration) {
  return generation.mg_mma_mode?.toLowerCase() === 'video'
}

/** Made by one of the studio's edit tools (Tweak, Erase, Expand…) rather than a Create. */
export function isFingertips(generation: MegaGeneration) {
  return generation.mg_mma_mode === 'fingertips'
}

/** An edit tool's picture before the edit, from its own `mg_mma_vars` */
export function beforeEditOf(generation: MegaGeneration) {
  if (!isFingertips(generation)) return undefined

  return (generation.mg_mma_vars as FingertipsMmaVars | null)?.inputs.image
}

/**
 * Made by Mina: the output of one of `generations`, and when an edit tool made it, its input was Mina's too,
 * followed back edit by edit (an upload cropped or given a new frame rate is still the user's file).
 */
export function isMinaMade(url: string, generations: MegaGeneration[]): boolean {
  const generation = generations.find((entry) => entry.mg_output_url === url)
  if (!generation) return false
  const input = beforeEditOf(generation)

  return input === undefined || isMinaMade(input, generations)
}

/** The brief the user typed, buried in the studio's own blob of inputs. */
export function promptOf(generation: MegaGeneration) {
  return generation.mg_mma_vars?.inputs?.brief ?? generation.mg_prompt ?? ''
}

/**
 * The settings a creation was made with, read out of the same blob.
 *
 * Which key holds what depends on the lane: a still takes its lane from
 * `still_lane` and its resolution from `resolution`, a clip takes them from
 * `video_lane` and `mode`.
 */
export function detailsOf(generation: MegaGeneration) {
  const vars = generation.mg_mma_vars
  const inputs = vars?.inputs
  const still = vars?.mode === 'still'
  const title = (text = '') => text.charAt(0).toUpperCase() + text.slice(1)
  // An Animate's only: a still writes them as null, and older Animates kept just the length charged.
  const seconds = inputs?.duration_sec ?? vars?.meta?.billing?.duration_sec

  return {
    type: title(vars?.mode),
    mode: title((still ? inputs?.still_lane : inputs?.video_lane) ?? ''),
    resolution: ((still ? inputs?.resolution : (inputs?.mode ?? vars?.meta?.billing?.resolution)) ?? '').toUpperCase(),
    sound: typeof inputs?.generate_audio === 'boolean' ? (inputs.generate_audio ? 'ON' : 'OFF') : '',
    duration: seconds == null ? '' : `${seconds}s`,
    ratio: inputs?.aspect_ratio ?? '',
    // Creations made before billing was recorded all cost exactly one.
    matchas: vars?.meta?.billing?.matchas ?? 1,
  }
}

/** The studio pill each of MMA's pill hints stands for. */
const KIND_BY_SLOT = { scene: 'scene', logo: 'logo', featured_asset: 'product' } as const

/** The pictures the creation was made from, each under the pill it was added to, in order. */
export function uploadsOf(generation: MegaGeneration): StudioSetup['uploads'] {
  return (generation.mg_mma_vars?.meta?.create_asset_plan?.items ?? []).map(({ url, slot_hint, origin }) => ({
    kind: KIND_BY_SLOT[slot_hint],
    // Back to the plain R2 URL the studio sent: the API resizes it again itself.
    url: url.replace(/\/cdn-cgi\/image\/[^/]+/, ''),
    origin,
  }))
}

/**
 * The studio as it stood when the creation was made, read out of `mg_mma_vars`, in the mode it was made in.
 * An Animate's upload row comes back by kind (pictures, videos, sounds), the pictures in their order, so the
 * start frame stays first. Older Animates kept only the resolution and length they were charged for.
 */
export function recreateOf(generation: MegaGeneration): Partial<StudioSession> {
  const vars = generation.mg_mma_vars
  const inputs = vars?.inputs
  const isVideo = isAnimate(generation)
  const { brief, locked, ratioIndex, isLandscape, uploads, lane } = studioSetup({
    brief: inputs?.brief ?? '',
    lane: inputs?.still_lane,
    aspectRatio: inputs?.aspect_ratio ?? ratioOf(generation),
    uploads: isVideo ? [] : uploadsOf(generation),
  })
  if (!isVideo) return { mode: 'create', brief, locked, ratioIndex, isLandscape, uploads, lane }

  const resolution = inputs?.mode ?? vars?.meta?.billing?.resolution
  const seconds = inputs?.duration_sec ?? vars?.meta?.billing?.duration_sec
  // Marked sent: that creation still reads them, so removing one must not delete it from R2.
  const sent = { isSent: true }

  return {
    mode: 'animate',
    brief,
    locked,
    ratioIndex,
    isLandscape,
    animateUploads: [
      ...(inputs?.image_urls ?? []).map((url) => ({ mediaType: 'image' as const, url, ...sent })),
      ...(inputs?.videos ?? []).map((video) => ({ mediaType: 'video' as const, ...video, ...sent })),
      ...(inputs?.audios ?? []).map((audio) => ({ mediaType: 'audio' as const, ...audio, ...sent })),
    ],
    resolutionIndex: Math.max(0, ANIMATE_RESOLUTIONS.indexOf(resolution as (typeof ANIMATE_RESOLUTIONS)[number])),
    durationSeconds: seconds === undefined ? undefined : clampAnimateDuration(seconds),
    isSoundOn: inputs?.generate_audio,
  }
}

/**
 * The shareable link to a creation — the app's own viewer route carrying the
 * media URL, rather than the raw asset URL.
 *
 * The URL is percent-encoded, so an asset URL that itself contains `&` or `?`
 * survives being read back out of the query string.
 */
//This method is now not only for generations but also for uploads, so we changed the type to accept both.
 export function viewerLinkFor(generation: Pick<MegaGeneration, 'mg_output_url'>) {
  return `${window.location.origin}/v?u=${encodeURIComponent(generation.mg_output_url ?? '')}`
}


// ALL THE CODE OF EDITORIAL LAYOUT STARTS HERE.

/**
 * Creations per editorial row: five single-width and one double, which is
 * exactly the seven columns the grid is cut into.
 */
const PER_ROW = 6

/**
 * The frames a single-width creation can sit in, as CSS `aspect-ratio` values.
 *
 * The media's own shape is ignored on purpose — the frame is chosen for the
 * grid, and whatever goes in it is cropped to fill.
 */
const RATIOS = ['2 / 3', '1 / 1'] as const

/** The double-width one is square or landscape, never tall. */
const WIDE_RATIOS = ['1 / 1', '16 / 9'] as const

/** The frame most of a row is built from — four of the five singles carry it. */
const HOUSE_RATIO = '2 / 3'
const HOUSE_PER_ROW = 4

/** No row drops more than three of its creations. */
const MAX_OFFSETS = 3

/**
 * Slack a row above must leave, in column widths, before anything rises into
 * it, and the most of that slack a creation will take.
 *
 * Both are deliberately shy of the space actually available: the heights below
 * ignore the grid gap and the bar and caption around each frame, so the margin
 * left over is what guarantees nothing ever touches.
 */
const RISE_THRESHOLD = 0.45
const RISE_TAKE = 0.4
const RISE_CAP = 0.3

/**
 * A number in [0, 1) fixed for a given position and salt.
 *
 * Keyed off the position in the list rather than the creation, so the shape of
 * the grid stays put while the creations flowing through it change. Hashed
 * rather than a plain `index % n`, which would band the grid diagonally.
 */
function seeded(index: number, salt: number) {
  return ((Math.imul(index + salt, 2654435761) >>> 0) % 1024) / 1024
}

/** Which slots of a row hang low — between one and three, always the same ones. */
function offsetSlots(row: number) {
  const count = 1 + Math.floor(seeded(row, 11) * MAX_OFFSETS)

  return Array.from({ length: PER_ROW }, (_, slot) => ({
    slot,
    rank: seeded(row * PER_ROW + slot, 13),
  }))
    .sort((a, b) => a.rank - b.rank)
    .slice(0, count)
    .map((entry) => entry.slot)
}

interface Frame {
  ratio: string
  span: number
  /** Columns the frame occupies, as a half-open range. */
  start: number
  end: number
  /** How tall it stands, in column widths. */
  height: number
}

/** A frame's height in column widths — its span divided by its width ÷ height. */
function frameHeight(ratio: string, span: number) {
  const [width, height] = ratio.split(' / ').map(Number)

  return (span * height!) / width!
}

/**
 * The whole row laid out: which slot runs double, what each frame is, and the
 * columns it covers.
 *
 * Four of the five single-width slots carry the house ratio; the one left over
 * is free to be anything, which is what keeps a row from reading as a set.
 */
function rowLayout(row: number): Frame[] {
  const wide = Math.floor(seeded(row, 5) * PER_ROW)
  const wideRatio = WIDE_RATIOS[Math.floor(seeded(row, 7) * WIDE_RATIOS.length)]!

  const free = Array.from({ length: PER_ROW }, (_, slot) => slot)
    .filter((slot) => slot !== wide)
    .map((slot) => ({ slot, rank: seeded(row * PER_ROW + slot, 23) }))
    .sort((a, b) => a.rank - b.rank)
    .slice(HOUSE_PER_ROW)
    .map((entry) => entry.slot)

  let column = 0

  return Array.from({ length: PER_ROW }, (_, slot) => {
    const span = slot === wide ? 2 : 1
    const ratio =
      slot === wide
        ? wideRatio
        : free.includes(slot)
          ? RATIOS[Math.floor(seeded(row * PER_ROW + slot, 1) * RATIOS.length)]!
          : HOUSE_RATIO

    const frame = {
      ratio,
      span,
      start: column,
      end: column + span,
      height: frameHeight(ratio, span),
    }

    column += span

    return frame
  })
}

/**
 * How far a frame can climb into the row above, in column widths.
 *
 * A grid row is as tall as its tallest frame, so every shorter frame leaves
 * empty space beneath it. A frame may rise into that space only as far as the
 * shortest of the frames directly over its own columns allows, which is what
 * keeps it clear of them.
 */
function riseFor(row: number, frame: Frame) {
  if (row === 0) return 0

  const above = rowLayout(row - 1)
  const rowHeight = Math.max(...above.map((other) => other.height))
  const overhead = Math.max(
    ...above
      .filter((other) => other.start < frame.end && other.end > frame.start)
      .map((other) => other.height),
  )

  const slack = rowHeight - overhead

  return slack < RISE_THRESHOLD ? 0 : Math.min(RISE_CAP, slack * RISE_TAKE)
}

/**
 * How the creation at `index` sits in the editorial grid: the frame it fills,
 * how many columns it runs, and how far it hangs below the top of its row.
 *
 * Everything is a function of the position alone, so a given slot always looks
 * the same and nothing shifts on a re-render. Each row gets exactly one
 * double-width creation, and every creation in a row that hangs, hangs by the
 * same amount — a row of differing drops reads as a mistake rather than a
 * composition.
 */
export function editorialPlacement(index: number) {
  const row = Math.floor(index / PER_ROW)
  const slot = index % PER_ROW
  const frame = rowLayout(row)[slot]!
  // The opening row sits flush, so the archive starts on a clean line.
  const hangs = row > 0 && offsetSlots(row).includes(slot)
  const rise = hangs ? 0 : riseFor(row, frame)

  return {
    ratio: frame.ratio,
    span: frame.span,
    // Either sign, as a CSS length. The rise is a percentage because a grid
    // item's percentage margins resolve against its own grid area's width —
    // which is exactly the column widths `riseFor` counts in.
    offset: hangs
      ? `${30 + Math.round(seeded(row, 17) * 70)}px`
      : rise > 0
        ? `-${((rise / frame.span) * 100).toFixed(2)}%`
        : '0',
  }
}

// ALL THE CODE OF EDITORIAL LAYOUT ENDS HERE.

/** A file's name, read off the end of its URL. */
export const filenameFromUrl = (url: string) => url.split('?')[0]?.split('/').pop() ?? ''

/** What a downloaded creation is called on disk. */
export function filenameOf(generation: MegaGeneration) {
  const fromUrl = filenameFromUrl(generation.mg_output_url ?? '')

  return fromUrl || `${generation.mg_generation_id ?? generation.mg_id}.file`
}

function isWithin(generation: MegaGeneration, time: TimeFilter, now: Date) {
  if (time === 'all') return true

  const createdAt = new Date(generation.mg_created_at)

  if (time === 'today') return createdAt.toDateString() === now.toDateString()

  const cutoff = new Date(now)
  cutoff.setDate(cutoff.getDate() - DAYS_BACK[time])

  return createdAt >= cutoff
}

export function filterGenerations(
  generations: MegaGeneration[],
  filters: {
    time: TimeFilter
    mode: ModeFilter
    ratio: RatioFilter
    /** The creations to keep, or null while the Liked filter is off. */
    likedIds: Set<string> | null
  },
  now = new Date(),
) {
  return generations.filter((generation) => {
    if (!isWithin(generation, filters.time, now)) return false

    if (filters.mode !== 'all' && isMotion(generation) !== (filters.mode === 'motion')) return false

    if (filters.likedIds && !filters.likedIds.has(generation.mg_generation_id ?? '')) return false

    return filters.ratio === 'all' || ratioOf(generation) === filters.ratio
  })
}
