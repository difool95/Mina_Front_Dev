import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import { AppFooter } from '@/components/AppFooter'
import { AutoMatchaPanel } from '@/components/AutoMatchaPanel'
import { MatchaPanel } from '@/components/MatchaPanel'
import { MinaBlock } from '@/components/studio/MinaBlock'
import { RightStudioPanel } from '@/components/studio/RightStudioPanel'
import { RoleTagCard } from '@/components/RoleTagCard'
import { useAccountSetup } from '@/hooks/useAccounts'
import { useCustomerCredits } from '@/hooks/useCustomerCredits'
import { useFingertipsStatuses, useStartCrop, useStartFingertips, useStartFps, useStartGif, useStartResolution, useStartVideoEdit } from '@/hooks/useFingertips'
import { useDownloadMedia, useGenerationStatus, useStartAnimateGeneration, useStartStillGeneration } from '@/hooks/useGenerations'
import { MINA_LOGO_URL } from '@/lib/constants'
import { hasEnded, minaLine } from '@/lib/minaBrief'
import { studioSession } from '@/lib/sessionStorage/studioSession'
import { FINGERTIPS_MATCHAS, GIF_FILENAME, NEED_MATCHA_LINE, NOT_MINA_VIDEO_LINE, STILL_LANES, STUDIO_RATIOS, studioRatio, withScene } from '@/lib/studio'
import { useAuth } from '@/providers/AuthProvider'
import type { AspectRatio, CropRequest, EditTool, FpsRequest, GifRequest, GenerationProgress, PickedBrandMemoryPictures, MinaBlockHandle, MmaStatus, ResolutionRequest, StudioMode, StudioUpload, VideoEditRequest } from '@/types'
import type { AnimatePicked, AnimateUpload } from '@/types'

import './StudioPage.css'

/**
 * `/` once signed in — the workspace itself.
 *
 * Presentation only for now: nothing here submits a prompt or uploads a file
 * yet, so the two panels are laid out and left inert.
 */
