export interface HeadlessStudioPreset {
  cropAspect?: 'free' | '9:16' | '1:1' | '16:9'
  zoomScale?: number
  panX?: number
  panY?: number
  zoomOutBackdrop?: 'blur' | 'black'
  blurMode?: 'region' | 'full'
  blurIntensity?: number
  blurRect?: { x: number; y: number; w: number; h: number }
  brightness?: number
  contrast?: number
  vignette?: number
  volumeGain?: number
}

function computeCropBox(
  srcW: number,
  srcH: number,
  cropAspect?: 'free' | '9:16' | '1:1' | '16:9'
) {
  if (!cropAspect || cropAspect === 'free') {
    return { sx: 0, sy: 0, sw: srcW, sh: srcH }
  }

  const targetRatio =
    cropAspect === '9:16' ? 9 / 16 : cropAspect === '1:1' ? 1 : 16 / 9
  const srcRatio = srcW / srcH

  let normW = 1
  let normH = 1
  if (srcRatio > targetRatio) {
    normW = targetRatio / srcRatio
  } else {
    normH = srcRatio / targetRatio
  }

  const normX = (1 - normW) / 2
  const normY = (1 - normH) / 2

  return {
    sx: Math.round(normX * srcW),
    sy: Math.round(normY * srcH),
    sw: Math.max(16, Math.round(normW * srcW)),
    sh: Math.max(16, Math.round(normH * srcH)),
  }
}

function drawComposedFrame(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement | HTMLVideoElement,
  srcW: number,
  srcH: number,
  preset: HeadlessStudioPreset
) {
  const { sx, sy, sw, sh } = computeCropBox(srcW, srcH, preset.cropAspect)
  const outW = sw
  const outH = sh

  if (ctx.canvas.width !== outW || ctx.canvas.height !== outH) {
    ctx.canvas.width = outW
    ctx.canvas.height = outH
  }

  const zoomScale = preset.zoomScale ?? 1
  const panX = preset.panX ?? 0
  const panY = preset.panY ?? 0
  const brightness = preset.brightness ?? 100
  const contrast = preset.contrast ?? 100
  const vignette = preset.vignette ?? 0
  const blurMode = preset.blurMode ?? 'region'
  const blurIntensity = preset.blurIntensity ?? 0
  const blurRect = preset.blurRect ?? { x: 0.2, y: 0.25, w: 0.6, h: 0.2 }

  ctx.save()
  ctx.clearRect(0, 0, outW, outH)

  // Backdrop when zoomed out (< 1.0x)
  if (zoomScale < 1) {
    if ((preset.zoomOutBackdrop || 'blur') === 'blur') {
      ctx.save()
      ctx.filter = 'blur(24px) brightness(75%)'
      ctx.drawImage(source, sx, sy, sw, sh, -24, -24, outW + 48, outH + 48)
      ctx.restore()
    } else {
      ctx.fillStyle = '#000000'
      ctx.fillRect(0, 0, outW, outH)
    }
  }

  const destW = outW * zoomScale
  const destH = outH * zoomScale
  const maxOffsetX = Math.abs(destW - outW) / 2
  const maxOffsetY = Math.abs(destH - outH) / 2
  const offsetX = (outW - destW) / 2 + (panX / 100) * maxOffsetX
  const offsetY = (outH - destH) / 2 + (panY / 100) * maxOffsetY

  if (blurMode === 'full' && blurIntensity > 0) {
    ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) blur(${blurIntensity}px)`
    ctx.drawImage(
      source,
      sx,
      sy,
      sw,
      sh,
      offsetX - blurIntensity,
      offsetY - blurIntensity,
      destW + blurIntensity * 2,
      destH + blurIntensity * 2
    )
  } else {
    ctx.filter = `brightness(${brightness}%) contrast(${contrast}%)`
    ctx.drawImage(source, sx, sy, sw, sh, offsetX, offsetY, destW, destH)
  }
  ctx.filter = 'none'

  // Region Blur
  if (blurMode === 'region' && blurIntensity > 0) {
    const bx = blurRect.x * outW
    const by = blurRect.y * outH
    const bw = blurRect.w * outW
    const bh = blurRect.h * outH

    ctx.save()
    ctx.beginPath()
    ctx.rect(bx, by, bw, bh)
    ctx.clip()
    ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) blur(${blurIntensity}px)`
    ctx.drawImage(source, sx, sy, sw, sh, offsetX, offsetY, destW, destH)
    ctx.restore()
  }

  // Vignette
  if (vignette > 0) {
    const grad = ctx.createRadialGradient(
      outW / 2,
      outH / 2,
      outW * 0.25,
      outW / 2,
      outH / 2,
      Math.max(outW, outH) * 0.72
    )
    grad.addColorStop(0, 'rgba(0,0,0,0)')
    grad.addColorStop(1, `rgba(0,0,0,${(vignette / 100) * 0.85})`)
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, outW, outH)
  }

  ctx.restore()
}

