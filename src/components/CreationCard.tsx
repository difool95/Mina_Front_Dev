import type { CSSProperties } from 'react'
import { useState } from 'react'

import { useInView } from '@/hooks/useInView'
import { beforeEditOf, isFingertips, isMotion, promptOf } from '@/lib/generations'
import { isVideoUrl } from '@/lib/media'
import type { MegaGeneration } from '@/types/generation.types'

import { CreationMedia } from './CreationMedia'
import { CreationOtherPanel } from './CreationOtherPanel'

import './CreationCard.css'

interface CreationCardProps {
  generation: MegaGeneration
  /**
   * Editorial only — the frame this one fills, how wide it runs and how far it
   * hangs. Library passes nothing and takes its one shape from CSS instead.
   */
  placement?: { ratio: string; span: number; offset: string }
  /** Held by the archive, so only one creation's panel is ever open. */
  isPanelOpen: boolean
  onTogglePanel: () => void
  onOpen: () => void
  onDownload: () => void
  onDelete: () => void
}

export function CreationCard({
  generation,
  placement,
  isPanelOpen,
  onTogglePanel,
  onOpen,
  onDownload,
  onDelete,
}: CreationCardProps) {
  const [confirming, setConfirming] = useState(false)
  // Drives the phone's scale-in, so it follows the viewport both ways and the
  // animation plays afresh every time the creation comes back rather than once
  // ever. The margin is cleared because this one has to happen on screen, not
  // a screen early like a fetch.
  const { ref: card, inView } = useInView({ rootMargin: '0px', threshold: 0.15, once: false })

  const url = generation.mg_output_url ?? ''
  const prompt = promptOf(generation)
  // An edit tool's picture before the edit, shown over the result on hover.
  const before = beforeEditOf(generation)

  return (
    <article
      ref={card}
      className={`mina-creation${confirming ? ' mina-creation--confirming' : ''}${inView ? ' mina-creation--in-view' : ''}`}
      // Handed to CSS as custom properties rather than set directly, so the
      // one-column phone layout can ignore them without fighting inline styles.
      style={
        placement
          ? ({
              '--card-span': placement.span,
              '--card-offset': placement.offset,
            } as CSSProperties)
          : undefined
      }
    >
      <header className="mina-creation__bar">
        <button className="mina-creation__action mina-creation__download body-text-button button" type="button" onClick={onDownload}>
          Download
        </button>

        {/* The menu button stays while confirming, only hidden, so the bar keeps
            its height and the media below doesn't move. */}
        <span className="mina-creation__options">
          <button
            className="mina-creation__menu h5 button"
            type="button"
            aria-label="Creation options"
            onClick={() => setConfirming(true)}
          >
            <span className="mina-creation__menu-icon" aria-hidden="true" />
          </button>
          {confirming && (
            <span className="mina-creation__confirm">
              <button
                className="mina-creation__action mina-creation__action--danger"
                type="button"
                onClick={onDelete}
              >
                delete
              </button>
              <button
                className="mina-creation__action"
                type="button"
                onClick={() => setConfirming(false)}
              >
                cancel
              </button>
            </span>
          )}
        </span>
      </header>

      <button
        className="mina-creation__media"
        type="button"
        aria-label="Open creation"
        style={placement ? { aspectRatio: placement.ratio } : undefined}
        onClick={onOpen}
      >
        {/* A video edit (Crop) is no Animate row, but its result is a video all the same. */}
        <CreationMedia url={url} alt={prompt} motion={isMotion(generation) || isVideoUrl(url)} />
        {before && (
          <span className="mina-creation__before">
            {/* A GIF's "before" is its video, which an <img> cannot show. */}
            <CreationMedia url={before} alt="" motion={isVideoUrl(before)} />
          </span>
        )}
        {/* Made by an edit tool of the studio rather than a Create. */}
        {isFingertips(generation) && <span className="mina-creation__fingertips" aria-label="Edited with fingertips" />}
      </button>

      <CreationOtherPanel generation={generation} isOpen={isPanelOpen} onToggle={onTogglePanel} />
    </article>
  )
}
