import type {
  BrandMemory,
  BrandMemoryCategory,
  PickedBrandMemoryPictures,
  BrandMemoryVars,
  StudioUpload,
  UploadKind,
} from '@/types'

import { ANIMATE_MAX_MEMORY_PICTURES, CREATE_MAX_PICTURES } from './studio'

/** The categories the panel's dropdown offers, in its order. */
export const BRAND_MEMORY_CATEGORIES: { category: BrandMemoryCategory; label: string }[] = [
  { category: 'logo', label: 'Logo' },
  { category: 'illustration', label: 'Illustration' },
  { category: 'model', label: 'Model' },
  { category: 'product', label: 'Product' },
]

/** The most pictures one brand memory holds. */
export const BRAND_MEMORY_MAX_IMAGES = 5

/** The most brand memories one user can keep; the backend refuses any past it. */
export const BRAND_MEMORY_MAX = 1000;
/** How long a memory stays at the head of the bar after it was last used (or created). */
export const BRAND_MEMORY_RECENT_MS = 7 * 24 * 60 * 60 * 1000

/** Used, or created, in the last seven days. A memory with no date yet is not. */
export const isRecentlyUsed = (memory: BrandMemory) =>
  Date.now() - Date.parse(memory.mg_mma_vars.last_used_at) < BRAND_MEMORY_RECENT_MS

/** How long a memory can go unused (or, never used, since its creation) before the bar shows it inactive. */
export const BRAND_MEMORY_INACTIVE_MS = 30 * 24 * 60 * 60 * 1000

/** Not used for thirty days or more. A memory with no date yet is not. */
export const isInactive = (memory: BrandMemory) =>
  Date.now() - Date.parse(memory.mg_mma_vars.last_used_at) >= BRAND_MEMORY_INACTIVE_MS

/**
 * The bar's order: the recently used memories lead it, ahead of every other
 * whatever their sort_order; each group keeps the sort_order it was fetched in.
 */
export const recentFirst = (memories: BrandMemory[]) => [
  ...memories.filter(isRecentlyUsed),
  ...memories.filter((memory) => !isRecentlyUsed(memory)),
]

//This method fills `room` places with the pictures of `memories`: each memory's cover first, in the list's order,
//then the other pictures if places are left. pickCreatePictures calls it once for the chosen memories and once for the guessed one.
export function pickBrandMemoryPictures(memories: BrandMemory[], room: number): PickedBrandMemoryPictures[] {
  let placesLeft = room
  const picked: PickedBrandMemoryPictures[] = []

  // Round 1: each memory's cover, in the pill's order, while there are places left.
  // The memories that get no place are not sent at all.
  for (const memory of memories) {
    if (placesLeft <= 0) break

    // A memory always has at least one picture, its cover.
    const cover = memory.mg_mma_vars.images[0]!
    picked.push({ id: memory.mg_id, name: memory.mg_prompt, category: memory.mg_mma_vars.category, images: [cover] })
    placesLeft = placesLeft - 1
  }

  // Round 2: the places still left go to the other pictures, all of one memory's before the next one's.
  for (const entry of picked) {
    const memory = memories.find((candidate) => candidate.mg_id === entry.id)!
    const otherPictures = memory.mg_mma_vars.images.slice(1)

    for (const picture of otherPictures) {
      if (placesLeft <= 0) break

      entry.images.push(picture)
      placesLeft = placesLeft - 1
    }
  }

  return picked
}

//This method is responible to return the list of pictures that will be sent to the backend when creating a generation.
//It prioritizes the pictures from scene then from logo then the chosen memories then the products then the guessed memories.
export function pickCreatePictures(uploads: StudioUpload[], chosen: BrandMemory[], guessed: BrandMemory[]) {
  const uploadsOf = (kind: UploadKind) => uploads.filter((upload) => upload.kind === kind)
  const countOf = (picked: PickedBrandMemoryPictures[]) => picked.reduce((sum, entry) => sum + entry.images.length, 0)

  let placesLeft = CREATE_MAX_PICTURES - uploadsOf('scene').length - uploadsOf('logo').length

  // One place per chosen memory, for its cover, kept ahead of the products.
  const coverCount = Math.min(placesLeft, chosen.length)
  placesLeft = placesLeft - coverCount

  const products = uploadsOf('product').slice(0, placesLeft)
  placesLeft = placesLeft - products.length

  // The same covers again, plus the places the products left for the other pictures.
  const chosenPictures = pickBrandMemoryPictures(chosen, coverCount + placesLeft)
  placesLeft = placesLeft - (countOf(chosenPictures) - coverCount)

  const guessedPictures = pickBrandMemoryPictures(guessed, placesLeft)

  // Every picture the user has in play, before anything is left out: all the uploads,
  // plus every picture of every memory in use, chosen or guessed.
  let offered = uploads.length
  for (const memory of [...chosen, ...guessed]) {
    offered = offered + memory.mg_mma_vars.images.length
  }

  return {
    uploads: [...uploadsOf('scene'), ...uploadsOf('logo'), ...products],
    brandMemories: [...chosenPictures, ...guessedPictures],
    isOverLimit: offered > CREATE_MAX_PICTURES,
  }
}

