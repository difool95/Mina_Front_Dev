import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'

import { videoMeta } from '@/lib/media'
import { GENERATION_POLL_MS, hasEnded } from '@/lib/minaBrief'
import { queryKeys } from '@/lib/queryKeys'
import { startCrop, startFingertips, startFps, startGif, startResolution, startVideoEdit } from '@/services/fingertips.service'
import { getGenerationStatus } from '@/services/generations.service'
import type { CropRequest, EditTool, FingertipsRequest, FpsRequest, GifRequest, MmaStatus, ResolutionRequest, VideoEditRequest } from '@/types'

/**
 * Starts an edit tool on a picture. The balance is fetched again once the API
 * has charged it; `useGenerationStatus` follows the edit from there.
 */
export function useStartFingertips(userId: string | undefined) {
  const client = useQueryClient()

  return useMutation({
    mutationFn: ({ token, tool, ...body }: FingertipsRequest & { token: string; tool: EditTool }) =>
      startFingertips(token, tool, body),
    onSuccess: () => void client.invalidateQueries({ queryKey: queryKeys.customer(userId ?? '') }),
  })
}

/** Starts Edit GIF on a video; `useGenerationStatus` follows it from there. Free, so the balance is left alone. */
export function useStartGif() {
  return useMutation({
    mutationFn: ({ token, ...body }: GifRequest & { token: string }) => startGif(token, body),
  })
}

/** Starts Edit Crop on a video; `useGenerationStatus` follows it from there. Free, so the balance is left alone. */
export function useStartCrop() {
  return useMutation({
    mutationFn: ({ token, ...body }: CropRequest & { token: string }) => startCrop(token, body),
  })
}

/** Starts Edit Resolution on a video; `useGenerationStatus` follows it from there. The balance is fetched again, an upscale being charged. */
export function useStartResolution(userId: string | undefined) {
  const client = useQueryClient()

  return useMutation({
    mutationFn: ({ token, ...body }: ResolutionRequest & { token: string }) => startResolution(token, body),
    onSuccess: () => void client.invalidateQueries({ queryKey: queryKeys.customer(userId ?? '') }),
  })
}

/** Starts Edit FPS on a video; `useGenerationStatus` follows it from there. The balance is fetched again, a higher frame rate being charged. */
export function useStartFps(userId: string | undefined) {
  const client = useQueryClient()

  return useMutation({
    mutationFn: ({ token, ...body }: FpsRequest & { token: string }) => startFps(token, body),
    onSuccess: () => void client.invalidateQueries({ queryKey: queryKeys.customer(userId ?? '') }),
  })
}

/** Starts Erase or Tweak on one of Mina's videos; `useGenerationStatus` follows it from there. The balance is fetched again, the edit being charged. */
export function useStartVideoEdit(userId: string | undefined) {
  const client = useQueryClient()

  return useMutation({
    mutationFn: ({ token, ...body }: VideoEditRequest & { token: string }) => startVideoEdit(token, body),
    onSuccess: () => void client.invalidateQueries({ queryKey: queryKeys.customer(userId ?? '') }),
  })
}

/** A video's length, frame and frame rate, read once from its metadata: Edit Resolution's and Edit FPS's labels and prices. */
export function useVideoMeta(url: string | undefined) {
  return useQuery({ queryKey: queryKeys.videoMeta(url ?? ''), queryFn: () => videoMeta(url!), enabled: Boolean(url), staleTime: Infinity })
}

//This method is used to get the status of many generations at once. It is used to get the status of all the generations that are currently being processed by the server.
//It is used in the studio page to show the user the status of their generations.
export function useFingertipsStatuses(generationIds: string[], userId: string | undefined) {
  const client = useQueryClient()
  const statuses = useQueries({
    queries: generationIds.map((generationId) => ({
      queryKey: queryKeys.generationStatus(generationId),
      queryFn: () => getGenerationStatus(generationId),
      refetchInterval: (query: { state: { data?: { status: MmaStatus } } }) =>
        hasEnded(query.state.data?.status) ? false : GENERATION_POLL_MS,
    })),
  }).map((query) => query.data)

  // Once all have ended: the failed ones refunded their matcha, the done ones have their picture for the archive.
  const isOver = statuses.length > 0 && statuses.every((status) => hasEnded(status?.status))
  useEffect(() => {
    if (!isOver) return
    void client.invalidateQueries({ queryKey: queryKeys.customer(userId ?? '') })
    void client.invalidateQueries({ queryKey: queryKeys.generations(userId ?? '') })
  }, [client, isOver, userId])

  return statuses
}
