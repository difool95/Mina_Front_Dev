import type {
  AnimateLane,
  AnimateMediaType,
  AnimateRow,
  AnimateUpload,
  AspectRatio,
  ContentLibraryRecreate,
  EditTool,
  ErasePoint,
  Fingertip,
  GifRequest,
  MmaPlatform,
  ResolutionRequest,
  FpsRequest,
  Ratio,
  StillLane,
  StudioMode,
  StudioSession,
  StudioSetup,
  StudioUpload,
  UploadKind,
  VideoEditTool,
  VideoToolBar,
} from '@/types'

/** What the brief is set to when a scene is picked from the scene library. */
export const SCENE_LIBRARY_BRIEF = {
  brief: 'Replace my product in the scene',
  locked:
    'keep my scene composition, tone, aesthetic, highlights vibe, style, colors, exactly the same dont change my logo or designs',
}

/** What Mina says over the brief, in green, once a Content Library template is loaded. */
export const CONTENT_TEMPLATE_LINE = 'Template applied — everything is set for you. Make it yours, then hit Animate.'

/**
 * A Content Library template (`recreate`) as Animate loads it, the lane always Director:
 * - the brief, whose part after its "–" line is the locked strip;
 * - its pictures, the frames first (the first is the start frame), each once;
 * - the ratio, resolution, duration and sound pills it sets, null for any it has none for (a quality
 *   such as "pro" is not one of Animate's resolutions).
 */
export function contentTemplate({ brief, assets, settings }: ContentLibraryRecreate) {
  // Renamed from the rows' own keys, which the old system named after its engine.
  const { kling_start_image_url: startImageUrl, frame_urls: frameUrls = [], frame_reference_image_urls: referenceUrls = [] } = assets
  const { aspect_ratio: aspectRatio = '', kling_quality: quality, generate_audio: isSoundOn, motion_duration_sec: seconds } = settings

  const [typed = '', ...locked] = brief.split(/\n[–—-]\n/)
  const [width, height] = aspectRatio.split(':').map(Number)
  const resolutionIndex = ANIMATE_RESOLUTIONS.indexOf(quality as (typeof ANIMATE_RESOLUTIONS)[number])

  return {
    brief: typed.trim(),
    locked: locked.join('\n').trim(),
    images: [...new Set([...(startImageUrl ? [startImageUrl] : []), ...frameUrls, ...referenceUrls])],
    ratio: width && height ? ratioPillFor(width, height) : null,
    resolutionIndex: resolutionIndex === -1 ? null : resolutionIndex,
    durationSeconds: typeof seconds === 'number' ? clampAnimateDuration(seconds) : null,
    isSoundOn: typeof isSoundOn === 'boolean' ? isSoundOn : null,
  }
}

/** The brief's placeholder, per mode. */
export const BRIEF_PLACEHOLDERS: Record<StudioMode, string> = {
  create: 'Describe how you want your image',
  //////////////////////Animate (Mode)//////////////////////////////
  animate: 'Describe the motion, the sound and the scene',
  //////////////////////Animate (Mode)//////////////////////////////
}

/** The right panel's button while it has nothing to show, per mode. */
export const PANEL_UPLOAD_LABELS: Record<StudioMode, string> = {
  create: '+ Upload image to edit',
  //////////////////////Animate (Mode)//////////////////////////////
  animate: '+ Upload media',
  //////////////////////Animate (Mode)//////////////////////////////
}

/** The right panel's edit menu, in groups split by a "|". */
export const EDIT_TOOL_GROUPS: EditTool[][] = [['Erase'], ['Expand', 'No Background', 'No Subject', 'SVG'], ['Prompt']]

/** The edit menu over a video, its tools in groups between separators. */
export const VIDEO_EDIT_TOOL_GROUPS: VideoEditTool[][] = [['Erase', 'Prompt'], ['FPS', 'Resolution', 'Crop', 'GIF']]

/** Edit GIF's two CTAs, by the GIF's width in pixels (its height follows the video's shape). */
export const GIF_SIZES: { width: GifRequest['width']; label: string }[] = [
  { width: 480, label: 'Email (480p)' },
  { width: 1080, label: 'LinkedIn (1080p)' },
]

/**
 * Edit Resolution's CTAs, by the short side of the video they make (a 9:16 1080p is 1080 × 1920), and what an
 * upscale to them costs for every 5 seconds of the video, as the API charges it. A lower one is free (ffmpeg).
 */
