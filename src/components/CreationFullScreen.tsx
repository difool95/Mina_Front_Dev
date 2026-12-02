import { useEffect, useRef, useState, type CSSProperties } from 'react'

import { useVideoMeta } from '@/hooks/useFingertips'
import { isMotion, promptOf, ratioOf } from '@/lib/generations'
import { cfImage, COPY_FLASH_MS, COPY_HOLD_MS, FULLSCREEN_WIDTH, isOnVideoControls } from '@/lib/media'
import type { MegaGeneration } from '@/types/generation.types'

import { GlassDisc } from './GlassDisc'
import { VideoPlayer } from './VideoPlayer'

import './CreationFullScreen.css'

/** What the glass disc can show — each one a file in `public/assets/icons`. */
type DiscIcon = 'download' | 'prev' | 'next' | 'expand' | 'reduce' | 'copy' | 'link'

interface CreationFullScreenProps {
  generation: MegaGeneration
  onClose: () => void
  onDownload: () => void
  onCopyLink: () => void
  /** The picture itself, or for a clip, `video`: the frame it has reached is copied. */
  onCopyMedia: (video?: HTMLVideoElement) => void
  /** Walks the archive by `delta`. Left out when there is nothing to page to. */
  onNavigate?: (delta: number) => void
}

/** The middle 30% across and 87.5% down saves the file; the rest zooms. */
const SAVE_ZONE = { x: 0.15, y: 0.4375 }

/** Each half of the crossfade when paging to another creation. */
const PAGE_FADE_MS = 160

/** A horizontal drag past this many px pages, wherever it is released. */
const SWIPE_THRESHOLD = 50

/**
 * One creation, filling the screen.
 *
 * A native `<dialog>` opened with `showModal()`, so Escape, focus trapping and
 * the page behind it staying put all come from the platform — same as the
 * legal and tutorial panels.
 *
 * The pointer is drawn rather than set through `cursor`, because the disc has
 * to blur what it passes over and a cursor image cannot: it is a flat picture
 * the compositor knows nothing about.
 *
 * The right button carries the two copy gestures: a quick press puts the image
 * itself on the clipboard, holding it past a second offers the share link
 * instead, and the disc shows which one it is about to do.
 *
 * With an archive to page through, the ground outside the save zone turns into
 * the carousel's paging gesture — previous on the left half, next on the right
 * — and zooming gives up its place to it. Paging crossfades: the creation on
 * screen fades out, then the next one swaps in and fades in behind the same
 * transition.
 *
 * Pointer events rather than mouse ones, so the same gestures work by touch:
 * a tap pages by which half it lands on exactly like a click, and a drag past
 * `SWIPE_THRESHOLD` pages regardless of where it is released — the swipe a
 * phone expects.
 */