export function StudioPage() {
  // Kept in sessionStorage like the pills, so a Re-create from the profile opens the mode its creation was made in.
  const [mode, setMode] = useState<StudioMode>(() => studioSession.read().mode ?? 'create')
  useEffect(() => studioSession.save({ mode }), [mode])
  const block = useRef<MinaBlockHandle>(null)
  // Held here rather than in the block: the panel beside it shows them too.
  const [uploads, setUploads] = useState<StudioUpload[]>(() => studioSession.read().uploads ?? [])
  //this line saves the uploads to the session storage whenever the uploads state changes. It filters out any uploads that are still
  //uploading and only saves the completed uploads to the session storage. This ensures that the uploads are persisted across page refreshes
  //and tab closures, while also preventing incomplete uploads from being saved.
  useEffect(() => studioSession.save({ uploads: uploads.filter((entry) => !entry.isUploading) }), [uploads])
  //////////////////////Animate (Mode)//////////////////////////////
  // This line saves the animateUploads to the session storage whenever the animateUploads state changes. It filters out any animateUploads that are still uploading and
  // only saves the completed animateUploads to the session storage. This ensures that the animateUploads are persisted across page refreshes and tab closures.
  const [animateUploads, setAnimateUploads] = useState<AnimateUpload[]>(() => studioSession.read().animateUploads ?? [])
  useEffect(() => studioSession.save({ animateUploads: animateUploads.filter((entry) => !entry.isUploading) }), [animateUploads],)
  //////////////////////Animate (Mode)//////////////////////////////
  // Same single slot as the profile: "Back" in the auto panel returns to the buy panel.
  const [matchaPanel, setMatchaPanel] = useState<'buy' | 'auto' | null>(null)
  const { session } = useAuth()
  const { data: credits, isSuccess: hasCredits } = useCustomerCredits(session?.user.id)
  // ─── Create ─────────────────────────────────────────────────────────────
  const startGeneration = useStartStillGeneration(session?.user.id)
  const generationId = startGeneration.data?.generationId
  //this line starts polling the generation status for the current generationId and userId. It uses a custom hook useGenerationStatus that takes in the generationId and
  // userId as parameters and returns the current status of the generation. The status is updated every few seconds until the generation has ended.
  const createProgress = useGenerationStatus(generationId, session?.user.id)

  // The "Create" button is disabled while any upload is in progress, so the user cannot start a generation until all uploads are complete.
  // This prevents the user from starting a generation with incomplete or missing uploads, which could lead to errors or unexpected behavior.
  const create = (picked: { uploads: StudioUpload[]; brandMemories: PickedBrandMemoryPictures[] }) => {
    if (!session || minaStatus || uploads.some((entry) => entry.isUploading)) return

    const {
      studioSessionId = crypto.randomUUID(),
      ratioIndex = 0,
      isLandscape = false,
      lane = 'niche',
      brief = '',
      locked = '',
    } = studioSession.read()
    studioSession.save({ studioSessionId })
    startGeneration.mutate(
      {
        token: session.access_token,
        studioSessionId,
        platform: STUDIO_RATIOS[ratioIndex]!.platform,
        // The image engine renders this ratio, landscape flip included.
        aspectRatio: studioRatio(ratioIndex, isLandscape),
        lane,
        // MMA reads the locked strip as the brief's last line.
        brief: [brief, locked].filter(Boolean).join('\n'),
        //this line maps the uploads array to a new array of objects that only contain the kind, url, and origin properties. This is done to ensure that only
        //the necessary data is sent to the API for generation, and any additional properties that may be present in the uploads array are not included in the request body.
        uploads: picked.uploads.map(({ kind, url, origin }) => ({ kind, url, origin })),
        brandMemories: picked.brandMemories,
      },
      //This line updates the upload isSent state to true, this is done to indicate that the upload has been sent to the API for generation
      //and is no longer in the process of being uploaded. This is important for the user interface, as it allows the user to see which uploads
      //have been successfully uploaded in R2 cloudflare and which are still in progress.
      { onSuccess: () => setUploads((list) => list.map((entry) => ({ ...entry, isSent: true }))) },
    )
  }

  //////////////////////Animate (Mode)//////////////////////////////
  // Starts an Animate: the API opens its sessions and generation, and charges the matcha it works out from these settings.
  const startAnimate = useStartAnimateGeneration(session?.user.id)
  const animate = (picked: AnimatePicked) => {
    if (!session || minaStatus || startAnimate.isPending || animateUploads.some((entry) => entry.isUploading)) return

    // The same studio session as Create's: one "Mina Studio session" row per tab, whichever mode starts it.
    const {
      studioSessionId = crypto.randomUUID(),
      ratioIndex = 0,
      isLandscape = false,
      brief = '',
      locked = '',
    } = studioSession.read()
    studioSession.save({ studioSessionId })
    startAnimate.mutate(
      {
        token: session.access_token,
        studioSessionId,
        ...picked,
        brief: [brief, locked].filter(Boolean).join('\n'),
        lane: 'director',
        aspectRatio: studioRatio(ratioIndex, isLandscape),
        platform: STUDIO_RATIOS[ratioIndex]!.platform,
      },
      // Sent: removing them from the row no longer deletes them from R2, as for Create's uploads.
      { onSuccess: () => setAnimateUploads((list) => list.map((entry) => ({ ...entry, isSent: true }))) },
    )
  }
  // Followed until it ends, like a Create: the brand memories it sent but did not use are then unticked in the pill.
  const animateProgress = useGenerationStatus(startAnimate.data?.generationId, session?.user.id)
  const resetAnimate = startAnimate.reset
  useEffect(() => {
    if (!animateProgress || !hasEnded(animateProgress.status)) return

    if (animateProgress.unusedMemoryIds.length) block.current?.untickMemories(animateProgress.unusedMemoryIds)
    resetAnimate()
  }, [animateProgress, resetAnimate])
  //////////////////////Animate (Mode)//////////////////////////////

  // ─── Edit tools (fingertips) ────────────────────────────────────────────
  // An edit tool's run on a picture of the right panel, followed the same way as a Create.
  const startEdit = useStartFingertips(session?.user.id)
  //the generationId is returned as part of the response from the startEdit.mutate function, which is called when the user initiates an edit on a picture.
  const editId = startEdit.data?.generationId
  const editProgress = useGenerationStatus(editId, session?.user.id)
  // Vectorize All: We get the status of all the generations that are currently being processed by the server. This is done using the useFingertipsStatuses hook,
  // which takes in an array of generationIds and the userId as parameters and returns an array of statuses for each generation.
  const allIds = startEdit.data?.generationIds ?? []
  const allStatuses = useFingertipsStatuses(allIds, session?.user.id)
  const allDone = allStatuses.filter((status) => status?.status === 'done')
  const allWorking = allStatuses.findIndex((status) => !hasEnded(status?.status))

  // An edit tool (Tweak, SVG) on the picture on show in the right panel, or Vectorize All on every picture (`imageUrls`).
  // Returns whether it started, so the edit bar only clears the note it was sent.
  const startFingertips = (
    tool: EditTool,
    imageUrl: string,
    brief = '',
    imageUrls?: string[],
    expandRatio?: AspectRatio,
    eraseMask?: string,
  ) => {
    if (!session || minaStatus) return false

    const { ratioIndex = 0, isLandscape = false, lane = 'niche' } = studioSession.read()

    const balance = credits?.mg_credits ?? 0
    // The tool's own price (SVG), or for Tweak the lane picked in the block, as a Create.
    const price =
      (FINGERTIPS_MATCHAS[tool] ?? STILL_LANES.find((entry) => entry.lane === lane)!.matchas) * (imageUrls?.length ?? 1)
    // Only once the balance has loaded: before that, the API checks it anyway.
    const isShort = hasCredits && balance < price
    if (isShort) {
      // Mina's pink line in the brief, and nothing is sent.
      block.current?.sayWarning(NEED_MATCHA_LINE)
      return false
    }

    startEdit.mutate({
      token: session.access_token,
      tool,
      imageUrl,
      imageUrls,
      brief,
      lane,
      // Expand grows the picture to the ratio picked in its bar; the other tools send the ratio pill's, for the SEO.
      aspectRatio: tool === 'Expand' && expandRatio ? expandRatio : studioRatio(ratioIndex, isLandscape),
      platform: STUDIO_RATIOS[ratioIndex]!.platform,
      // Erase's areas, as the mask Bria erases.
      mask: tool === 'Erase' ? eraseMask : undefined,
    })
    return true
  }

  // Edit GIF on a video: free, followed like an edit so Mina types meanwhile, and downloaded as mina.gif once made.
  // It stays out of the carousel; the profile has it, as a fingertips generation.
  const startGif = useStartGif()
  const gifId = startGif.data?.generationId
  const gifProgress = useGenerationStatus(gifId, session?.user.id)
  const download = useDownloadMedia()
  const gifUrl = gifProgress?.status === 'done' ? gifProgress.outputUrl : undefined
  const downloadGif = download.mutate
  const token = session?.access_token
  useEffect(() => {
    if (gifUrl && token) downloadGif({ token, url: gifUrl, filename: GIF_FILENAME })
    // Not on the token: its refresh must not download the same GIF again.
  }, [gifUrl, downloadGif])
  const makeGif = (videoUrl: string, width: GifRequest['width']) => {
    if (!session || minaStatus) return
    startGif.mutate({ token: session.access_token, videoUrl, width })
  }

  // Edit Crop on a video: free, followed like an edit, the cropped video joining the carousel once made.
  const startCrop = useStartCrop()
  const cropId = startCrop.data?.generationId
  const cropProgress = useGenerationStatus(cropId, session?.user.id)
  const makeCrop = (crop: CropRequest) => {
    if (!session || minaStatus) return
    startCrop.mutate({ token: session.access_token, ...crop })
  }

  // Edit Resolution on a video: an upscale costs `matchas` (checked here as an edit's price is), a downscale is free;
  // followed like an edit, the new video joining the carousel once made.
  const startResolution = useStartResolution(session?.user.id)
  const resolutionId = startResolution.data?.generationId
  const resolutionProgress = useGenerationStatus(resolutionId, session?.user.id)
  const makeResolution = (request: ResolutionRequest, matchas: number) => {
    if (!session || minaStatus) return
    if (hasCredits && (credits?.mg_credits ?? 0) < matchas) return block.current?.sayWarning(NEED_MATCHA_LINE)
    startResolution.mutate({ token: session.access_token, ...request })
  }

  // Edit FPS on a video: a higher frame rate costs `matchas` (checked as Resolution's is), a lower one is free.
  const startFps = useStartFps(session?.user.id)
  const fpsId = startFps.data?.generationId
  const fpsProgress = useGenerationStatus(fpsId, session?.user.id)
  const makeFps = (request: FpsRequest, matchas: number) => {
    if (!session || minaStatus) return
    if (hasCredits && (credits?.mg_credits ?? 0) < matchas) return block.current?.sayWarning(NEED_MATCHA_LINE)
    startFps.mutate({ token: session.access_token, ...request })
  }

  // Erase or Tweak on one of Mina's videos: priced as an animation of its length (checked as Resolution's is), followed like
  // an edit, the new video joining the carousel once made. Returns whether it started, so the bar only clears its note then.
  const startVideoEdit = useStartVideoEdit(session?.user.id)
  const videoEditId = startVideoEdit.data?.generationId
  const videoEditProgress = useGenerationStatus(videoEditId, session?.user.id)
  const makeVideoEdit = (request: VideoEditRequest, matchas: number) => {
    if (!session || minaStatus) return false
    if (hasCredits && (credits?.mg_credits ?? 0) < matchas) {
      block.current?.sayWarning(NEED_MATCHA_LINE)
      return false
    }
    startVideoEdit.mutate({ token: session.access_token, ...request })
    return true
  }

  // ─── Shared by both (Edit tools + Create) ───
  //We get the generations from the studio session storage and set them to the state variable generations.
  const [generations, setGenerations] = useState<string[]>(() => studioSession.read().generations ?? [])
  //We save the generations to the session storage whenever the generations state changes. This ensures that the generations are persisted across page
  //refreshes and tab closures.
  useEffect(() => studioSession.save({ generations }), [generations])
  //this is a conditional statement that checks if there is a generationId. If there is, it sets the running variable to createProgress, otherwise it sets it to
  //editProgress. This allows us to determine which generation is currently running and display the appropriate status in the UI.
  let running: GenerationProgress | undefined
  if (generationId) {
    // A Create has an id: Mina talks about the Create.
    running = createProgress
  } else if (gifId) {
    // Edit GIF: Mina talks about the GIF.
    running = gifProgress
  } else if (cropId) {
    // Edit Crop: Mina talks about the crop.
    running = cropProgress
  } else if (resolutionId) {
    // Edit Resolution: Mina talks about the new video.
    running = resolutionProgress
  } else if (fpsId) {
    // Edit FPS: Mina talks about the new video.
    running = fpsProgress
  } else if (videoEditId) {
    // Erase on a video: Mina talks about the new video.
    running = videoEditProgress
  } else if (allIds.length) {
    // Vectorize All: Mina talks about one of its generations at a time.
    if (allWorking !== -1) {
      // At least one is still working: the first of them, so Mina follows its step.
      running = allStatuses[allWorking]
    } else if (allDone.length) {
      // All have ended and at least one made its SVG: a done one, so Mina says it's done.
      running = allDone[0]
    } else {
      // All have ended and none made its SVG: a failed one, so Mina says it failed.
      running = allStatuses[0]
    }
  } else {
    // No Create running: the edit's progress, or undefined when no edit is running either.
    running = editProgress
  }
  // A done picture shows the moment it is ready, and joins `generations` for good once Mina has finished talking.
  let shownGenerations: string[]
  // A GIF is downloaded rather than shown.
  if (running?.status === 'done' && !gifId) {
    // The run has finished: its new picture first, so the carousel opens on it, then the pictures already made.
    if (allIds.length) {
      //This is for adding the pictures of Vectorize All, which are not in the `generations` list yet. The new pictures are first, so the carousel opens on them.
      const svgUrls = allDone.map((status) => status!.outputUrl)
      shownGenerations = [...svgUrls, ...generations]
    } else {
      // This is for adding the pictures of create and Tweak and one SVG, which are not in the `generations` list yet. The new picture is first, so the carousel opens on it.
      shownGenerations = [running.outputUrl, ...generations]
    }
  } else {
    // Nothing running, still working, or failed: no new picture.
    shownGenerations = generations
  }
  const endMina = () => {
    // Keeps the new picture for good. Without one, it's the same list, so nothing changes.
    setGenerations(shownGenerations)
    // When we get the generation, we also get the Id's of the brand memories that were not used in the generation. We then call the untickMemories
    // method on the MinaBlock component to untick those memories in the UI so that they are not selected for next generation.
    if (createProgress?.unusedMemoryIds.length) block.current?.untickMemories(createProgress.unusedMemoryIds)
    // A failed run stays said in pink over the brief until the user goes back to it, so it is seen even after looking away.
    if (running?.status === 'error') block.current?.sayWarning(minaLine('error', 0, []))
    startGeneration.reset()
    startEdit.reset()
    startGif.reset()
    startCrop.reset()
    startResolution.reset()
    startFps.reset()
    startVideoEdit.reset()
  }
  ////////////////////////////////////////////////////////////////////////////////////////////////////////////////
  // Mina types in the brief from the click until the generation has ended and she has said so;
  // `progressing` covers the request itself, before there is a status to read.
  // A Create or a Tweak was clicked (the request is on its way) or is running (it has an id to poll).
  const isCreating = startGeneration.isPending || Boolean(generationId)
  //All the variables are reset once the generation has ended and EndMina is called.
  const isEditing = startEdit.isPending || Boolean(editId) || allIds.length > 0 || startGif.isPending || Boolean(gifId) || startCrop.isPending || Boolean(cropId) || startResolution.isPending || Boolean(resolutionId) || startFps.isPending || Boolean(fpsId) || startVideoEdit.isPending || Boolean(videoEditId)

  let minaStatus: MmaStatus | undefined
  if (isCreating || isEditing) {
    // The step the backend wrote on the generation row, or 'progressing' until there is one to read.
    minaStatus = running?.status ?? 'progressing'
  } else {
    // Nothing running: the block shows the normal brief.
    minaStatus = undefined
  }

  const autoRefill = credits?.mg_mma_preferences?.autoRefill

  // Either mode button also plays the prompt block's entrance: the long one
  // if it has not opened yet, the simple one once it has.
  const pickMode = (next: StudioMode) => {
    setMode(next)
    //This is a method that is called from the parent component (StudioPage) to animate the block at start. It is a default React hook that allows the parent
    //component to call methods on the child component (MinaBlock) through a ref. This method is exposed to the parent component through the ref, it allows the parent
    //component to trigger the animation of the MinaBlock from outside.
    block.current?.animate()
  }

  // The free matchas are granted here rather than in AuthProvider, so the
  // magic-link tab — which never reaches the studio — cannot grant them too.
  useAccountSetup(session)

  return (
    <div className="mina-studio">
      <section className="mina-studio__main">
        <header className="mina-studio__bar">
          <div className="mina-studio__brand">
            <Link className="mina-studio__logo" to="/" aria-label="Mina home">
              <img src={MINA_LOGO_URL} alt="Mina" />
            </Link>
            <RoleTagCard />
          </div>

          <nav className="mina-studio__modes">
            <button
              className={`mina-studio__mode paragraph-title-button bold button${mode === 'create' ? '' : ' muted'}`}
              type="button"
              aria-current={mode === 'create'}
              onClick={() => pickMode('create')}
            >
              Create
            </button>
            <button
              className={`mina-studio__mode paragraph-title-button bold button${mode === 'animate' ? '' : ' muted'}`}
              type="button"
              aria-current={mode === 'animate'}
              onClick={() => pickMode('animate')}
            >
              Animate
            </button>
          </nav>
        </header>

        <main className="mina-studio__prompt">
          <MinaBlock
            ref={block}
            mode={mode}
            onMode={setMode}
            credits={hasCredits ? (credits?.mg_credits ?? 0) : undefined}
            onNeedMatcha={() => setMatchaPanel('buy')}
            onCreate={create}
            uploads={uploads}
            onUploads={setUploads}
            //////////////////////Animate (Mode)//////////////////////////////
            onAnimate={animate}
            animateUploads={animateUploads}
            onAnimateUploads={setAnimateUploads}
            //////////////////////Animate (Mode)//////////////////////////////
            minaStatus={minaStatus}
            minaFlow={isEditing ? 'fingertips' : mode}
            onMinaEnd={endMina}
          />
        </main>

        <AppFooter current="studio" onOpenMatcha={() => setMatchaPanel('buy')} />
      </section>
      {/*the right studio panel and the block.current.OpenFilePickerScene() method is defined in the child component(MinaBlock) */}
      <RightStudioPanel
        mode={mode}
        uploads={uploads}
        animateUploads={animateUploads}
        generations={shownGenerations}
        //This return true if the minaStatus is not undefined, which means that the MinaBlock is currently processing a request. 
        //This disables the edit tools in the RightStudioPanel while Mina is busy.
        isBusy={Boolean(minaStatus)}
        onFingertips={startFingertips}
        onUpload={() => (mode === 'create' ? block.current?.OpenFilePickerScene() : block.current?.openAnimatePicker())}
        onSetScene={(url) => {
          //This line updates the uploads state to include the new scene upload. It filters out any existing scene uploads and adds the new scene upload
          //to the end of the list. The new scene upload is marked as sent, indicating that it has been successfully uploaded to R2 cloudflare. This ensures 
          //that the user can see the newly added scene in the right studio panel and that it is available for use in the generation process.
          setUploads((list) => withScene(list, url))
          //This line calls the showScene() method defined on the MinaBlock component(the child component).
          block.current?.showScene()
        }}
        // Set Frame, on a video: Animate's "Frames & elements", the video first.
        onSetFrame={(url) => block.current?.setFrame(url)}
        onGif={makeGif}
        // The GIF being made (its video and width), from the click until Mina has said it is done.
        gifRun={startGif.isPending || gifId ? startGif.variables : undefined}
        onCrop={makeCrop}
        // The video being cropped, resized, given a new frame rate or erased from, from the click until Mina has said it is done.
        editingVideoUrl={
          startCrop.isPending || cropId
            ? startCrop.variables?.videoUrl
            : startResolution.isPending || resolutionId
              ? startResolution.variables?.videoUrl
              : startFps.isPending || fpsId
                ? startFps.variables?.videoUrl
                : startVideoEdit.isPending || videoEditId
                  ? startVideoEdit.variables?.videoUrl
                  : undefined
        }
        onResolution={makeResolution}
        onFps={makeFps}
        onVideoEdit={makeVideoEdit}
        //we delete the upload from the uploads state and also remove it from the generations state. This ensures that the deleted upload is no longer displayed in the right studio panel
        //and is not available for use in the generation process.
        onNotMinaVideo={() => block.current?.sayWarning(NOT_MINA_VIDEO_LINE)}
        onRemove={(url) => {
          block.current?.removeUpload(url)
          setGenerations((list) => list.filter((entry) => entry !== url))
        }}
      />

      {matchaPanel === 'buy' && (
        <MatchaPanel
          onClose={() => setMatchaPanel(null)}
          isAutoMatchaOn={autoRefill?.enabled ?? false}
          onOpenAutoMatcha={() => setMatchaPanel('auto')}
        />
      )}

      {matchaPanel === 'auto' && (
        <AutoMatchaPanel
          onBack={() => setMatchaPanel('buy')}
          onSaved={() => setMatchaPanel(null)}
          initialAutoRefill={autoRefill}
        />
      )}
    </div>
  )
}