export const VIDEO_RESOLUTIONS: { resolution: ResolutionRequest['resolution']; label: string; shortSide: number; matchasPer5s: number }[] = [
  { resolution: '720p', label: '720p', shortSide: 720, matchasPer5s: 0 },
  { resolution: '1080p', label: '1080p', shortSide: 1080, matchasPer5s: 2 },
  { resolution: '4k', label: '4K', shortSide: 2160, matchasPer5s: 8 },
]

/** What making `video` into `target` costs, to the tenth of a matcha: nothing unless it is an upscale. */
export function resolutionMatchas(target: (typeof VIDEO_RESOLUTIONS)[number], video: { seconds: number; width: number; height: number }) {
  return target.shortSide > Math.min(video.width, video.height) ? Math.round((video.seconds / 5) * target.matchasPer5s * 10) / 10 : 0
}

/** The video's own resolution: the closest of VIDEO_RESOLUTIONS to its short side, the menu's label and the bar's faint CTA. */
export function videoResolution(video: { width: number; height: number }) {
  const short = Math.min(video.width, video.height)

  return VIDEO_RESOLUTIONS.reduce((best, entry) => (Math.abs(entry.shortSide - short) < Math.abs(best.shortSide - short) ? entry : best))
}

/** The video tools with a bar of their own: paging onto a picture leaves them for the menu. */
export const VIDEO_TOOL_BARS: VideoToolBar[] = ['Erase', 'Prompt', 'GIF', 'Crop', 'Resolution', 'FPS']

/**
 * Edit FPS's CTAs, in frames a second, and what raising the video to them costs for every 5 seconds of it, as the
 * API charges it (BytePlus's frame interpolation). A lower one is free (ffmpeg).
 */
export const VIDEO_FPS: { fps: FpsRequest['fps']; matchasPer5s: number }[] = [
  { fps: 12, matchasPer5s: 0 },
  { fps: 24, matchasPer5s: 0.2 },
  { fps: 30, matchasPer5s: 0.2 },
  { fps: 60, matchasPer5s: 0.5 },
  { fps: 120, matchasPer5s: 1 },
]

/** The video's own frame rate: the closest of VIDEO_FPS (a 23.976 is 24), the menu's label and the bar's faint CTA. */
export function videoFps(fps: number) {
  return VIDEO_FPS.reduce((best, entry) => (Math.abs(entry.fps - fps) < Math.abs(best.fps - fps) ? entry : best))
}

/** What making `video` into `target` costs, to the tenth of a matcha: nothing unless it raises its frame rate. */
export function fpsMatchas(target: (typeof VIDEO_FPS)[number], video: { seconds: number; fps: number }) {
  return target.fps > Math.round(video.fps) ? Math.round((video.seconds / 5) * target.matchasPer5s * 10) / 10 : 0
}

/**
 * Crop's box over a video, as fractions (0 to 1) of the video from its top-left corner, as the API takes it: as big
 * as fits inside it in the picked ratio, centred, the whole height when the crop is narrower than the video, else
 * the whole width. Ratios are width / height.
 */
export function cropBox(videoRatio: number, cropRatio: number) {
  const width = cropRatio < videoRatio ? cropRatio / videoRatio : 1
  const height = cropRatio < videoRatio ? 1 : videoRatio / cropRatio

  return { x: (1 - width) / 2, y: (1 - height) / 2, width, height }
}

/** Over a video while an edit tool works on it. */
export const EDITING_LABEL = 'Editing...'

/** The clicked GIF CTA's text while its GIF is being made. */
export const GIF_MAKING_LABEL = 'Making GIF...'

/** What the GIF is downloaded as once made. */
export const GIF_FILENAME = 'mina.gif'
/** Each tool's own bar: its button for every picture in the panel, when it has one, and its call to action. */
export const EDIT_TOOL_BARS: Record<EditTool, { all?: string; cta: string }> = {
  Erase: { cta: 'Erase' },
  Expand: { cta: 'Expand' },
  'No Background': { all: 'Remove all BG', cta: 'Remove BG' },
  'No Subject': { all: 'Remove all Subject', cta: 'Remove Subject' },
  SVG: { all: 'Vectorize All', cta: 'SVG' },
  Prompt: { cta: 'Tweak' },
}

/** The backend route of each edit tool that is wired (`/api/fingertips/<path>`). */
export const FINGERTIPS_PATHS: Partial<Record<EditTool, string>> = { Prompt: 'tweak', SVG: 'vectorize', 'No Subject': 'no-subject', 'No Background': 'no-background', Expand: 'expand', Erase: 'erase' }