export async function renderEditedAssetHeadless(params: {
  assetName: string
  fileType: string
  signedUrl: string
  preset: HeadlessStudioPreset
  onProgress?: (msg: string) => void
}): Promise<File> {
  const { assetName, fileType, signedUrl, preset, onProgress } = params
  const baseName = assetName.replace(/\.[^/.]+$/, '')
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!

  // 1. IMAGE PIPELINE
  if (fileType.startsWith('image/')) {
    onProgress?.('Rendering edited image...')
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.src = signedUrl
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error(`Failed to load image "${assetName}"`))
    })

    drawComposedFrame(ctx, img, img.naturalWidth, img.naturalHeight, preset)

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/png')
    )
    if (!blob) throw new Error('Failed to encode edited PNG')

    return new File([blob], `${baseName}-edited-${Date.now()}.png`, {
      type: 'image/png',
    })
  }

  // 2. VIDEO PIPELINE
  if (fileType.startsWith('video/')) {
    const video = document.createElement('video')
    video.crossOrigin = 'anonymous'
    video.src = signedUrl
    video.playsInline = true
    video.muted = false

    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve()
      video.onerror = () => reject(new Error(`Failed to load video "${assetName}"`))
    })

    // Draw initial frame so canvas dimensions are set before captureStream
    drawComposedFrame(ctx, video, video.videoWidth, video.videoHeight, preset)

    const canvasStream = canvas.captureStream(30)

    // Route audio with optional gain (and mute speaker output during background render)
    const audioCtx = new AudioContext()
    const sourceNode = audioCtx.createMediaElementSource(video)
    const gainNode = audioCtx.createGain()
    gainNode.gain.value = preset.volumeGain ?? 1
    const destNode = audioCtx.createMediaStreamDestination()

    sourceNode.connect(gainNode)
    gainNode.connect(destNode)

    destNode.stream.getAudioTracks().forEach((track) => {
      canvasStream.addTrack(track)
    })

    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
      ? 'video/webm;codecs=vp9,opus'
      : 'video/webm'

    const chunks: Blob[] = []
    const recorder = new MediaRecorder(canvasStream, {
      mimeType,
      videoBitsPerSecond: 5_000_000,
    })

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data)
    }

    const recordingStopped = new Promise<Blob>((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }))
    })

    let animId: number | null = null
    const renderLoop = () => {
      if (!video.paused && !video.ended) {
        drawComposedFrame(ctx, video, video.videoWidth, video.videoHeight, preset)
        const pct = video.duration
          ? Math.min(99, Math.round((video.currentTime / video.duration) * 100))
          : 0
        onProgress?.(`Rendering video pass (${pct}%)...`)
      }
      animId = requestAnimationFrame(renderLoop)
    }

    recorder.start(200)
    animId = requestAnimationFrame(renderLoop)
    await video.play()

    await new Promise<void>((resolve) => {
      video.onended = () => resolve()
    })

    if (animId) cancelAnimationFrame(animId)
    recorder.stop()
    const finalBlob = await recordingStopped
    await audioCtx.close()

    return new File([finalBlob], `${baseName}-edited-${Date.now()}.webm`, {
      type: 'video/webm',
    })
  }

  throw new Error(`Unsupported media type: ${fileType}`)
}