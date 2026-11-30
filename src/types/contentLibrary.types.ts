/**
 * `content_library.recreate` — the whole studio setup a template loads. Only what Animate uses is typed,
 * each setting optional since the rows were written by the old system. The keys are the rows' own (the
 * `kling_` ones too); `contentTemplate` (lib/studio) renames them for the rest of the code.
 */
export interface ContentLibraryRecreate {
  mode: string
  brief: string
  assets: {
    frame_urls?: string[]
    kling_start_image_url?: string
    frame_reference_image_urls?: string[]
  }
  settings: {
    aspect_ratio?: string
    /** A resolution ("720p") on some rows, an old engine's quality ("pro") on others. */
    kling_quality?: string
    generate_audio?: boolean
    motion_duration_sec?: number
  }
}

/** A row of the Supabase `content_library` table. */
export interface ContentLibraryItem {
  id: string
  title: string
  /** The video itself. */
  url: string
  /** The still shown in place of the video until it is hovered. */
  thumbnail_url: string
  asset_ref: string | null
  content_type: 'Cinematic' | 'Motion' | 'Trend' | 'Commercial' | 'ASMR' | null
  keywords: string[] | null
  tags: string[] | null
  recreate: ContentLibraryRecreate | null
  /** 1 is the top of the list. */
  sort_order: number
  is_active: boolean
  created_at: string
  updated_at: string
}