/** What an edit tool costs per picture, in matchas. Tweak is priced by the lane instead, as a Create. */
export const FINGERTIPS_MATCHAS: Partial<Record<EditTool, number>> = { SVG: 0.1, 'No Subject': 0.1, 'No Background': 0.1, Expand: 0.1, Erase: 0.2 }

export const EDIT_PROMPT_PLACEHOLDER = 'Type your prompt and hit Tweak...'

/** Erase's note on a video, which is typed rather than drawn. */
export const VIDEO_ERASE_PLACEHOLDER = 'What should I erase from the video?'

/** What Mina says over the brief when Erase or Tweak is asked of a video she did not make: Seedance only edits hers. */
export const NOT_MINA_VIDEO_LINE = "I can only edit what I've generated. This one is your upload. create with it first, then I can edit the result."

/** Tweak stays disabled until the prompt is longer than this, and Animate with nothing uploaded asks for a frame. */
export const EDIT_PROMPT_MIN_LENGTH = 3

/** Erase keeps at most this many areas: drawing one more drops the oldest. */
export const ERASE_MAX_AREAS = 12

//This method returns a mask for the Erase tool, based on the areas drawn by the user. The mask is a black and white image where the areas to be erased are white and the
//rest is black. The mask is returned as a data URL that can be sent to the backend for processing.
export function generateMask(areas: ErasePoint[][], width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')!
  context.fillStyle = 'black'
  context.fillRect(0, 0, width, height)
  context.fillStyle = 'white'

  for (const area of areas) {
    context.beginPath()
    // The points are percentages of the picture; fill() closes the shape back to its start, as on screen.
    for (const { x, y } of area) context.lineTo((x / 100) * width, (y / 100) * height)
    context.fill()
  }

  return canvas.toDataURL('image/png')
}

/** How far Erase zooms out and in, from the picture's whole size (1). */
export const ERASE_ZOOM_MIN = 0.5
export const ERASE_ZOOM_MAX = 4

/** How much one pixel of scroll zooms Erase: small, so a trackpad's many little scrolls stay smooth. */
export const ERASE_ZOOM_SPEED = 0.002

/** Shown over the picture while Erase is open. */
export const ERASE_HINT =
  'Tap an object to select it · Shift adds · Scroll or pinch to zoom · Space+drag pans · Esc clears'

/** The block's call to action, per mode. */
export const STUDIO_CTA_LABELS: Record<StudioMode, string> = {
  create: 'Create',
  //////////////////////Animate (Mode)//////////////////////////////
  animate: 'Animate',
  //////////////////////Animate (Mode)//////////////////////////////
}

//////////////////////Animate (Mode)//////////////////////////////
/** The content library card's three pictures, fixed until the library itself exists. */
export const CONTENT_LIBRARY_PREVIEW_URLS = [
  'https://assets.faltastudio.com/content-library/poster/1785260127843_0.jpg',
  'https://assets.faltastudio.com/content-library/poster/1787898109500_0.jpg',
  'https://assets.faltastudio.com/content-library/poster/1785260080944_0.jpg',
]

/** Animate mode's single upload row, with the content library beside its "+". */
export const ANIMATE_UPLOAD_TITLE = 'Add model, product, elements, video, sound or references'

/** A tap on the resolution pill cycles through these in order. 480p is last so the indices saved before it still point at the same one. */
export const ANIMATE_RESOLUTIONS = ['720p', '1080p', '480p'] as const

/** A tap on the duration pill cycles through these in order. */
export const ANIMATE_DURATIONS = ['5s', '10s', '15s', '30s'] as const

/** What a duration typed into the held pill is kept within, in seconds. */
export const ANIMATE_DURATION_RANGE = { min: 4, max: 30 }

/** How long the duration pill is held before it turns into a field. */
export const ANIMATE_DURATION_HOLD_MS = 500

/** `seconds` kept within `ANIMATE_DURATION_RANGE`, as a whole number. */
export function clampAnimateDuration(seconds: number) {
  return Math.min(ANIMATE_DURATION_RANGE.max, Math.max(ANIMATE_DURATION_RANGE.min, Math.round(seconds)))
}

/**
 * The length an attached video sets, else an attached audio, rounded up and kept within range: the render
 * keeps a source video's length and a voice's, so the duration follows them. Null when neither is attached.
 */