export function CreationFullScreen({
  generation,
  onClose,
  onDownload,
  onCopyLink,
  onCopyMedia,
  onNavigate,
}: CreationFullScreenProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const hold = useRef<number | null>(null)
  // The video player, while a clip is on show, so a copy takes the frame it has reached.
  const player = useRef<HTMLVideoElement>(null)
  /** Where a drag started, so `release` can measure it against `SWIPE_THRESHOLD`. */
  const dragStartX = useRef<number | null>(null)
  /** Set when a drag just paged, so the click that follows it is a no-op. */
  const swiped = useRef(false)
  // The creation actually on screen, one step behind `generation` while
  // paging: it fades out, then swaps and fades in as the new one.
  const [displayed, setDisplayed] = useState(generation)
  // True for exactly the frame where the two have fallen out of step.
  const fading = generation.mg_id !== displayed.mg_id
  const [zoomed, setZoomed] = useState(false)
  const [pointer, setPointer] = useState<{
    x: number
    y: number
    save: boolean
    side: Extract<DiscIcon, 'prev' | 'next'>
  } | null>(null)
  const [pressing, setPressing] = useState(false)
  /** Set once the right button has been held long enough to mean "link". */
  const [armed, setArmed] = useState<DiscIcon | null>(null)
  /** The copy that just happened, held briefly so the disc can confirm it. */
  const [copied, setCopied] = useState<DiscIcon | null>(null)

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  useEffect(() => () => window.clearTimeout(hold.current ?? undefined), [])

  // Paging to a different creation: `fading` goes true the instant `generation`
  // changes, which starts the CSS fade-out. Once it has had time to play, swap
  // in the new creation — the same transition then fades it back in.
  useEffect(() => {
    if (!fading) return

    const timer = window.setTimeout(() => {
      setDisplayed(generation)
      setZoomed(false)
    }, PAGE_FADE_MS)

    return () => window.clearTimeout(timer)
  }, [generation, fading])

  const url = displayed.mg_output_url ?? ''
  const motion = isMotion(displayed)

  // What just happened wins, then what a release would do, then the plain
  // left-button reading of where the pointer is. Null means the disc has
  // nothing to offer and stands down — over a clip, which has no zoom of its
  // own, that is anywhere outside the save zone.
  const discMode = (): DiscIcon | null => {
    if (copied) return copied
    if (armed) return armed
    if (!pointer) return null
    if (pointer.save) return 'download'
    if (onNavigate) return pointer.side
    return motion ? null : zoomed ? 'reduce' : 'expand'
  }

  const shown = discMode()

  /** The player draws its own controls, and they keep the real pointer. */
  const onControls = (event: { target: EventTarget | null }) => isOnVideoControls(event.target)

  const track = (event: React.PointerEvent<HTMLDivElement>) => {
    if (onControls(event)) {
      setPointer(null)
      return
    }

    const rect = event.currentTarget.getBoundingClientRect()
    const offsetX = Math.abs((event.clientX - rect.left) / rect.width - 0.5)
    const offsetY = Math.abs((event.clientY - rect.top) / rect.height - 0.5)

    setPointer({
      x: event.clientX,
      y: event.clientY,
      save: offsetX <= SAVE_ZONE.x && offsetY <= SAVE_ZONE.y,
      side: event.clientX < rect.left + rect.width / 2 ? 'prev' : 'next',
    })
  }

  const act = (event: React.MouseEvent<HTMLDivElement>) => {
    // A swipe already paged on release; the click it also fires does nothing.
    if (swiped.current) {
      swiped.current = false
      return
    }

    if (onControls(event)) return

    if (pointer?.save) {
      onDownload()
      return
    }

    if (onNavigate) {
      onNavigate(pointer?.side === 'prev' ? -1 : 1)
      return
    }

    if (!motion) setZoomed(!zoomed)
  }

  const press = (event: React.PointerEvent<HTMLDivElement>) => {
    if (onControls(event)) return

    // A touch tap fires no `pointermove` before it, so `track` never runs —
    // seed the same pointer reading from where the touch landed instead.
    track(event)
    dragStartX.current = event.clientX

    if (event.button === 0) {
      setPressing(true)
      return
    }

    if (event.button !== 2) return

    hold.current = window.setTimeout(() => setArmed('link'), COPY_HOLD_MS)
  }

  const release = (event: React.PointerEvent<HTMLDivElement>) => {
    if (onControls(event)) return

    const start = dragStartX.current
    dragStartX.current = null

    if (event.button === 0) {
      setPressing(false)

      // Past the threshold, the drag itself pages — in whichever direction it
      // ran — rather than leaving it to where it happened to end up.
      if (onNavigate && start !== null && Math.abs(event.clientX - start) > SWIPE_THRESHOLD) {
        swiped.current = true
        onNavigate(event.clientX < start ? 1 : -1)
      }

      return
    }

    if (event.button !== 2) return

    window.clearTimeout(hold.current ?? undefined)

    // Held long enough to have armed the link; otherwise it was a quick press,
    // which copies the creation itself.
    const action: DiscIcon = armed ?? 'copy'

    setArmed(null)
    setCopied(action)
    window.setTimeout(() => setCopied(null), COPY_FLASH_MS)

    if (action === 'link') onCopyLink()
    else onCopyMedia(player.current ?? undefined)
  }

  const leave = () => {
    window.clearTimeout(hold.current ?? undefined)
    dragStartX.current = null
    setPointer(null)
    setPressing(false)
    setArmed(null)
  }

  // `.mina-video` takes its size from whatever contains it, so the box has to
  // be cut to the creation's own shape or the controls would span the viewport
  // rather than the clip. Vertical is the safe default for an unknown platform.
  // An edited clip (Crop, Resolution) has no platform: its shape is read from the clip itself.
  const platformRatio = ratioOf(displayed)
  const { data: clip } = useVideoMeta(motion && !platformRatio ? url : undefined)
  const [ratioWidth, ratioHeight] = (platformRatio ?? (clip ? `${clip.width}:${clip.height}` : '9:16')).split(':').map(Number)

  return (
    <dialog
      className="mina-fullscreen"
      ref={ref}
      // Closing always goes through `onClose` so React unmounts the dialog.
      // Calling `close()` instead leaves it mounted but shut, and it can then
      // never be reopened.
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      // A click that lands on the dialog itself rather than the media is a
      // click on the empty space around it.
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <button
        className="mina-fullscreen__close"
        type="button"
        aria-label="Close"
        onClick={onClose}
      >
        <span className="mina-fullscreen__close-icon" aria-hidden="true" />
      </button>

      {/* A clip gets the shared video player, and the same gestures as a
          still — saving, paging, and the two copy gestures — except over the
          player's own controls, which stay real buttons. */}
      {motion ? (
        <div
          className={`mina-fullscreen__player${fading ? ' mina-fullscreen__player--fading' : ''}`}
          style={{ '--player-ratio': ratioWidth! / ratioHeight! } as CSSProperties}
          onPointerMove={track}
          onPointerLeave={leave}
          onPointerDown={press}
          onPointerUp={release}
          onClick={act}
          onContextMenu={(event) => {
            if (!onControls(event)) event.preventDefault()
          }}
        >
          {/* Keyed by the clip, like the image below, so the last one never shows while the next loads. */}
          <VideoPlayer key={url} ref={player} src={url} />
        </div>
      ) : (
        <div
          className={`mina-fullscreen__media${zoomed ? ' mina-fullscreen__media--zoomed' : ''}${fading ? ' mina-fullscreen__media--fading' : ''}`}
          onPointerMove={track}
          onPointerLeave={leave}
          onPointerDown={press}
          onPointerUp={release}
          onClick={act}
          // The right button is the copy gesture here, so the browser's own
          // menu would land on top of it.
          onContextMenu={(event) => event.preventDefault()}
        >
          {/* Keyed by the picture: a fresh element shows nothing until it has loaded, where reusing
              one would keep painting the previous creation in the meantime. */}
          <img key={url} src={cfImage(url, FULLSCREEN_WIDTH, 90)} alt={promptOf(displayed)} />
        </div>
      )}

      {pointer && shown && (
        <GlassDisc
          x={pointer.x}
          y={pointer.y}
          size={44 * 1.1}
          tone={copied || (pressing && pointer.save) ? 'accent' : 'glass'}
        >
          <span className={`mina-fullscreen__icon mina-fullscreen__icon--${shown}`} />
        </GlassDisc>
      )}
    </dialog>
  )
}
