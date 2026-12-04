import type { PickedBrandMemoryPictures } from './brandMemory.types'

export type StudioMode = 'create' | 'animate'

/** Right Studio bottom bar tools */
export type EditTool = 'Erase' | 'Expand' | 'No Background' | 'No Subject' | 'SVG' | 'Prompt'

/** Right Studio bottom bar tools over a video */
export type VideoEditTool = 'Erase' | 'Prompt' | 'FPS' | 'Resolution' | 'Crop' | 'GIF'

/** The video tools that open a bar of their own: all of them now. Erase and Prompt share their names with the picture tools. */
export type VideoToolBar = VideoEditTool

/** Expand's or Crop's ratio: one of the studio's ratios, by its place in STUDIO_RATIOS, turned on its side when landscape. */
export interface PickedRatio {
  ratioIndex: number
  isLandscape: boolean
}

/** One point of an Erase area, from 0 to 100 across and down the picture, so it keeps its place at any size. */
export interface ErasePoint {
  x: number
  y: number
}

//** The kind of upload, which determines which library it can be picked from. */
export type UploadKind = 'scene' | 'logo' | 'product'

/**
 * Erase or Tweak (`Prompt`) on one of Mina's videos, and the user's note: `tool` picks the route
 * (`POST /api/fingertips/video-erase` or `video-tweak`) and is not sent.
 */
export interface VideoEditRequest {
  tool: 'Erase' | 'Prompt'
  videoUrl: string
  brief: string
}

/** What Edit FPS is sent (`POST /api/fingertips/fps`): the video on show, and the frame rate it is made into. */
export interface FpsRequest {
  videoUrl: string
  fps: 12 | 24 | 30 | 60 | 120
}

///** One picture added under a "+" pill, in the order it was added. */
/** What the prompt block can ask of its brief through `ref`. */
export interface MinaBlockUserBriefHandle {
  /**
   * Replaces the whole brief: `locked` goes in the locked strip (an empty one
   * leaves nothing locked) and `brief` in the editable text above it.
   */
  setupBrief: (locked: string, brief: string) => void
  /** Puts the caret in the brief, as a click on it would. */
  focus: () => void
}

export interface MinaBlockHandle {
 // The long animation that brings in the full block, or the simple one once it has opened.
  animate: () => void
 // This is the same as the "+ Scene" pill in the right panel: it opens the file picker and adds the chosen picture to the uploads of the scene.
  OpenFilePickerScene: () => void
  //////////////////////Animate (Mode)//////////////////////////////
  // The same as Animate's "+" and its "Frames & elements" pill: opens the block and the file picker for images, videos and sounds.
  openAnimatePicker: () => void
  //////////////////////Animate (Mode)//////////////////////////////
  // Takes a picture out of the uploads, the same as clicking it in the upload row.
  removeUpload: (url: string) => void
  // Opens the block on the scene pill's upload row, as picking a scene does, without the file picker.
  showScene: () => void
  // Set Frame: opens the block and puts this picture or video, already on R2, first in Animate's row.
  setFrame: (url: string) => void
  // Mina unticks these brand memories in the pill, for a Create that sent them without using them.
  untickMemories: (mgIds: string[]) => void
  // Mina says this line in pink over the brief, as a warning.
  sayWarning: (line: string) => void
}

/** What Mina is talking about while she types in the brief: a Create, an Animate, or an edit tool (fingertips). */
export type MinaFlow = 'create' | 'animate' | 'fingertips'

/** What an edit tool is sent (`POST /api/fingertips/<tool>`). */
export interface FingertipsRequest {
  /** The picture being edited, on our R2. */
  imageUrl: string
  /** Vectorize All: every picture of the carousel, sent to the tool's `-all` route instead. */
  imageUrls?: string[]
  /** Tweak's note: what to change. Ignored by the other tools. */
  brief: string
  lane: StillLane
  /** The ratio pill's, for the picture's SEO only: the edit keeps the picture's own shape. */
  aspectRatio: AspectRatio
  platform: MmaPlatform
  /** Erase only: the mask drawn from its areas, as a PNG data URL. */
  mask?: string
}

