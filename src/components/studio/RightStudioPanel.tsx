import { useEffect, useRef, useState, type CSSProperties } from 'react'

import { useVideoMeta } from '@/hooks/useFingertips'
import {
  useCopyLink,
  useCopyMedia,
  useDownloadFrame,
  useDownloadMedia,
  useGenerations,
  useLikedGenerations,
  useLikeGeneration,
  useUnlikeGeneration,
} from '@/hooks/useGenerations'
import { filenameFromUrl, isMinaMade, viewerLinkFor } from '@/lib/generations'
import { AUDIO_ICON_URL, cfImageCarousel, cfVideo, imageWidthFor, isVideoUrl, videoWidthFor } from '@/lib/media'
import {
  EDITING_LABEL,
  ERASE_HINT,
  PANEL_UPLOAD_LABELS,
  VIDEO_TOOL_BARS,
  cropBox,
  studioRatio,
  videoEraseMatchas,
} from '@/lib/studio'
import { useAuth } from '@/providers/AuthProvider'
import type { AnimateUpload, AspectRatio, CropRequest, EditTool, FpsRequest, GifRequest, PickedRatio, ResolutionRequest, StudioMode, StudioUpload, VideoEraseRequest, VideoToolBar } from '@/types'

import { Carousel } from '../Carousel'
import { RightStudioEditBar } from './RightStudioEditBar'
import { RightStudioErase } from './RightStudioErase'

/**
 * The studio's right side: every picture added under the pills, stacked in
 * the order they were added and paged with the home carousel.
 *
 * Its styles live in `StudioPage.css`, beside the rest of the studio's layout.
 */
