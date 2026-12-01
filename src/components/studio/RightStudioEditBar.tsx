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
  VIDEO_TOOL_BARS,
  studioRatio,
} from '@/lib/studio'
import { useLongPress } from '@/hooks/useLongPress'
import type { CropRatio, EditTool, GifRequest, Ratio, VideoEditTool, VideoToolBar } from '@/types'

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
  onStartGif,
  gifWidth,
  crop,
  onCrop,
  pictureCount,
  expandRatio,
  onExpandRatio,
}: {
  editing: EditTool | VideoToolBar | 'menu'
  /** null goes back to the panel's normal bar. */
  onEditingChange: (next: EditTool | VideoToolBar | 'menu' | null) => void
  /** A video on show: the menu lists the video tools (Erase, Prompt, 24fps, 1080p, Crop, GIF); GIF and Crop have a bar so far. */
  isVideo: boolean
  /** Held by the panel, which draws Crop's frame over the video. */
  crop: CropRatio
  onCrop: (next: CropRatio) => void
  /** Edit GIF on the video on show, at this width. */
  onStartGif: (width: GifRequest['width']) => void
  /** The width of the GIF being made, while one is: its CTA says so. */
  gifWidth: GifRequest['width'] | undefined
  /** While Mina is busy with a Create or an edit: the tools wait. */
  isBusy: boolean
  /** Starts the tool on the picture on show, or on every picture (`isAll`); false when it did not start. */
  onStartEditTool: (tool: EditTool, brief?: string, isAll?: boolean) => boolean
  /** The pictures in the panel, shown on the "all" buttons. */
  pictureCount: number
  /** Held by the panel, which draws Expand's frame in it. */
  expandRatio: Ratio
  onExpandRatio: (ratio: Ratio) => void
}) {
  const [prompt, setPrompt] = useState('')
  // Crop's ratio buttons: a click picks the ratio, a hold flips it to landscape and back, as the studio's ratio pill.
  const hold = useLongPress(RATIO_HOLD_MS)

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
                // Of the video tools, only GIF and Crop have a bar of their own yet.
                onClick={
                  !isVideo
                    ? () => onEditingChange(tool as EditTool)
                    : VIDEO_TOOL_BARS.includes(tool as VideoToolBar)
                      ? () => onEditingChange(tool as VideoToolBar)
                      : undefined
                }
              >
                {tool}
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

  // Crop: the studio's ratios, the picked one lit and shown as it will be cut (landscape once held), then its CTA.
  // The cut itself is not wired yet.
  if (editing === 'Crop') {
    return (
      <div className="mina-studio__actions mina-studio__actions--edit">
        {back}
        {/* The ratios spread over the bar, a separator between them and the CTA. */}
        <div className="mina-studio__tool mina-studio__tool--spread">
          {STUDIO_RATIOS.map(({ value }, ratioIndex) => {
            const isPicked = ratioIndex === crop.ratioIndex
            const shown = isPicked ? studioRatio(ratioIndex, crop.isLandscape) : value

            return (
              <button
                className={`mina-studio__action mina-studio__ratio body-text-button button${isPicked ? '' : ' muted'}`}
                type="button"
                key={value}
                onPointerDown={() =>
                  hold.start(() => onCrop({ ratioIndex, isLandscape: isPicked ? !crop.isLandscape : true }))
                }
                onPointerUp={hold.end}
                onPointerLeave={hold.end}
                // A long press on touch would otherwise open the system menu.
                onContextMenu={(event) => event.preventDefault()}
                // A hold that flipped the ratio must not also pick it again.
                onClick={() => !hold.wasHeld() && onCrop({ ratioIndex, isLandscape: isPicked && crop.isLandscape })}
              >
                <span className="mina-pills__ratio-icon" style={{ '--icon': `url('${RATIO_ICONS[shown]}')` } as CSSProperties} />
                {shown}
              </button>
            )
          })}
          <span className="mina-studio__separator body-text faint" aria-hidden="true">
            |
          </span>
        </div>
        <button className="mina-studio__action body-text-button button underline" type="button" disabled={isBusy}>
          Crop
        </button>
      </div>
    )
  }

  const { all, cta } = EDIT_TOOL_BARS[editing]

  return (
    <div className="mina-studio__actions mina-studio__actions--edit">
      {back}
      <div className={`mina-studio__tool${editing === 'Expand' ? ' mina-studio__tool--centered' : ''}`}>
        {editing === 'Prompt' && (
          <input
            className="mina-studio__tweak body-text-button placeholder-faint"
            value={prompt}
            placeholder={EDIT_PROMPT_PLACEHOLDER}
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
        {editing === 'Expand' &&
          STUDIO_RATIOS.map(({ value }) => (
            <button
              className={`mina-studio__action mina-studio__ratio body-text-button button${value === expandRatio ? '' : ' muted'}`}
              type="button"
              key={value}
              onClick={() => onExpandRatio(value)}
            >
              <span
                className="mina-pills__ratio-icon"
                style={{ '--icon': `url('${RATIO_ICONS[value]}')` } as CSSProperties}
              />
              {value}
            </button>
          ))}
      </div>
      <button
        className="mina-studio__action body-text-button button underline"
        type="button"
        //The CTA button is disabled only when Mina is busy or when the user is in the prompt mode and the prompt is too short (less than 3 characters)
        disabled={isBusy || (editing === 'Prompt' && prompt.trim().length <= EDIT_PROMPT_MIN_LENGTH)}
        // The CTA button: Vectorize, Remove Subject, Remove Background, Expand, Erase, or Edit Prompt.
        onClick={() => onStartEditTool(editing, prompt.trim()) && setPrompt('')}
      >
        {cta}
      </button>
    </div>
  )
}