export function mediaDuration(uploads: AnimateUpload[]) {
  const media = uploads.find((entry) => entry.mediaType === 'video') ?? uploads.find((entry) => entry.mediaType === 'audio')
  return media?.seconds ? clampAnimateDuration(Math.ceil(media.seconds)) : null
}

/** The preset a tap moves to from `seconds`: the next one up, back to the first after the last. */
export function nextAnimateDuration(seconds: number) {
  const presets = ANIMATE_DURATIONS.map((preset) => parseInt(preset))
  return presets.find((preset) => preset > seconds) ?? presets[0]!
}

/**
 * What each animation lane costs, by resolution: matcha per second, and the discount
 * (a fraction off) on the durations that have one. Any other duration is full price.
 */
const ANIMATE_LANE_PRICES: Record<
  AnimateLane,
  Record<(typeof ANIMATE_RESOLUTIONS)[number], { perSecond: number; discounts: Record<number, number> }>
> = {
  director: {
    '480p': { perSecond: 0.5, discounts: { 10: 0.1, 30: 0.2 } },
    '720p': { perSecond: 1, discounts: { 10: 0.1, 30: 0.2 } },
    '1080p': { perSecond: 2, discounts: { 10: 0.1, 30: 0.1 } },
  },
}

/** The matcha an animation costs: `seconds` at the lane's rate for `resolution`, less that duration's discount. */
export function animateCost(lane: AnimateLane, resolution: (typeof ANIMATE_RESOLUTIONS)[number], seconds: number) {
  const { perSecond, discounts } = ANIMATE_LANE_PRICES[lane][resolution]
  return seconds * perSecond * (1 - (discounts[seconds] ?? 0))
}

/** Erase or Tweak on a video, as the API prices it: an animation of its length at its resolution (1080p over 720 px on its short side). */
export const videoEditMatchas = (video: { seconds: number; width: number; height: number }) =>
  animateCost('director', Math.min(video.width, video.height) > 720 ? '1080p' : '720p', Math.ceil(video.seconds))

/** How many files of each media type Animate's upload row holds. */
export const ANIMATE_UPLOAD_LIMITS: Record<AnimateMediaType, number> = { image: 30, video: 10, audio: 10 }

/** The most brand memory pictures an Animate sends: step 2 reads every one, so it is kept to Create's limit. */
export const ANIMATE_MAX_MEMORY_PICTURES = 14

/** What Animate's file picker offers. */
export const ANIMATE_UPLOAD_ACCEPT = 'image/*,video/*,audio/*'

/** Whether the browser typed `file` as a picture, video or sound, the three things Animate takes. */
export const isAnimateMedia = (file: File) => /^(image|video|audio)\//.test(file.type)

//This const is used to define the maximum number of seconds for the Animate mode. It is used to validate the total duration of the uploaded media files
//and ensure that they do not exceed these limit.
export const ANIMATE_MEDIA = {
  minSeconds: 2,
  maxTotalSeconds: 30,
  /** Past this a picked video is refused, before the browser tries to read it. */
  maxVideoBytes: 1024 * 1024 * 1024,
  /**
   * The most a prepared video weighs: 15 MB, the most the reference scan can
   * read from a file's URL. Under it, a video that needs no other change is
   * copied as it is; above it, the bitrate is set so the clip lands under it.
   */
  maxVideoUploadBytes: 15 * 1024 * 1024,
  /** The ceiling for a short clip, which the 15 MB alone would let run far higher than it needs. */
  maxVideoBitrate: 8_000_000,
  videoAudioBitrate: 128_000,
  longSide: 1920,
  /** An MP3 or WAV under this once cut is sent as it is; a heavier WAV is rewritten at the settings below. */
  maxAudioUploadBytes: 15 * 1024 * 1024,
  sampleRate: 44100,
  maxChannels: 2,
}
//////////////////////Animate (Mode)//////////////////////////////

/** Create mode's lane pill cycles through these in order, each with what a generation on it costs in matcha. */
export const STILL_LANES: { lane: StillLane; label: string; matchas: number }[] = [
  { lane: 'niche', label: 'Niche', matchas: 1 },
  { lane: 'creative', label: 'Creative', matchas: 1 },
  { lane: 'creative_plus', label: 'Creative+', matchas: 2 },
]

/** The lane pill's tooltip: every lane and its price. */
export const STILL_LANES_TOOLTIP = STILL_LANES.map(
  ({ label, matchas }) => `${label} - ${matchas} matcha${matchas > 1 ? 's' : ''}`,
).join(' · ')