/** What Edit Crop is sent (`POST /api/fingertips/crop`): the video on show, and the part kept as fractions (0 to 1) of it. */
export interface CropRequest {
  videoUrl: string
  x: number
  y: number
  width: number
  height: number
}

/** What Edit GIF is sent (`POST /api/fingertips/gif`): the video on show, and the GIF's width in pixels. */
export interface GifRequest {
  videoUrl: string
  width: 480 | 1080
}

/** What Edit Resolution is sent (`POST /api/fingertips/resolution`): the video on show, and the resolution it is made into. */
export interface ResolutionRequest {
  videoUrl: string
  resolution: '720p' | '1080p' | '4k'
}

///** One picture added under a "+" pill, in the order it was added. */
export interface StudioUpload {
  kind: UploadKind
  /** Its R2 URL — or, while `isUploading`, the browser's local preview of the picked file. */
  url: string
  origin: 'upload' | 'scene_library'
  isUploading?: boolean
  /** Sent in a Create: removing it leaves it on R2, where that generation still reads it. */
  isSent?: boolean
}

//////////////////////Animate (Mode)//////////////////////////////
/** What Animate mode's single upload row takes. */
export type AnimateMediaType = 'image' | 'video' | 'audio'

/** One file added in Animate mode, in the order it was added. */
export interface AnimateUpload {
  mediaType: AnimateMediaType
  /** Its R2 URL — or, while `isUploading`, the browser's local preview of the prepared file. */
  url: string
  /** How long a video or a sound lasts once prepared, so the 30s totals can be kept. */
  seconds?: number
  /** A video's frame, in pixels, so the API knows the shape the render keeps. */
  width?: number
  height?: number
  isUploading?: boolean
  /** Sent in an Animate: removing it leaves it on R2, where that generation still reads it. */
  isSent?: boolean
}

/** A video or a sound ready to upload, and what was changed to fit the limits. */
export interface PreparedMedia {
  blob: Blob
  seconds: number
  change?: 'trimmed' | 'lengthened'
  /** A video's frame as displayed, in pixels. */
  width?: number
  height?: number
}

/** An animation style, each with its own price. Director is the only one for now. */
export type AnimateLane = 'director'

/** What an Animate sends (`POST /api/mma/animate`). */
export interface AnimateRequest {
  brief: string
  lane: AnimateLane
  isSoundOn: boolean
  resolution: '480p' | '720p' | '1080p'
  durationSeconds: number
  aspectRatio: AspectRatio
  platform: MmaPlatform
  /** In the row's order: the first is the start frame. */
  images: string[]
  /** `width` and `height` only when the studio measured them. */
  videos: { url: string; seconds: number; width?: number; height?: number }[]
  audios: { url: string; seconds: number }[]
  /** The brand memories in use, as references only: never a frame. */
  brandMemories: PickedBrandMemoryPictures[]
}

/** The part of an Animate the prompt block holds: its pills, its files and the brand memories in use. */
export type AnimatePicked = Pick<
  AnimateRequest,
  'isSoundOn' | 'resolution' | 'durationSeconds' | 'images' | 'videos' | 'audios' | 'brandMemories'
>
//////////////////////Animate (Mode)//////////////////////////////

/** Create mode's settings, kept in sessionStorage so a refresh does not lose them. */
export interface StudioSession {
  brief: string
  locked: string
  uploads: StudioUpload[]
  //////////////////////Animate (Mode)//////////////////////////////
  animateUploads: AnimateUpload[]
  /** Animate's pills: an index of ANIMATE_RESOLUTIONS, the length picked in seconds, and the sound switch. */
  resolutionIndex: number
  durationSeconds: number
  isSoundOn: boolean
  //////////////////////Animate (Mode)//////////////////////////////
  /** The mode the studio is on, so a Re-create can open the one its creation was made in. */
  mode: StudioMode
  lane: StillLane
  ratioIndex: number
  isLandscape: boolean
  /** This tab's studio session. Gone with the tab, so a reopened one starts a new session row. */
  studioSessionId: string
  /** The R2 URLs of the pictures this tab's Creates made, newest first. */
  generations: string[]
  /** Brand memory ids ticked by hand in the pill's list. */
  brandMemoryPicked: string[]
  /** Brand memory ids unticked in the pill's list: the brief no longer attaches them, even by full name. */
  brandMemoryDismissed: string[]
  /** True once anything was unticked: the brief stops guessing for the rest of the tab. */
  isBrandMemoryGuessQuiet: boolean
}

