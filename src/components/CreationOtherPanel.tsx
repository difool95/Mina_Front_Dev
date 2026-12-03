import { Fragment, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import {
  useCopyLink,
  useLikeGeneration,
  useLikedGenerations,
  useUnlikeGeneration,
} from '@/hooks/useGenerations'
import { useExportPromptFile } from '@/hooks/usePromptFiles'
import { formatDateTime } from '@/lib/format'
import { detailsOf, isAnimate, isFingertips, isMotion, promptOf, recreateOf, uploadsOf, viewerLinkFor } from '@/lib/generations'
import { cfImage, imageWidthFor, videoMeta } from '@/lib/media'
import { studioSession } from '@/lib/sessionStorage/studioSession'
import { COPYCAT_BRIEF, PROMPT_FILE_EXTENSION, PROMPT_FILE_NAME, withFrame, withScene } from '@/lib/studio'
import { useAuth } from '@/providers/AuthProvider'
import type { StudioSession, UploadKind } from '@/types'
import type { MegaGeneration } from '@/types/generation.types'

import { Row, Rule, Table } from './builder/Table'

/** The studio actions the panel offers, on a still, an Animate and an edit made into a video. */
const ACTIONS = ['Set scene', 'Animate', 'Re-create']
const VIDEO_ACTIONS = ['Re-create', 'Copycat it']
const VIDEO_EDIT_ACTIONS = ['Animate', 'Copycat it']

/** How long the share button says so after putting the link on the clipboard. */
const COPIED_MS = 1500

interface CreationOtherPanelProps {
  generation: MegaGeneration
  /** Owned by the archive, so opening one panel closes whichever was open. */
  isOpen: boolean
  onToggle: () => void
}

/**
 * The creation's caption, and everything behind it.
 *
 * Closed it is one line of the brief and a way in; open it is the settings the
 * creation was made with, the actions that can be taken on it, and the like.
 * It opens in place with no animation, because it pushes the cards below it
 * down and a moving gap is harder to read than one that is simply there.
 *
 * It takes the whole creation rather than a bag of props: everything on show
 * is derived from that row, so the card has nothing to unpack on its behalf.
 * Whether it is open is the exception — the archive holds that, so only one
 * panel can be open at a time.
 */
export function CreationOtherPanel({ generation, isOpen, onToggle }: CreationOtherPanelProps) {
  const [isCopied, setIsCopied] = useState(false)
  const copied = useRef<number | null>(null)

  useEffect(() => () => window.clearTimeout(copied.current ?? undefined), [])

  const { session } = useAuth()
  const userId = session?.user.id

  const { data: liked } = useLikedGenerations(userId)
  const like = useLikeGeneration(userId)
  const unlike = useUnlikeGeneration(userId)
  const copyLink = useCopyLink()
  const exportPromptFile = useExportPromptFile()

  const generationId = generation.mg_generation_id ?? ''
  const isLiked = liked?.has(generationId) ?? false
  const details = detailsOf(generation)
  const isVideo = isAnimate(generation)
  // An edit tool's result keeps only its input picture: no setup to re-create nor to put in a prompt file.
  const isEdit = isFingertips(generation)
  // An edit whose result is a video (Crop, FPS…) is animated or copycatted like an Animate, never a scene:
  // Create's scene only takes a picture.
  const isVideoOutput = isMotion(generation)
  const actions = isVideo
    ? VIDEO_ACTIONS
    : isVideoOutput
      ? VIDEO_EDIT_ACTIONS
      : ACTIONS.filter((action) => !(isEdit && action === 'Re-create'))
  const outputUrl = generation.mg_output_url ?? ''

  // The studio reads its settings from the studio session when it mounts.
  const navigate = useNavigate()
  const openStudio = (part: Partial<StudioSession>) => {
    studioSession.save(part)
    navigate('/')
  }
  // It goes first in Animate's Frame & Elements pill: a picture as the start frame, a video measured first,
  // as the studio's Set Frame does. A video that cannot be read is left out. `part` adds to what is saved.
  const animate = async (part: Partial<StudioSession> = {}) => {
    const video = isVideoOutput ? await videoMeta(outputUrl).catch(() => null) : undefined
    const animateUploads = studioSession.read().animateUploads ?? []
    openStudio({
      mode: 'animate',
      animateUploads: video === null ? animateUploads : withFrame(animateUploads, outputUrl, video),
      ...part,
    })
  }
  const onAction: Record<string, () => void> = {
    // We get the generation url and put it as scene while saving it in studio Session
    'Set scene': () =>
      openStudio({ mode: 'create', uploads: withScene(studioSession.read().uploads ?? [], outputUrl) }),
    Animate: () => animate(),
    // As Animate, with the brief replaced by Copycat's gold "copycat" and its paw, ready to type after.
    'Copycat it': () => animate({ brief: `${COPYCAT_BRIEF} `, locked: '' }),
    // The brief, uploads, ratio and pills this creation was made with replace the studio's own, in its mode.
    'Re-create': () => openStudio(recreateOf(generation)),
  }

  // The pictures it was made from, a pill to a cell: scene and logo share a row,
  // products have their own. A pill with nothing in it has no cell, and a row
  // with no cells is not drawn at all.
  const uploads = uploadsOf(generation)
  const picturesOf = (label: string, kind: UploadKind) => ({
    label,
    urls: uploads.filter((entry) => entry.kind === kind).map((entry) => entry.url),
  })
  //This variables has all the url's in each category (scene,Logo, product)
  // An Animate's pictures are one row, in the order they were sent.
  const pictureRows = (
    isVideo
      ? [[{ label: 'Frames & uploads', urls: generation.mg_mma_vars?.inputs?.image_urls ?? [] }]]
      : [
          [picturesOf('Scene', 'scene'), picturesOf('Logo & Designs', 'logo')],
          [picturesOf('Product and Elements', 'product')],
        ]
  )
    .map((cells) => cells.filter(({ urls }) => urls.length))
    .filter((cells) => cells.length)

  const rows = [
    ['Mode', details.mode],
    ['Resolution', details.resolution],
    ['Sound', details.sound],
    ['Duration', details.duration],
    ['Ratio', details.ratio],
    ['Matcha', `${details.matchas} Matcha`],
    ['Created', formatDateTime(generation.mg_created_at)],
    // We only show the lines that have values, so the panel is not cluttered with empty rows.
  ].filter(([, value]) => value)

  return (
    <Table className="mina-other">
      <Row valign="top">
        <p className={`mina-other__prompt body-text muted${isOpen ? ' mina-other__prompt--full' : ''}`}>
          {promptOf(generation)}
        </p>
        <button className="mina-other__toggle comment-button underline button muted" type="button" onClick={onToggle}>
          {isOpen ? 'less' : 'more'}
        </button>
      </Row>

      {isOpen && (
        <>
          <Rule />

          <Row>
            <span className="mina-other__label comment faint">Type</span>
            <span className="mina-other__value comment faint">{details.type}</span>
          </Row>

          <Rule />

          {/* The buttons are cells of this row, so they spread across it and
              carry to the next line whole rather than breaking their words. */}
          <Row>
            <span className="mina-other__label comment faint">Actions</span>
            {actions.map((action) => (
              <button
                className="mina-other__action body-text-button button"
                type="button"
                key={action}
                onClick={onAction[action]}
              >
                {action}
                {action === 'Copycat it' && <span className="mina-other__icon mina-other__icon--paw" />}
              </button>
            ))}
          </Row>

          <Rule />

          {rows.map(([label, value]) => (
            <Row key={label}>
              <span className="mina-other__label comment faint">{label}</span>
              <span className="mina-other__value comment faint">{value}</span>
            </Row>
          ))}

          <Row>
            <span className="mina-other__label comment faint">Like</span>
            <button
              className={`mina-other__like body-text-button button${isLiked ? ' mina-other__like--on' : ''}`}
              type="button"
              onClick={() => (isLiked ? unlike.mutate(generationId) : like.mutate(generation))}
            >
              {isLiked ? 'Dislike' : 'Like'}
              <span className={`mina-other__icon mina-other__icon--${isLiked ? 'liked' : 'like'}`} />
            </button>
          </Row>

          <Rule />

          {pictureRows.map((cells) => (
            <Fragment key={cells[0]!.label}>
              <Row>
                {cells.map(({ label, urls }) => (
                  <Fragment key={label}>
                    <span className="mina-other__label comment faint">{label}</span>
                    {/* The pictures are a way back to the setup they came from, as Re-create is. */}
                    <button
                      className="mina-other__pictures"
                      type="button"
                      aria-label="Re-create"
                      onClick={onAction['Re-create']}
                    >
                      {urls.map((url) => (
                        <img
                          className="mina-other__picture"
                          src={cfImage(url, imageWidthFor(34))}
                          alt=""
                          key={url}
                        />
                      ))}
                    </button>
                  </Fragment>
                ))}
              </Row>

              <Rule />
            </Fragment>
          ))}

          <Row>
            <span className="mina-other__label comment faint">Share</span>
            {!isEdit && (
              <button
                className="mina-other__action body-text-button button"
                type="button"
                onClick={() =>
                  session &&
                  exportPromptFile.mutate({
                    token: session.access_token,
                    generationId,
                    filename: `${PROMPT_FILE_NAME}-${(generation.mg_mma_vars?.inputs?.brief ?? '').trim().split(/\s+/).slice(0, 10).join(' ')}${PROMPT_FILE_EXTENSION}`,
                  })
                }
              >
                Prompt file
                <span className="mina-other__icon mina-other__icon--download" />
              </button>
            )}
            <button
              className="mina-other__action body-text-button button"
              type="button"
              onClick={() =>
                copyLink.mutate(viewerLinkFor(generation), {
                  // Only says so once the clipboard has actually taken it.
                  onSuccess: () => {
                    setIsCopied(true)
                    copied.current = window.setTimeout(() => setIsCopied(false), COPIED_MS)
                  },
                })
              }
            >
              {isCopied ? 'Copied' : 'Copy link'}
              <span className="mina-other__icon mina-other__icon--link" />
            </button>
          </Row>
        </>
      )}
    </Table>
  )
}