/** The call to action's label when the balance cannot cover the generation. */
export const NEED_MATCHA_LABEL = 'I need more matcha'

/** What Mina says over the brief when that call to action opens the matcha panel. */
export const NEED_MATCHA_LINE =
  'get me more matcha, I need it to create and animate your content. The account will top up automatically after you complete the purchase'

/** Create's call to action while the brief is empty: it takes the user to the brief instead. */
export const DESCRIBE_MORE_LABEL = 'Describe more'

//////////////////////Animate (Mode)//////////////////////////////
/** Animate's call to action while nothing is uploaded: it opens the file picker instead. */
export const ADD_FRAME_LABEL = 'Add frame'
//////////////////////Animate (Mode)//////////////////////////////

/** Whether `credits` covers the generation the studio is currently set up for. */
export function canAffordGeneration(
  credits: number,
  mode: StudioMode,
  lane: (typeof STILL_LANES)[number],
  //////////////////////Animate (Mode)//////////////////////////////
  resolution: (typeof ANIMATE_RESOLUTIONS)[number],
  durationSeconds: number,
  //////////////////////Animate (Mode)//////////////////////////////
) {
  if (mode === 'create') return credits >= lane.matchas
  //////////////////////Animate (Mode)//////////////////////////////
  const cost = animateCost('director', resolution, durationSeconds)
  //////////////////////Animate (Mode)//////////////////////////////
  return credits >= cost
}

/**
 * `uploads` with `url` as the one scene. The picture leaves any other pill too;
 * it is already on R2, so it is marked sent and never deleted on removal.
 */
export function withScene(uploads: StudioUpload[], url: string): StudioUpload[] {
  return [
    ...uploads.filter((entry) => entry.kind !== 'scene' && entry.url !== url),
    { kind: 'scene', url, origin: 'upload', isSent: true },
  ]
}

/**
 * Animate's `uploads` with `url` first, the rest kept in order (one already there only moves): a picture as
 * its start frame, or with `video` (its measured length and frame) a video. It is already on R2, so it is
 * marked sent and never deleted on removal.
 */
export function withFrame(
  uploads: AnimateUpload[],
  url: string,
  video?: { seconds: number; width: number; height: number },
): AnimateUpload[] {
  const entry: AnimateUpload = video
    ? { mediaType: 'video', url, seconds: video.seconds, width: video.width, height: video.height, isSent: true }
    : { mediaType: 'image', url, isSent: true }
  return [entry, ...uploads.filter((other) => other.url !== url)]
}

/**
 * A creation's Animate row back as the studio's: pictures (in order, so the start frame stays first), then
 * videos, then sounds. Marked sent, since that creation still reads them: removing one must not delete it from R2.
 */
export function animateRowUploads({ images = [], videos = [], audios = [] }: AnimateRow): AnimateUpload[] {
  return [
    ...images.map((url) => ({ mediaType: 'image' as const, url, isSent: true })),
    ...videos.map((video) => ({ mediaType: 'video' as const, ...video, isSent: true })),
    ...audios.map((audio) => ({ mediaType: 'audio' as const, ...audio, isSent: true })),
  ]
}

/** An Animate's resolution as the pill's index, the first when it is not one the pill has. */
export const animateResolutionIndex = (resolution?: string) =>
  Math.max(0, ANIMATE_RESOLUTIONS.indexOf(resolution as (typeof ANIMATE_RESOLUTIONS)[number]))

/**
 * What Copycat it writes in the brief. Its last character is an em space: invisible in the textarea and one
 * glyph wide, it is where the brief draws the paw, so the caret and the drawn text keep lining up.
 */
export const COPYCAT_BRIEF = 'copycat  '

/** Where `COPYCAT_BRIEF` stands in the brief, drawn gold with its paw. */
export function copycatRanges(brief: string) {
  return [...brief.matchAll(new RegExp(COPYCAT_BRIEF, 'g'))].map((match) => ({
    start: match.index,
    end: match.index + COPYCAT_BRIEF.length,
    isCopycat: true,
  }))
}

/** A prompt file's extension: the profile downloads it, the studio takes it when dropped. */
export const PROMPT_FILE_EXTENSION = '.mina'
// Followed by "-" and the brief's first words, so the file says what it is for.
export const PROMPT_FILE_NAME = 'Drag and drop this file in mina'