export function RightStudioPanel({
  mode,
  uploads,
  animateUploads,
  generations,
  isBusy,
  onFingertips,
  onUpload,
  onSetScene,
  onSetFrame,
  onGif,
  gifRun,
  onCrop,
  editingVideoUrl,
  onResolution,
  onFps,
  onRemove,
  onNotMinaVideo,
  onVideoErase,
}: {
  mode: StudioMode
  uploads: StudioUpload[]
  animateUploads: AnimateUpload[]
  /** The R2 URLs of the pictures Create made, newest first: they page before the uploads, so the carousel opens on the newest. */
  generations: string[]
  /** While Mina is busy with a Create or an edit, which the edit tools wait for. */
  isBusy: boolean
  /** An edit tool on the picture on show (Tweak's note as `brief`); false when it did not start (busy, or not enough matcha). */
  onFingertips: (
    tool: EditTool,
    imageUrl: string,
    brief?: string,
    imageUrls?: string[],
    expandRatio?: AspectRatio,
    eraseMask?: string,
  ) => boolean
  /** The upload button: in Create it picks the scene, as the "+ Scene" pill does; in Animate it adds media, as the "+" does. */
  onUpload: () => void
  /** Set Scene: makes the picture on show the scene upload. */
  onSetScene: (url: string) => void
  /** Set Frame: puts the video on show first in Animate's "Frames & elements". */
  onSetFrame: (url: string) => void
  /** Edit GIF: the video on show as a GIF of this width, downloaded once made. */
  onGif: (videoUrl: string, width: GifRequest['width']) => void
  /** The GIF being made, while one is: its video shows "Editing..." over it, its CTA "Making GIF...". */
  gifRun: GifRequest | undefined
  /** Edit Crop: the video on show, cut to the box its bar shows. */
  onCrop: (crop: CropRequest) => void
  /** The video being cropped or resized, while one is: it shows "Editing..." over it. */
  editingVideoUrl: string | undefined
  /** Edit Resolution: the video on show made into `request.resolution`, at `matchas` (0 for a downscale). */
  onResolution: (request: ResolutionRequest, matchas: number) => void
  /** Edit FPS: the video on show made into `request.fps`, at `matchas` (0 for a lower frame rate). */
  onFps: (request: FpsRequest, matchas: number) => void
  /** The delete fingertip: takes the picture on show out of the studio. */
  onRemove: (url: string) => void
  /** Erase or Tweak asked of a video Mina did not make: she says she can't. */
  onNotMinaVideo: () => void
  /** Erase on one of Mina's videos, at `matchas`; false when it did not start (busy, or not enough matcha). */
  onVideoErase: (request: VideoEraseRequest, matchas: number) => boolean
}) {
  //This line creates a new array of shown uploads and generations based on the current mode. If the mode is 'create', it filters out any uploads that are still uploading
  // and maps the remaining uploads to their URLs, placing them after the generations array. If the mode is not 'create', it returns an empty array.
  const shown =
    mode === 'create'
      ? // Once: a Mina picture set as the scene is in both lists, and the carousel keys its pictures by URL.
      [...new Set([...generations, ...uploads.filter((entry) => !entry.isUploading).map(({ url }) => url)])]
      : [...new Set([...generations, ...animateUploads.filter((entry) => !entry.isUploading).map(({ url }) => url)])]
  // The picture the carousel is on, which the bar's buttons act on.
  const [current, setCurrent] = useState(0)
  const currentUrl = shown[current]
  // A video on show has its own bar: Set Frame for Set Scene, and the video edit menu.
  const isVideo = Boolean(currentUrl && isVideoUrl(currentUrl))
  // Its length, frame and frame rate, read from its metadata: Edit Resolution's and Edit FPS's labels and prices.
  const { data: video } = useVideoMeta(isVideo ? currentUrl : undefined)
  const download = useDownloadMedia()
  /////////////////////////////////////////we need to know the generation id from the currentUrl to check if it is liked or not. We get the userId from the session and use it to fetch all
  //generations and liked generations. and from that we know which url's in the carousel are generations and which are not. We also check if the current generation is liked
  //or not and set the button text accordingly.//////////////////////////////////////////////////////////
  const { session } = useAuth()
  const userId = session?.user.id
  const { data: allGenerations } = useGenerations(userId)
  const { data: liked } = useLikedGenerations(userId)
  const like = useLikeGeneration(userId)
  const unlike = useUnlikeGeneration(userId)
  //This returns the generation object that corresponds to the currentUrl in the carousel. If the current index is less than the length
  // of the generations array, it finds the generation object in allGenerations that has a matching mg_output_url with the currentUrl.
  // If no matching generation is found, it returns undefined.
  const generation =
    current < generations.length ? allGenerations?.find((entry) => entry.mg_output_url === currentUrl) : undefined
  const generationId = generation?.mg_generation_id ?? ''
  const isLiked = liked?.has(generationId) ?? false
  const copyMedia = useCopyMedia()
  const downloadFrame = useDownloadFrame()
  const copyLink = useCopyLink()
  // Filling the panel by default; the zoom fingertip shows it whole in its own ratio instead.
  const [isFitted, setIsFitted] = useState(false)

  // Each shared by a button of the bar and a fingertip over the picture.
  const saveFile = () =>
    currentUrl && session && download.mutate({ token: session.access_token, url: currentUrl, filename: filenameFromUrl(currentUrl) })
  const toggleLike = () => {
    if (!generation || like.isPending || unlike.isPending) return
    if (isLiked) unlike.mutate(generationId)
    else like.mutate(generation)
  }
  // The Edit button and the edit fingertip both open the edit menu in place of the bar, and each tool opens its own bar.
  // null is the normal bar.
  const [editing, setEditing] = useState<EditTool | VideoToolBar | 'menu' | null>(null)
  // A new result (an edit's, or a Create's) comes first in the list: the panel leaves any edit view for the normal
  // bar and lands on it. Set while rendering, not in an effect, so the carousel mounts on it rather than on the
  // place it was on, whose picture the new one just pushed along.
  const [newest, setNewest] = useState(generations[0])
  if (generations[0] !== newest) {
    setNewest(generations[0])
    if (generations[0]) {
      setCurrent(0)
      setEditing(null)
    }
  }
  // Crop's ratio, picked in its bar: the first of the studio's ratios, upright, to start.
  const [crop, setCrop] = useState<PickedRatio>({ ratioIndex: 0, isLandscape: false })
  // Crop draws its window over the video, so it needs the video's own shape (width / height), read off the video itself.
  const [videoRatio, setVideoRatio] = useState<number | null>(null)
  const isCropping = editing === 'Crop' && currentUrl
  useEffect(() => setVideoRatio(null), [isCropping])
  // Crop plays the carousel's own copy (the stage's width), so the browser serves it from its cache.
  const stage = useRef<HTMLDivElement>(null)
  const [cropWidth, cropHeight] = studioRatio(crop.ratioIndex, crop.isLandscape).split(':').map(Number)
  // The box drawn over the video and sent to the API, as fractions of the video.
  const box = videoRatio ? cropBox(videoRatio, cropWidth! / cropHeight!) : null
  // Editing shows the picture whole, as the zoom fingertip does, and it stays whole after leaving.
  const edit = () => {
    setEditing('menu')
    setIsFitted(true)
  }
  // A tool's bar acts on its own kind only (the carousel still pages under Prompt, GIF and a video's Erase): paging
  // onto the other kind goes back to the menu, a picture tool's never reaching a video, nor GIF's a picture. Prompt
  // is on both, so it stays. A picture's Erase never pages: it hides the carousel.
  useEffect(() => {
    setEditing((was) =>
      !was || was === 'menu' || was === 'Prompt' || VIDEO_TOOL_BARS.includes(was as VideoToolBar) === isVideo ? was : 'menu',
    )
  }, [isVideo])
  // Erase and Tweak on a video go to Seedance, which takes only the videos Mina made (an Animate, or an edit of one).
  const isMinaVideo = Boolean(currentUrl && allGenerations && isMinaMade(currentUrl, allGenerations))
  // Expand's ratio, picked in its bar, and the ratio it is sent with: on its side once held to landscape.
  const [expand, setExpand] = useState<PickedRatio>({ ratioIndex: 0, isLandscape: false })
  const expandRatio = studioRatio(expand.ratioIndex, expand.isLandscape)
  // Erase's mask, drawn from the areas on the picture; null until there is one.
  const [eraseMask, setEraseMask] = useState<string | null>(null)
  const [ratioWidth, ratioHeight] = expandRatio.split(':').map(Number)
  ///////////////////////////////////we need to know the generation id from the currentUrl to check if it is liked or not. We get the userId from the session and use it to fetch all
  //generations and liked generations. and from that we know which url's in the carousel are generations and which are not. We also check if the current generation is liked
  //or not and set the button text accordingly.///////////////////////////////////////////////////////////////

  return (
    <section className="mina-studio__panel">
      {shown.length ? (
        <>
          <div ref={stage} className="mina-studio__stage">
            {/* Expand shows the picture alone, without the carousel, in a frame of the picked ratio. */}
            {editing === 'Expand' && currentUrl ? (
              <div className="mina-studio__alone">
                {/* The grey around the picture is what Expand will fill. */}
                <div className="mina-studio__frame" style={{ '--ratio': ratioWidth! / ratioHeight! } as CSSProperties}>
                  <img className="mina-studio__picture" src={cfImageCarousel(currentUrl, imageWidthFor(1080))} alt="" />
                </div>
              </div>
            ) : editing === 'Crop' && currentUrl ? (
              // Crop shows the video alone, whole, in a frame of its own shape, the part the picked ratio keeps
              // outlined over it and the rest tinted. No controls: it just plays, looping. Hidden until the video
              // has told its shape.
              <div className="mina-studio__alone mina-studio__alone--crop">
                <div
                  className="mina-studio__frame mina-studio__frame--crop"
                  style={{ '--ratio': videoRatio ?? 1, visibility: videoRatio ? undefined : 'hidden' } as CSSProperties}
                >
                  <video
                    className="mina-studio__picture"
                    // The carousel's own copy once fitted (editing fits it), so the browser has it already.
                    src={cfVideo(currentUrl, videoWidthFor(stage.current?.clientWidth ?? 0), {
                      height: videoWidthFor(stage.current?.clientHeight ?? 0),
                      fit: 'contain',
                    })}
                    autoPlay
                    muted
                    loop
                    playsInline
                    onLoadedMetadata={(event) => setVideoRatio(event.currentTarget.videoWidth / event.currentTarget.videoHeight)}
                  />
                  {box && <div className="mina-studio__crop" style={{ width: `${box.width * 100}%`, height: `${box.height * 100}%` }} />}
                </div>
              </div>
            ) : editing === 'Erase' && currentUrl && !isVideo ? (
              // Its areas belong to one picture: they start over on another.
              <RightStudioErase
                key={currentUrl}
                imageUrl={currentUrl}
                onLeave={() => setEditing('menu')}
                onMaskChange={setEraseMask}
              />
            ) : (
              /* Remounted whenever a picture comes or goes, so the page never points past the end. */
              <Carousel
                key={shown.length}
                // Back from Expand or Erase on the picture they showed.
                startIndex={current}
                onIndexChange={setCurrent}
                media={shown.map((url) => {
                  //////////////////////Animate (Mode)//////////////////////////////
                  // The carousel has nothing to play a sound with, so a sound shows Mina's audio icon.
                  const isSound = animateUploads.some((entry) => entry.url === url && entry.mediaType === 'audio')
                  //////////////////////Animate (Mode)//////////////////////////////

                  return {
                    id: url,
                    media_url: isSound ? AUDIO_ICON_URL : url,
                    media_type: isVideoUrl(url) ? 'video' : 'image',
                    thumbnail: null,
                    alt_text: null,
                  }
                })}
                // The carousel draws and reads the fingertips; what each does is decided here.
                fingertips={{
                  canLike: Boolean(generation),
                  isLiked,
                  isFitted,
                  onZoom: () => setIsFitted(!isFitted),
                  onLike: toggleLike,
                  onDownload: saveFile,
                  onCopy: (video) => {
                    const source = video ?? currentUrl
                    if (source) copyMedia.mutate(source)
                  },
                  // Named after the video and the second it is on, e.g. `clip-3.4s.png`.
                  onDownloadFrame: (video) =>
                    currentUrl &&
                    downloadFrame.mutate({
                      video,
                      filename: `${filenameFromUrl(currentUrl).replace(/\.\w+$/, '')}-${video.currentTime.toFixed(1)}s.png`,
                    }),
                  onCopyLink: () => currentUrl && copyLink.mutate(viewerLinkFor({ mg_output_url: currentUrl })),
                  onEdit: edit,
                  onDelete: () => currentUrl && onRemove(currentUrl),
                }}
              />
            )}
            {editing === 'Erase' && !isVideo && <p className="mina-studio__hint comment">{ERASE_HINT}</p>}
            {/* Over the video being edited only, until the edit is done. */}
            {currentUrl && (gifRun?.videoUrl === currentUrl || editingVideoUrl === currentUrl) && (
              <p className="mina-studio__editing comment">{EDITING_LABEL}</p>
            )}
          </div>

          {/* Under the pictures on desktop, over them on a phone (StudioPage.css). */}
          {editing ? (
            <RightStudioEditBar
              editing={editing}
              onEditingChange={setEditing}
              isVideo={isVideo}
              isBusy={isBusy}
              // The tool's "all" button edits every picture of the panel, but the CTA only edits the picture showing. The bar's "all" button is disabled while the CTA is busy.
              onStartEditTool={(tool, brief, isAll) =>
                Boolean(currentUrl) && onFingertips(tool, currentUrl!, brief, isAll ? shown : undefined, expandRatio, eraseMask ?? undefined)
              }
              // Only Mina's videos: on another, Mina says why. Tweak on a video sends nothing yet.
              onStartVideoEdit={(tool, brief) => {
                if (!isMinaVideo) {
                  onNotMinaVideo()
                  return false
                }
                return tool === 'Erase' && onVideoErase({ videoUrl: currentUrl!, brief }, video ? videoEraseMatchas(video) : 0)
              }}
              onStartGif={(width) => currentUrl && onGif(currentUrl, width)}
              gifWidth={gifRun?.width}
              crop={crop}
              onCrop={setCrop}
              onStartCrop={() => currentUrl && box && onCrop({ videoUrl: currentUrl, ...box })}
              video={video}
              onStartResolution={(resolution, matchas) => currentUrl && onResolution({ videoUrl: currentUrl, resolution }, matchas)}
              onStartFps={(fps, matchas) => currentUrl && onFps({ videoUrl: currentUrl, fps }, matchas)}
              pictureCount={shown.length}
              expandRatio={expand}
              onExpandRatio={setExpand}
            />
          ) : (
            <div className="mina-studio__actions">
              <button
                className="mina-studio__action body-text-button button"
                type="button"
                onClick={saveFile}
              >
                Download
              </button>
              <span className="mina-studio__separator body-text faint" aria-hidden="true">
                |
              </span>
              <button
                className="mina-studio__action body-text-button button"
                type="button"
                // Disabled on anything that is not one of Mina's pictures, and while a like or unlike is saving.
                disabled={!generation || like.isPending || unlike.isPending}
                onClick={toggleLike}
              >
                {isLiked ? 'Unlike' : 'Like'}
              </button>
              <span className="mina-studio__separator body-text faint" aria-hidden="true">
                |
              </span>
              <button
                className="mina-studio__action body-text-button button"
                type="button"
                onClick={() => currentUrl && (isVideo ? onSetFrame : onSetScene)(currentUrl)}
              >
                {isVideo ? 'Set Frame' : 'Set Scene'}
              </button>
              <button className="mina-studio__action mina-studio__action--edit body-text-button button" type="button" onClick={edit}>
                Edit
              </button>
            </div>
          )}
        </>
      ) : (
        <button
          className="mina-studio__upload body-text-button button faint"
          type="button"
          onClick={onUpload}
        >
          {PANEL_UPLOAD_LABELS[mode]}
        </button>
      )}
    </section>
  )
}
