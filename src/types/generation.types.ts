import type { AnimateUpload } from './studio.types'

/** The aspect ratios a creation can be rendered at, keyed off `mg_platform`. */
export type Ratio = '2:3' | '1:1' | '9:16' | '3:4'

/** What the archive filters are currently set to. `all` is each one's resting state. */
export type TimeFilter = 'all' | 'today' | '7d' | '30d'
export type ModeFilter = 'all' | 'motion' | 'still'
export type RatioFilter = 'all' | Ratio
export type ArchiveLayout = 'editorial' | 'library'

/** The `mg_mma_vars` of an edit tool's generation (`mg_mma_mode` "fingertips"): its input picture. Same as the API's. */
export interface FingertipsMmaVars {
  mode: 'fingertips'
  assets: { product_image_url: string }
  inputs: { image: string; preserve_alpha: boolean; mask_image?: string }
  meta: { billing: { matchas: number } }
  modelKey: string
}

/** The slice of `mg_mma_vars` the archive reads — the rest of the blob is the studio's. */
export interface GenerationVars {
  /** `still` or `video`. Which lane and resolution key below apply hangs on it. */
  mode?: string
  inputs?: {
    brief?: string
    still_lane?: string
    video_lane?: string
    /** A still's resolution. A clip records its own under `mode`. */
    resolution?: string
    mode?: string
    aspect_ratio?: string
    /** An Animate's own, as it was asked for: the sound pill, the length, and the upload row by kind. */
    generate_audio?: boolean
    duration_sec?: number
    image_urls?: string[]
    videos?: Pick<AnimateUpload, 'url' | 'seconds' | 'width' | 'height'>[]
    audios?: Pick<AnimateUpload, 'url' | 'seconds'>[]
  }
  meta?: {
    /** An Animate's also hold the resolution and length it was charged for, the only settings older ones kept. */
    billing?: { matchas?: number; resolution?: string; duration_sec?: number }
    /** MMA step 1's reading of every picture sent, in the order they were added. */
    create_asset_plan?: {
      items?: {
        /** The R2 picture behind Cloudflare's image resizing. */
        url: string
        /** The pill it came in under; the product pill is `featured_asset`. */
        slot_hint: 'scene' | 'logo' | 'featured_asset'
        origin: 'upload' | 'scene_library'
      }[]
    }
  }
}

/** A `mega_generations` row whose `mg_record_type` is `generation`. */
export interface MegaGeneration {
  mg_id: string
  mg_record_type: string
  mg_pass_id: string
  mg_generation_id: string | null
  /** `still` or `video`, though the casing in the table is not consistent. */
  mg_mma_mode: string | null
  mg_mma_status: string | null
  mg_status: string | null
  mg_mma_vars: GenerationVars | null
  mg_prompt: string | null
  mg_output_url: string | null
  mg_meta: unknown
  mg_created_at: string
  mg_updated_at: string
  mg_session_id: string | null
  /** `tiktok`, `print`, `square` or `instagram-post` — what the ratio is derived from. */
  mg_platform: string | null
  mg_title: string | null
  mg_type: string | null
}
