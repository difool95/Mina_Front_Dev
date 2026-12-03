import { FINGERTIPS_PATHS } from '@/lib/studio'
import type { CropRequest, EditTool, FingertipsRequest, FpsRequest, GifRequest, ResolutionRequest, StillGenerationResult, VideoEditRequest } from '@/types'

import { apiPost } from './api.client'

/**
 * Starts one of the right panel's edit tools on a picture. The API charges it,
 * writes the generation row and starts the edit, then answers
 * at once: the studio follows the generation as it does a Create's.
 */
export function startFingertips(token: string, tool: EditTool, body: FingertipsRequest) {
  // Several pictures (Vectorize All) go to the tool's "all" route, which answers `generationIds`, one per picture.
  const path = body.imageUrls ? `${FINGERTIPS_PATHS[tool]}-all` : FINGERTIPS_PATHS[tool]

  return apiPost<StillGenerationResult & { generationIds?: string[] }>(`/api/fingertips/${path}`, token, body)
}

/** Starts Edit Crop on a video: free, like the GIF; the studio follows the generation as it does an edit's. */
export function startCrop(token: string, body: CropRequest) {
  return apiPost<StillGenerationResult>('/api/fingertips/crop', token, body)
}

/** Starts Edit Resolution on a video: an upscale is charged (priced by the API from the video), a downscale is free. */
export function startResolution(token: string, body: ResolutionRequest) {
  return apiPost<StillGenerationResult>('/api/fingertips/resolution', token, body)
}

/** Starts Edit FPS on a video: a higher frame rate is charged (priced by the API from the video), a lower one is free. */
export function startFps(token: string, body: FpsRequest) {
  return apiPost<StillGenerationResult>('/api/fingertips/fps', token, body)
}

/** Starts Erase or Tweak on one of Mina's videos: charged as an Animate of its length (priced by the API from the video). */
export function startVideoEdit(token: string, { tool, ...body }: VideoEditRequest) {
  return apiPost<StillGenerationResult>(`/api/fingertips/${tool === 'Erase' ? 'video-erase' : 'video-tweak'}`, token, body)
}

/** Starts Edit GIF on a video: free, so nothing is charged; the studio follows the generation as it does an edit's. */
export function startGif(token: string, body: GifRequest) {
  return apiPost<StillGenerationResult>('/api/fingertips/gif', token, body)
}
