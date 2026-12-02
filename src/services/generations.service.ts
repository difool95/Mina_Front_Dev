import { isMotion } from '@/lib/generations'
import { originalUrl } from '@/lib/media'
import type {
  AnimateRequest,
  AspectRatio,
  PickedBrandMemoryPictures,
  GenerationProgress,
  MmaPlatform,
  MmaStatus,
  StillGenerationResult,
  StillLane,
  StudioUpload,
} from '@/types'
import type { MegaGeneration } from '@/types/generation.types'

import { apiPost } from './api.client'
import { supabase } from './supabase.client'

/**
 * Asks the API to start a Create generation: it writes the rows, charges the
 * matcha and starts MMA. The pictures go as their R2 URLs, uploaded when picked.
 */
export function startStillGeneration(
  token: string,
  body: {
    studioSessionId: string
    platform: MmaPlatform
    aspectRatio: AspectRatio
    lane: StillLane
    brief: string
    uploads: Pick<StudioUpload, 'kind' | 'url' | 'origin'>[]
    brandMemories: PickedBrandMemoryPictures[]
  },
) {
  return apiPost<StillGenerationResult>('/api/mma/still', token, body)
}

//////////////////////Animate (Mode)//////////////////////////////
//This method starts an Animate generation.
export function startAnimateGeneration(token: string, body: AnimateRequest & { studioSessionId: string }) {
  return apiPost<StillGenerationResult>('/api/mma/animate', token, body)
}
//////////////////////Animate (Mode)//////////////////////////////

//this method returns the status of a generation, the output url, including the unused brand memories that were not used in the generation
export async function getGenerationStatus(generationId: string): Promise<GenerationProgress> {
  const { data, error } = await supabase
    .from('mega_generations')
    .select('mg_mma_status, mg_output_url, unused_ids:mg_mma_vars->meta->product_memory_resolution->unused_ids')
    .eq('mg_id', `generation:${generationId}`)
    .single()

  if (error) throw new Error(error.message)

  const unusedIds = (data.unused_ids ?? []) as string[]

  return {
    status: data.mg_mma_status as MmaStatus,
    outputUrl: data.mg_output_url ?? '',
    unusedMemoryIds: unusedIds.map((id) => `product:${id}`),
  }
}

/** The columns the archive renders. `mega_generations` holds far more. */
const COLUMNS =
  'mg_id, mg_record_type, mg_pass_id, mg_generation_id, mg_mma_mode, mg_mma_status, mg_status, mg_mma_vars, mg_prompt, mg_output_url, mg_meta, mg_created_at, mg_updated_at, mg_session_id, mg_platform, mg_title, mg_type'

/** A finished creation's status: `done` from this API, `succeeded` on rows the old system wrote. */
const FINISHED_STATUSES = ['done', 'succeeded']

/**
 * Everything this user has made, newest first: only finished creations, so one
 * still running or that failed never shows.
 *
 * `mega_generations` is the platform's whole event log, so the record type has
 * to be pinned as well as the owner — without it this returns their credit
 * transactions and sessions too.
 */
export async function getGenerations(userId: string) {
  const { data, error } = await supabase
    .from('mega_generations')
    .select(COLUMNS)
    .eq('mg_pass_id', `pass:user:${userId}`)
    .eq('mg_record_type', 'generation')
    .in('mg_status', FINISHED_STATUSES)
    .in('mg_mma_status', FINISHED_STATUSES)
    .order('mg_created_at', { ascending: false })

  if (error) throw new Error(error.message)

  return (data ?? []) as unknown as MegaGeneration[]
}


export async function deleteGeneration(mgId: string) {
  const at = new Date().toISOString()
  const { error } = await supabase
    .from('mega_generations')
    .update({ mg_status: 'deleted', mg_mma_status: 'deleted', deleted_since: at, mg_updated_at: at })
    .eq('mg_id', mgId)

  if (error) throw new Error(error.message)
}

/**
 * A like is an `mma_event` row rather than a column on the creation, so the
 * three functions below all work the same seam: same owner, same creation, and
 * `event_type` read out of the meta blob — `mega_generations` carries many
 * other kinds of event for the same creation.
 */
const LIKE_EVENT = { mg_record_type: 'mma_event', 'mg_meta->>event_type': 'like' }

/** The creations this user has liked, as generation ids. */
export async function getLikedGenerationIds(userId: string) {
  const { data, error } = await supabase
    .from('mega_generations')
    .select('mg_generation_id')
    .eq('mg_pass_id', `pass:user:${userId}`)
    .match(LIKE_EVENT)

  if (error) throw new Error(error.message)

  return new Set((data ?? []).map((row) => row.mg_generation_id as string))
}

export async function likeGeneration(generation: MegaGeneration, userId: string) {
  const at = new Date().toISOString()

  const { error } = await supabase.from('mega_generations').insert({
    mg_id: `mma_event:${crypto.randomUUID()}`,
    mg_record_type: 'mma_event',
    mg_pass_id: `pass:user:${userId}`,
    mg_generation_id: generation.mg_generation_id,
    mg_parent_id: `generation:${generation.mg_generation_id}`,
    mg_meta: {
      payload: {
        url: generation.mg_output_url,
        result_type: isMotion(generation) ? 'video' : 'image',
      },
      event_type: 'like',
    },
    mg_created_at: at,
    mg_updated_at: at,
  })

  if (error) throw new Error(error.message)
}