//The brand memory pictures an Animate sends, as references beside its own files: the chosen memories first (covers, then
//their other pictures), then the guessed one, up to ANIMATE_MAX_MEMORY_PICTURES. The uploads keep their own room.
export function pickAnimatePictures(chosen: BrandMemory[], guessed: BrandMemory[]) {
  const chosenPictures = pickBrandMemoryPictures(chosen, ANIMATE_MAX_MEMORY_PICTURES)
  const placesLeft = ANIMATE_MAX_MEMORY_PICTURES - chosenPictures.reduce((sum, entry) => sum + entry.images.length, 0)

  return [...chosenPictures, ...pickBrandMemoryPictures(guessed, placesLeft)]
}

/** Shown when hovering a memory in the bar. */
export const BRAND_MEMORY_TILE_TOOLTIP = 'Click to edit · long-press to select · drag to reorder'

/** Shown over the strip while pictures or folders are dragged onto it. */
export const BRAND_MEMORY_DROP_HINT =
  'Drop images, a folder, a .zip or a .csv — each folder (and sub-folder) becomes a product'

/** How long the studio's "Using" pill is held to turn brand memory off, or back on. */
export const BRAND_MEMORY_PILL_HOLD_MS = 500

/** The studio's "Using" pill shows this many covers, then "+N"; from this many memories on it says "your branding assets" instead of their names. */
export const BRAND_MEMORY_PILL_MAX_SHOWN = 4

/** Shown when hovering the studio's "Using" pill, on and off. */
export const BRAND_MEMORY_PILL_TOOLTIP = {
  on: 'Click to choose · Hold to turn brand memory off',
  off: 'Hold to turn brand memory on',
}

/**
 * How the studio brief guesses a brand memory from part of a word (lib/brandMemoryDetect).
 * A word counts once it has `minLetters`; each field it starts a word of
 * weighs its own, then the word's rarity among the memories multiplies it.
 */
export const BRAND_MEMORY_MATCH = {
  minLetters: 3,
  weights: { name: 6, category: 3, alias: 1.5, description: 1 },
  rarity: {
    /** Only one memory has the word. */
    single: 2,
    /** At most `rareShare` of them do. */
    rare: 1.5,
    rareShare: 0.2,
    /** At least `commonShare` of them do. */
    common: 0.5,
    commonShare: 0.5,
  },
}

/** Words too common to say which memory a brief means, left out of the brief and the descriptions. */
export const BRAND_MEMORY_STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'nor', 'so', 'yet', 'of', 'in', 'on', 'at', 'to', 'for', 'from',
  'by', 'with', 'without', 'into', 'onto', 'over', 'under', 'about', 'above', 'below', 'between', 'through',
  'as', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'has', 'have', 'had', 'do', 'does', 'did',
  'it', 'its', 'this', 'that', 'these', 'those', 'there', 'here', 'their', 'they', 'them', 'his', 'her',
  'our', 'your', 'my', 'me', 'we', 'you', 'he', 'she', 'who', 'which', 'what', 'when', 'where', 'how',
  'not', 'no', 'very', 'more', 'most', 'some', 'any', 'all', 'each', 'other', 'than', 'then', 'also',
  'just', 'only', 'can', 'will', 'would', 'should', 'could', 'may', 'might', 'one', 'two', 'like', 'make',
])

export const BRANDING_ASSETS_PANEL = {
  title: 'Branding Assets',
  subtitle: 'Save your models, products, design and all branding assets here',
  vision: 'Mina vision memory for this asset:',
}

/**
 * The memory with `urls` as its pictures, the first as cover. A picture added
 * after the scan takes the roles the scanner gave the first one.
 */
export function withImages(vars: BrandMemoryVars, urls: string[]): BrandMemoryVars {
  const roles = vars.asset_items[0]?.roles ?? []

  return {
    ...vars,
    images: urls,
    source_urls: urls,
    thumb_url: urls[0] ?? '',
    asset_items: urls.map(
      (url) =>
        vars.asset_items.find((item) => item.url === url) ?? {
          url,
          roles,
          origin: 'upload',
          aliases: [url],
          has_face: false,
          has_person: false,
        },
    ),
  }
}
