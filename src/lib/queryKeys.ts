/**
 * One place to build React Query keys, so an invalidation can never miss.
 *
 * A key addresses a slot in the cache: the same key is the same slot, shared
 * by every caller, and invalidating it matches exactly. The user id keeps one
 * account's slots out of the next one's.
 */
export const queryKeys = {
  onboardContent: ['onboardContent'] as const,
  sceneLibrary: ['sceneLibrary'] as const,
  contentLibrary: ['contentLibrary'] as const,
  creatorLibrary: ['creatorLibrary'] as const,
  brandMemories: (userId: string) => ['brandMemories', userId] as const,
  brandMemoryOn: (userId: string) => ['brandMemoryOn', userId] as const,
  customer: (userId: string) => ['customer', userId] as const,
  generations: (userId: string) => ['generations', userId] as const,
  generationStatus: (generationId: string) => ['generationStatus', generationId] as const,
  likes: (userId: string) => ['likes', userId] as const,
  /** A video's length and frame, read from its metadata: the same for everyone. */
  videoMeta: (url: string) => ['videoMeta', url] as const,
  /** The same for everyone, so it takes no id. */
  rates: ['rates'] as const,
}