/**
 * Deletes every like this user holds on the creation, not just one: older code
 * added a row per press without ever removing them, so the table has stacks of
 * them to clear.
 */
export async function unlikeGeneration(generationId: string, userId: string) {
  const { error } = await supabase
    .from('mega_generations')
    .delete()
    .eq('mg_pass_id', `pass:user:${userId}`)
    .eq('mg_generation_id', generationId)
    .match(LIKE_EVENT)

  if (error) throw new Error(error.message)
}

export async function copyLink(link: string) {
  await navigator.clipboard.writeText(link)
}

/** The frame `video` is on, read from the original: the resized copy it plays has no CORS header, so a canvas cannot read it. */
async function readableFrame(video: HTMLVideoElement) {
  const copy = Object.assign(document.createElement('video'), { crossOrigin: 'anonymous', muted: true, src: originalUrl(video.currentSrc) })
  await new Promise((loaded) => copy.addEventListener('loadeddata', loaded, { once: true }))
  copy.currentTime = video.currentTime
  await new Promise((seeked) => copy.addEventListener('seeked', seeked, { once: true }))

  return copy
}

/** Repaints a blob, or the frame a video is on, as a PNG, the one image type clipboards reliably accept. */
async function toPng(source: Blob | HTMLVideoElement) {
  const bitmap = await createImageBitmap(source instanceof HTMLVideoElement ? await readableFrame(source) : source)
  const canvas = document.createElement('canvas')

  canvas.width = bitmap.width
  canvas.height = bitmap.height
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0)

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (png) => (png ? resolve(png) : reject(new Error('Could not encode the image'))),
      'image/png',
    )
  })
}

/**
 * Puts the creation itself on the clipboard, ready to paste into anything that
 * takes an image.
 *
 * No browser will hold a video on the clipboard, so a video on show is given as
 * its element instead, and the frame it has reached is copied as a picture.
 * A video URL on its own throws.
 */
export async function copyMediaToClipboard(source: string | HTMLVideoElement) {
  if (typeof source !== 'string') {
    // Handed over as a promise, so Safari still counts the write as part of the click.
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': toPng(source) })])
    return
  }

  const response = await fetch(source)

  if (!response.ok) throw new Error(`Could not read the file (${response.status})`)

  const blob = await response.blob()

  if (!blob.type.startsWith('image/')) throw new Error(`Cannot copy ${blob.type} to the clipboard`)

  const png = blob.type === 'image/png' ? blob : await toPng(blob)

  await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
}

/**
 * Saves a creation to disk under `filename`, with the browser's own download bar.
 *
 * The API signs a short-lived R2 link that answers `Content-Disposition: attachment`, and the
 * browser opens it: it downloads the file itself, showing its progress, and the page stays.
 * (`<a download>` alone is ignored on another origin, and fetching the file first left the
 * bar empty until the whole file had arrived.)
 */
export async function downloadMedia(token: string, url: string, filename: string) {
  if (isIos) {
    // The public file, as Copy reads it: no download link to wait for, so the share sheet still follows the tap.
    const response = await fetch(url)
    if (!response.ok) throw new Error(`Could not read the file (${response.status})`)
    return saveBlob(await response.blob(), filename)
  }

  const { url: link } = await apiPost<{ url: string }>('/api/generations/download-link', token, { url, filename })
  const anchor = document.createElement('a')
  anchor.href = link

  // Firefox ignores a click on an anchor that is not in the document.
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
}

/** Saves the frame `video` has reached to disk as a PNG named `filename`. */
export async function downloadVideoFrame(video: HTMLVideoElement, filename: string) {
  await saveBlob(await toPng(video), filename)
}

/** An iPhone or iPad (which says it is a Mac, but has a touch screen): its downloads go to Files, never Photos. */
const isIos = /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

/**
 * Saves a blob to disk under `filename`, as a download. On an iPhone it opens the share sheet instead,
 * whose "Save Image" / "Save Video" puts it in Photos; closing the sheet is not an error.
 */
export async function saveBlob(blob: Blob, filename: string) {
  const file = new File([blob], filename, { type: blob.type })
  // Pictures and videos only: a .mina prompt file has no place in Photos.
  if (isIos && /^(image|video)\//.test(blob.type) && navigator.canShare?.({ files: [file] })) {
    return navigator.share({ files: [file] }).catch((error: Error) => {
      if (error.name !== 'AbortError') throw error
    })
  }

  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = objectUrl
  link.download = filename

  // Firefox ignores a click on an anchor that is not in the document.
  document.body.append(link)
  link.click()
  link.remove()

  // Released a tick later: revoking it in the same frame as the click can pull
  // the blob out from under a download that has not started reading it yet.
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
}