/**
 * What a fingertip over the carousel does: along the top, left to right, then
 * paging on the two sides below.
 */
export type Fingertip = 'delete' | 'edit' | 'copy' | 'download' | 'like' | 'prev' | 'next' | 'pin'

/**
 * The fingertips a page switches on in its carousel, with what each does. The
 * carousel draws and reads them; the page decides what they do.
 */
export interface CarouselFingertips {
  /** Only Mina's own pictures can be liked; elsewhere the top right zooms like the rest. */
  canLike: boolean
  isLiked: boolean
  /** Whole in its own ratio, rather than filling the carousel. */
  isFitted: boolean
  onZoom: () => void
  onLike: () => void
  onDownload: () => void
  /** The copy fingertip and a quick right-click: the picture itself, or with `video`, the frame that video is on. */
  onCopy: (video?: HTMLVideoElement) => void
  /** The pin, just above a video's timeline: downloads the frame `video` has reached. */
  onDownloadFrame: (video: HTMLVideoElement) => void
  /** The right button held past a second: the picture's share link. */
  onCopyLink: () => void
  onEdit: () => void
  onDelete: () => void
}

/**
 * One line Mina says over the brief, until the user goes back to it. Its tone
 * picks the colour: `warning` (pink) for a picture refused, `info` (Mina's green)
 * for the rest, a prompt file that could not be read included.
 */
export interface MinaNote {
  line: string
  tone: 'info' | 'warning'
}

/**
 * A whole studio setup to load: a creation's own (Re-create), or a prompt
 * file's. Lane and ratio stay loose, since older creations may hold values
 * the pills no longer have.
 */
export interface StudioSetup {
  brief: string
  lane?: string
  aspectRatio?: string
  uploads: Pick<StudioUpload, 'kind' | 'url' | 'origin'>[]
}

/** What `POST /api/prompt-files/import` reads out of a `.mina` file. Same as the API's `PromptFileInputs`. */
export interface PromptFileInputs extends StudioSetup, AnimateRow {
  /** Files made before it was written are Create's. */
  mode?: StudioMode
  lane: StillLane
  platform: MmaPlatform
  aspectRatio: AspectRatio
  /** An Animate's pills, each missing when its creation did not keep it. */
  resolution?: string
  durationSeconds?: number
  isSoundOn?: boolean
}

/** An Animate's upload row as a creation keeps it: by kind, the pictures in their order. */
export interface AnimateRow {
  images?: string[]
  videos?: Pick<AnimateUpload, 'url' | 'seconds' | 'width' | 'height'>[]
  audios?: Pick<AnimateUpload, 'url' | 'seconds'>[]
}

/** Where the output is meant to go, read off the ratio picked in the studio. Same as the API's. */
export type MmaPlatform = 'tiktok' | 'instagram-post' | 'print' | 'square'

/** The ratio on the studio's ratio pill, landscape flip included. Same as the API's. */
export type AspectRatio = '9:16' | '16:9' | '3:4' | '4:3' | '2:3' | '3:2' | '1:1'

/** Create mode's lane pill: Niche, Creative or Creative+. Same as the API's. */
export type StillLane = 'niche' | 'creative' | 'creative_plus'

/** `POST /api/mma/still`: the generation it started and the balance after its charge. */
export interface StillGenerationResult {
  generationId: string
  credits: number
}

/**
 * A generation's `mg_mma_status`: the step its pipeline is on, which picks what
 * Mina types in the brief meanwhile. Same as the API's.
 */
export type MmaStatus = 'progressing' | 'scanning' | 'prompting' | 'generating' | 'done' | 'error'

/** A running generation as the studio polls it: its step, and its picture once done. */
export interface GenerationProgress {
  status: MmaStatus
  /** Empty until the generation is done. */
  outputUrl: string
  /** The brand memories the Create sent but step 1 left out. */
  unusedMemoryIds: string[]
}