/** What Mina says over the brief, in green, once a dropped prompt file has been tried. */
export const PROMPT_FILE_LINES = {
  unreadable: "That .mina file couldn't be read. Make sure it's a Mina prompt file.",
  loaded: 'Restored your settings from the .mina file.',
}

/**
 * A whole setup — a creation's own, or a prompt file's — as the studio keeps
 * it: the ratio becomes the pill's position and landscape flip, and a lane or
 * ratio the pills do not have falls back to their first.
 *
 * The brief comes back whole, with no locked strip: the API stores the locked
 * line appended to it, so the two cannot be told apart.
 */
export function studioSetup({
  brief,
  lane,
  aspectRatio = '',
  uploads,
}: StudioSetup): Omit<
  StudioSession,
  | 'studioSessionId'
  | 'generations'
  | 'brandMemoryPicked'
  | 'brandMemoryDismissed'
  | 'isBrandMemoryGuessQuiet'
  //////////////////////Animate (Mode)//////////////////////////////
  | 'animateUploads'
  | 'resolutionIndex'
  | 'durationSeconds'
  | 'isSoundOn'
  //////////////////////Animate (Mode)//////////////////////////////
  | 'mode'
> {
  const flipped = aspectRatio.split(':').reverse().join(':')
  const ratioIndex = Math.max(
    0,
    STUDIO_RATIOS.findIndex(({ value }) => value === aspectRatio || value === flipped),
  )

  return {
    brief,
    locked: '',
    // That creation still reads them, so removing one must not delete it from R2.
    uploads: uploads.map((upload) => ({ ...upload, isSent: true })),
    lane: STILL_LANES.find((entry) => entry.lane === lane)?.lane ?? 'niche',
    ratioIndex,
    isLandscape: aspectRatio !== flipped && STUDIO_RATIOS[ratioIndex]!.value === flipped,
  }
}

/** Up to `count` items of `list`, picked at random. */
export function pickRandom<T>(list: readonly T[], count: number) {
  return [...list].sort(() => Math.random() - 0.5).slice(0, count)
}

/** The three "+" pills, their hover tooltip, and what the upload row asks for under each. */
export const UPLOAD_KINDS: { kind: UploadKind; label: string; tooltip: string; title: string }[] = [
  {
    kind: 'scene',
    label: 'Scene',
    tooltip: 'Scene / Composition / Vibe',
    title: 'Add scene or inspiration',
  },
  {
    kind: 'logo',
    label: 'Logo',
    tooltip: 'Logo / Label / Icon / Text / Design',
    title: 'Add logo, label, icon, text, packaging or design',
  },
  {
    kind: 'product',
    label: 'Product',
    tooltip: 'Product / Element / Texture / Material',
    title: 'Add product, logo, elements, video, sound or references',
  },
]

/** How many pictures each "+" pill holds; its "+" card goes once that many are in. */
export const UPLOAD_LIMITS: Record<UploadKind, number> = { scene: 1, logo: 4, product: 8 }

/** The most pictures one Create sends, uploads and brand memories together (lib/brandMemory's pickCreatePictures). */
export const CREATE_MAX_PICTURES = 14

/**
 * How a picked picture is prepared before it is uploaded. Past `maxBytes` it
 * is refused; past `reduceAbove` or `targetSide` it is re-encoded (WebP when
 * it has transparency, JPEG otherwise) and shrunk to `targetSide`, however
 * big it is; under `minSide` it is stretched to `upscaleSide` so the AI can
 * read it. Sides are the longest side, in pixels.
 */
export const UPLOAD_PREP = {
  maxBytes: 48 * 1024 * 1024,
  reduceAbove: 2 * 1024 * 1024,
  targetSide: 2160,
  minSide: 300,
  upscaleSide: 512,
  quality: 0.9,
  /** Uploaded as they are when small enough; anything else (HEIC, AVIF, GIF…) is converted. */
  keptTypes: ['image/jpeg', 'image/png', 'image/webp'],
}

