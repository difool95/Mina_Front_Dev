import { Fragment, useState, type CSSProperties } from 'react'

import {
  EDIT_PROMPT_MIN_LENGTH,
  EDIT_PROMPT_PLACEHOLDER,
  EDIT_TOOL_BARS,
  EDIT_TOOL_GROUPS,
  GIF_MAKING_LABEL,
  GIF_SIZES,
  RATIO_HOLD_MS,
  RATIO_ICONS,
  STUDIO_RATIOS,
  VIDEO_EDIT_TOOL_GROUPS,
  VIDEO_FPS,
  VIDEO_ERASE_PLACEHOLDER,
  VIDEO_RESOLUTIONS,
  fpsMatchas,
  resolutionMatchas,
  studioRatio,
  videoFps,
  videoEraseMatchas,
  videoResolution,
} from '@/lib/studio'
import { useLongPress } from '@/hooks/useLongPress'
import type { EditTool, FpsRequest, GifRequest, PickedRatio, ResolutionRequest, VideoEditTool, VideoToolBar } from '@/types'

/**
 * The right panel's bar while editing: the edit menu, or the bar of the tool
 * picked in it. The tools do nothing yet.
 *
 * Its styles live in `StudioPage.css`, beside the panel's.
 */
export function RightStudioEditBar({
  editing,
  onEditingChange,
  isVideo,
  isBusy,
  onStartEditTool,
  onStartVideoEdit,
  onStartGif,
  gifWidth,
  crop,
  onCrop,
  onStartCrop,
  video,
  onStartResolution,
  onStartFps,
  pictureCount,
  expandRatio,
  onExpandRatio,
}: {
  /** The video on show's length, frame and frame rate, once read: the menu's labels and the Resolution and FPS bars' prices. */
  video: { seconds: number; width: number; height: number; fps?: number } | undefined
  /** Edit Resolution on the video on show, at `matchas` (0 for a downscale). */
  onStartResolution: (resolution: ResolutionRequest['resolution'], matchas: number) => void
  /** Edit FPS on the video on show, at `matchas` (0 for a lower frame rate). */
  onStartFps: (fps: FpsRequest['fps'], matchas: number) => void
  editing: EditTool | VideoToolBar | 'menu'
  /** null goes back to the panel's normal bar. */
  onEditingChange: (next: EditTool | VideoToolBar | 'menu' | null) => void
  /** A video on show: the menu lists the video tools (Erase, Prompt, FPS, Resolution, Crop, GIF), each with its bar. */
  isVideo: boolean
  /** Held by the panel, which draws Crop's frame over the video. */
  crop: PickedRatio
  onCrop: (next: PickedRatio) => void
  /** Crop's CTA: the video on show, cut to the box drawn over it. */
  onStartCrop: () => void
  /** Edit GIF on the video on show, at this width. */
  onStartGif: (width: GifRequest['width']) => void
  /** The width of the GIF being made, while one is: its CTA says so. */
  gifWidth: GifRequest['width'] | undefined
  /** While Mina is busy with a Create or an edit: the tools wait. */
  isBusy: boolean
  /** Starts the tool on the picture on show, or on every picture (`isAll`); false when it did not start. */
  onStartEditTool: (tool: EditTool, brief?: string, isAll?: boolean) => boolean
  /** Erase or Tweak on the video on show, with the user's note; false when it did not start. */
  onStartVideoEdit: (tool: 'Erase' | 'Prompt', brief: string) => boolean
  /** The pictures in the panel, shown on the "all" buttons. */
  pictureCount: number
  /** Held by the panel, which draws Expand's frame in it. */
  expandRatio: PickedRatio
  onExpandRatio: (next: PickedRatio) => void
}) {
  const [prompt, setPrompt] = useState('')
  const hold = useLongPress(RATIO_HOLD_MS)

  // Expand's and Crop's ratio buttons: a click picks a ratio, a hold flips it to landscape and back, as the
  // studio's ratio pill. The picked one is lit and shown as it is used (16:9 once a 9:16 is held).
  const ratioButtons = (picked: PickedRatio, onPick: (next: PickedRatio) => void) =>
    STUDIO_RATIOS.map(({ value }, ratioIndex) => {
      const isPicked = ratioIndex === picked.ratioIndex
      const shown = isPicked ? studioRatio(ratioIndex, picked.isLandscape) : value

      return (
        <button
          className={`mina-studio__action mina-studio__ratio body-text-button button${isPicked ? '' : ' muted'}`}
          type="button"
          key={value}
          onPointerDown={() => hold.start(() => onPick({ ratioIndex, isLandscape: isPicked ? !picked.isLandscape : true }))}
          onPointerUp={hold.end}
          onPointerLeave={hold.end}
          // A long press on touch would otherwise open the system menu.
          onContextMenu={(event) => event.preventDefault()}
          // A hold that flipped the ratio must not also pick it again.
          onClick={() => !hold.wasHeld() && onPick({ ratioIndex, isLandscape: isPicked && picked.isLandscape })}
        >
          <span className="mina-pills__ratio-icon" style={{ '--icon': `url('${RATIO_ICONS[shown]}')` } as CSSProperties} />
          {shown}
        </button>
      )
    })

  //the back button returns the user to the bottom normal bar if the user is in the menu (editting == 'menu') and returns theuser to the menu if the user is in any
  //other editting mode
  const back = (
    <button
      className="mina-studio__action mina-studio__back button muted"
      type="button"
      aria-label="Back"
      onClick={() => onEditingChange(editing === 'menu' ? null : 'menu')}
    >
      <svg width="8" height="16" viewBox="0 0 9 16" fill="none" stroke="currentColor" aria-hidden="true">
        <polyline points="8,1 1,8 8,15" />
      </svg>
    </button>
  )

  if (editing === 'menu') {
    const groups: (EditTool | VideoEditTool)[][] = isVideo ? VIDEO_EDIT_TOOL_GROUPS : EDIT_TOOL_GROUPS

    return (
      <div className="mina-studio__actions mina-studio__actions--edit">
        {back}
        {groups.map((group, index) => (
          <Fragment key={group[0]}>
            {index > 0 && (
              <span className="mina-studio__separator body-text faint" aria-hidden="true">
                |
              </span>
            )}
            {group.map((tool) => (
              <button
                className="mina-studio__action body-text-button button"
                type="button"
                key={tool}
                //this line changes the editting mode to the tool that was clicked on (it changes the editing state to the tool that was clicked on)
                onClick={() => onEditingChange(tool)}
              >
                {/* Resolution and FPS show the video's own (720p, 1080p or 4K; 24fps...) once read. */}
                {tool === 'Resolution' && video ? videoResolution(video).label : tool === 'FPS' && video?.fps ? `${videoFps(video.fps).fps}fps` : tool}
              </button>
            ))}
          </Fragment>
        ))}
      </div>
    )
  }

  // Edit GIF: its two CTAs, one per size, the first in the tool's place and the second where a CTA stands.
  if (editing === 'GIF') {
    const [email, linkedIn] = GIF_SIZES.map(({ width, label }) => (
      <button
        className="mina-studio__action body-text-button button underline"
        type="button"
        key={width}
        disabled={isBusy}
        onClick={() => onStartGif(width)}
      >
        {gifWidth === width ? GIF_MAKING_LABEL : label}
      </button>
    ))

    return (
      <div className="mina-studio__actions mina-studio__actions--edit">
        {back}
        <div className="mina-studio__tool">{email}</div>
        {linkedIn}
      </div>
    )
  }

  // Edit Resolution: a CTA per resolution, the video's own faint; hovering an upscale shows its price.
  if (editing === 'Resolution') {
    const ctas = VIDEO_RESOLUTIONS.map((target) => {
      const isOwn = video && videoResolution(video) === target
      const matchas = video ? resolutionMatchas(target, video) : 0

      return (
        <button
          className={`mina-studio__action body-text-button button ${isOwn ? 'faint' : 'underline'}`}
          type="button"
          key={target.resolution}
          disabled={isBusy || !video || isOwn}
          data-tooltip={matchas ? `${matchas} Matcha` : undefined}
          onClick={() => onStartResolution(target.resolution, matchas)}
        >
          {target.label}
        </button>
      )
    })

    return (
      <div className="mina-studio__actions mina-studio__actions--edit">
        {back}
        {/* Spread over the bar: 720p by the back button, 1080p in the middle, 4K at the end. */}
        <div className="mina-studio__tool mina-studio__tool--spread mina-studio__tool--flush">{ctas}</div>
      </div>
    )
  }

  // Edit FPS: a CTA per frame rate, the video's own faint; hovering a higher one shows its price.
  if (editing === 'FPS') {
    const own = video?.fps ? videoFps(video.fps) : undefined
    const ctas = VIDEO_FPS.map((target) => {
      const matchas = own ? fpsMatchas(target, { seconds: video!.seconds, fps: video!.fps! }) : 0

      return (
        <button
          className={`mina-studio__action body-text-button button ${target === own ? 'faint' : 'underline'}`}
          type="button"
          key={target.fps}
          disabled={isBusy || !own || target === own}
          data-tooltip={matchas ? `${matchas} Matcha` : undefined}
          onClick={() => onStartFps(target.fps, matchas)}
        >
          {target.fps}fps
        </button>
      )
    })

    return (
      <div className="mina-studio__actions mina-studio__actions--edit">
        {back}
        <div className="mina-studio__tool mina-studio__tool--spread mina-studio__tool--flush">{ctas}</div>
      </div>
    )
  }

  // Crop: the studio's ratios, then its CTA.
  if (editing === 'Crop') {
    return (
      <div className="mina-studio__actions mina-studio__actions--edit">
        {back}
        {/* The ratios spread over the bar, a separator between them and the CTA. */}
        <div className="mina-studio__tool mina-studio__tool--spread">
          {ratioButtons(crop, onCrop)}
          <span className="mina-studio__separator body-text faint" aria-hidden="true">
            |
          </span>
        </div>
        <button className="mina-studio__action body-text-button button underline" type="button" disabled={isBusy} onClick={onStartCrop}>
          Crop
        </button>
      </div>
    )
  }

  const { all, cta } = EDIT_TOOL_BARS[editing]
  // Erase on a video is typed, as Prompt is, rather than drawn on the picture.
  const isTyped = editing === 'Prompt' || (isVideo && editing === 'Erase')

  return (
    <div className="mina-studio__actions mina-studio__actions--edit">
      {back}
      <div className={`mina-studio__tool${editing === 'Expand' ? ' mina-studio__tool--centered' : ''}`}>
        {isTyped && (
          <input
            className="mina-studio__tweak body-text-button placeholder-faint"
            value={prompt}
            placeholder={editing === 'Erase' ? VIDEO_ERASE_PLACEHOLDER : EDIT_PROMPT_PLACEHOLDER}
            onChange={(event) => setPrompt(event.target.value)}
            autoFocus
          />
        )}
        {/* The "all" buttons only show when there are multiple pictures */}
        {all && pictureCount > 1 && (
          <button
            className="mina-studio__action body-text-button button"
            type="button"
            disabled={isBusy}
            // The "all" buttons: Vectorize All, Remove all Subject and Remove all BG.
            onClick={editing === 'SVG' || editing === 'No Subject' || editing === 'No Background' ? () => onStartEditTool(editing, '', true) : undefined}
          >
            {all} ({pictureCount})
          </button>
        )}
        {editing === 'Expand' && ratioButtons(expandRatio, onExpandRatio)}
      </div>
      <button
        className="mina-studio__action body-text-button button underline"
        type="button"
        //The CTA button is disabled only when Mina is busy or when the user is in the prompt mode and the prompt is too short (less than 3 characters)
        disabled={isBusy || (isTyped && prompt.trim().length <= EDIT_PROMPT_MIN_LENGTH)}
        // Erase on a video shows its price on hover, as Edit FPS's CTAs do.
        data-tooltip={isVideo && editing === 'Erase' && video ? `${videoEraseMatchas(video)} Matcha` : undefined}
        // The CTA button: Vectorize, Remove Subject, Remove Background, Expand, Erase, or Edit Prompt; on a video, Erase or Tweak.
        onClick={() =>
          (isVideo ? onStartVideoEdit(editing as 'Erase' | 'Prompt', prompt.trim()) : onStartEditTool(editing, prompt.trim())) && setPrompt('')
        }
      >
        {cta}
      </button>
    </div>
  )
}