/** Why a picked picture was refused, shown under its upload row. */
export const UPLOAD_ERRORS = {
  tooHeavy: (name: string) => `${name} is over 48 MB — pick a lighter image.`,
  unreadable: (name: string) => `${name} can't be read — try a JPEG, PNG or WebP.`,
  failed: (name: string) => `${name} could not be uploaded — try again.`,
  full: (limit: number) => `This panel is full (${limit} files). remove one to add another.`,
  overLimit: `That's more than ${CREATE_MAX_PICTURES} pictures, a lot for me to take in at once. I'll work with the ${CREATE_MAX_PICTURES} that matter most and set the rest aside.`,
  //////////////////////Animate (Mode)//////////////////////////////
  unreadableMedia: (name: string) => `${name} can't be read — try another file.`,
  tooHeavyVideo: (name: string) => `${name} is over 1 GB — pick a lighter video.`,
  trimmed: (mediaType: TimedMediaType, name: string) =>
    `Your ${MEDIA_WORDS[mediaType]} add up to more than ${ANIMATE_MEDIA.maxTotalSeconds}s, so I trimmed ${name} to fit.`,
  lengthened: (mediaType: TimedMediaType, name: string) =>
    `${name} is under ${ANIMATE_MEDIA.minSeconds}s, so I ${mediaType === 'audio' ? 'added silence' : 'held its last frame'} to reach ${ANIMATE_MEDIA.minSeconds}s.`,
  noTimeLeft: (mediaType: TimedMediaType) =>
    `Your ${MEDIA_WORDS[mediaType]} already fill the ${ANIMATE_MEDIA.maxTotalSeconds}s. Remove one to add another.`,
  tooShort: (name: string) => `${name} is under ${ANIMATE_MEDIA.minSeconds}s — add a clip of ${ANIMATE_MEDIA.minSeconds}s or more.`,
  //////////////////////Animate (Mode)//////////////////////////////
}

//////////////////////Animate (Mode)//////////////////////////////
/** The kinds that are measured in seconds. */
type TimedMediaType = Exclude<AnimateMediaType, 'image'>

const MEDIA_WORDS: Record<TimedMediaType, string> = { video: 'videos', audio: 'sounds' }
//////////////////////Animate (Mode)//////////////////////////////

/** The Create call to action while pictures are still uploading. */
export const UPLOADING_LABEL = 'Uploading...'

/**
 * The ratio pill cycles through these in order, starting on the first. Held,
 * it flips to landscape: the same ratio turned on its side (9:16 → 16:9),
 * under `landscapeLabel`.
 */
export const STUDIO_RATIOS: { value: Ratio; label: string; landscapeLabel: string; platform: MmaPlatform }[] = [
  { value: '9:16', label: 'Tiktok/Reel', landscapeLabel: 'Banner', platform: 'tiktok' },
  { value: '3:4', label: 'Post', landscapeLabel: 'Post', platform: 'instagram-post' },
  { value: '2:3', label: 'Printing', landscapeLabel: 'Printing', platform: 'print' },
  { value: '1:1', label: 'Square', landscapeLabel: 'Square', platform: 'square' },
]

/** The ratio the pill shows: the picked one, turned on its side when flipped to landscape. */
export function studioRatio(ratioIndex: number, isLandscape: boolean) {
  const { value } = STUDIO_RATIOS[ratioIndex]!

  return (isLandscape ? value.split(':').reverse().join(':') : value) as AspectRatio
}

/**
 * The ratio pill's icon for each ratio it can show, portrait and landscape.
 * Matched on the shape each file draws, which is not always the ratio in its
 * name (`ratio-3-2-printing.svg` draws a 3:4 portrait, for one).
 */
export const RATIO_ICONS: Record<string, string> = {
  '9:16': '/assets/icons/ratio-9-16-tiktok-instagram.svg',
  '16:9': '/assets/icons/ratio-9-16-youtube.svg',
  '3:4': '/assets/icons/ratio-3-2-printing.svg',
  '4:3': '/assets/icons/ratio-2-3-billboard.svg',
  '2:3': '/assets/icons/ratio-4-3-post.svg',
  '3:2': '/assets/icons/ratio-3-4-banner.svg',
  '1:1': '/assets/icons/ratio-1-1-square.svg',
}

/** How long the ratio pill must be held to flip between portrait and landscape. */
export const RATIO_HOLD_MS = 500

/** Stand-ins for the library preview until the library itself exists. */
export const LIBRARY_PREVIEW_URLS = [
  'https://assets.faltastudio.com/Website%20Assets/Login%20Carousel/1784405424955-mina-v3-15.png',
  'https://assets.faltastudio.com/Website%20Assets/Login%20Carousel/1784405408382-mina-v3-3.png',
  'https://assets.faltastudio.com/Website%20Assets/Login%20Carousel/1784405451406-mina-v3-51.png',
]

/** The scene library's filter pills. Each matches any picture whose title or keywords contain it. */
export const SCENE_LIBRARY_FILTERS = [
  'Artisan',
  'Fashion',
  'Perfumery',
  'Jewelry',
  'Beauty',
  'Body Care',
  'Model',
  'Product',
]

/** Both libraries: pictures per row, each row closed by a rule. */
export const LIBRARY_PER_ROW = 7

/** At most this many pictures are ever visible at once; the rest wait, hidden, to be hovered. */
export const SCENE_LIBRARY_MAX_VISIBLE = 35

export const CONTENT_LIBRARY_MAX_VISIBLE = 11

export const CREATOR_LIBRARY_MAX_VISIBLE = 28


/**
 * A library's list before its query has data. One shared array, not a fresh
 * `[]` each render: the libraries re-deal which items are visible whenever the
 * list changes identity, and a new empty list every render would loop.
 */
export const NO_LIBRARY_ITEMS: never[] = []

/** The CSS width a library's large preview is asked for at: its column's size, so it stays sharp there. */
export const libraryPreviewWidth = () => Math.max(window.innerWidth * 0.3, window.innerHeight * 0.75)

/** How long a hovered picture stays in before others fade out to bring the count back down. */
export const LIBRARY_HIDE_DELAY_MS = 2500

export const BRIEF_MAX_LENGTH = 10000

/** The brief keeps its full type size up to this many characters. */
export const BRIEF_SHRINK_FROM = 700

/** Past that, the type loses 1px for every this many characters, down to its floor. */
export const BRIEF_CHARS_PER_PX = 40



/////////////////////////THESE ARE FOR THE STUDIO'S RIGHT PANEL FINGERTIPS CONSTANTS THAT WE USE TO KNOW WHICH FINGERTIP IS BEING INTERACTED WITH WHEN WE ARE HOVERING./////////////////////////
/** How far down the studio's right panel its fingertips reach, as a fraction of its height. */
const FINGERTIP_BAND = 0.1

/** Below the band, how far in from each side the panel pages rather than zooms, as a fraction of its width. */
const PAGE_ZONE = 0.3

/**
 * The fingertips along the top of the studio's right panel, left to right: each
 * reaches across to `until`, a fraction of the panel's width. The gap between
 * edit and copy has none, so the picture's zoom carries on through it.
 */
const FINGERTIPS: { until: number; fingertip: Fingertip | null }[] = [
  { until: 0.15, fingertip: 'delete' },
  { until: 0.45, fingertip: 'edit' },
  { until: 0.6, fingertip: null },
  { until: 0.75, fingertip: 'copy' },
  { until: 0.9, fingertip: 'download' },
  { until: 1, fingertip: 'like' },
]

/** Over a video, how far down the panel the pin starts, as a fraction of its height: from there to the player's controls. */
const PIN_ZONE = 0.75

//This method returns the fingertip that is being hovered over based on the x and y coordinates of the mouse.
//Over a video, the strip just above its timeline is the pin, which downloads the frame on show.
export function fingertipAt(x: number, y: number, isVideo = false): Fingertip | null {
  if (isVideo && y > PIN_ZONE) return 'pin'
  if (y > FINGERTIP_BAND) return x < PAGE_ZONE ? 'prev' : x > 1 - PAGE_ZONE ? 'next' : null

  return FINGERTIPS.find((entry) => x <= entry.until)?.fingertip ?? null
}

/////////////////////////THESE ARE FOR THE STUDIO'S RIGHT PANEL FINGERTIPS CONSTANTS THAT WE USE TO KNOW WHICH FINGERTIP IS BEING INTERACTED WITH WHEN WE ARE HOVERING./////////////////////////

/**
 * The ratio pill closest to a `width` × `height` picture or video, portrait or landscape: the studio sets it
 * when a scene or a start frame is chosen, so the result keeps that file's shape. Shapes are compared on a
 * log scale, so 2:1 and 1:2 are as far from 1:1.
 */
export function ratioPillFor(width: number, height: number) {
  const shape = (ratio: string) => {
    const [w, h] = ratio.split(':').map(Number)
    return Math.abs(Math.log(w! / h!) - Math.log(width / height))
  }
  const pills = STUDIO_RATIOS.flatMap(({ value }, ratioIndex) => [
    { ratioIndex, isLandscape: false, distance: shape(value) },
    { ratioIndex, isLandscape: true, distance: shape(value.split(':').reverse().join(':')) },
  ])

  return pills.reduce((best, pill) => (pill.distance < best.distance ? pill : best))
}
