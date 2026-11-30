'use client'

import { useState, useRef, useEffect, useCallback } from 'react'

interface AssetItem {
  id: string
  name: string
  file_type: string
  signedUrl: string | null
}

interface QuickAdjustEditorProps {
  asset: AssetItem
  onClose: () => void
  onSave: (file: File) => Promise<void>
}

export default function QuickAdjustEditor({
  asset,
  onClose,
  onSave,
}: QuickAdjustEditorProps) {
  const [brightness, setBrightness] = useState<number>(100) // %
  const [contrast, setContrast] = useState<number>(100) // %
  const [vignette, setVignette] = useState<number>(0) // 0 to 80% soft edge
  const [volumeGain, setVolumeGain] = useState<number>(100) // 50% to 200%
  const [isSaving, setIsSaving] = useState(false)
  const [renderProgress, setRenderProgress] = useState<number>(0)
  const [isPlaying, setIsPlaying] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const imageRef = useRef<HTMLImageElement | null>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const animFrameRef = useRef<number | null>(null)

  const settingsRef = useRef({ brightness, contrast, vignette })
  useEffect(() => {
    settingsRef.current = { brightness, contrast, vignette }
    if (isImage) {
      drawFrameToCanvas()
    }
  }, [brightness, contrast, vignette])

  const isImage = asset.file_type.startsWith('image/')
  const isVideo = asset.file_type.startsWith('video/')

  const drawFrameToCanvas = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const source = isImage ? imageRef.current : videoRef.current
    if (!source) return

    const width = isImage
      ? (source as HTMLImageElement).naturalWidth
      : (source as HTMLVideoElement).videoWidth
    const height = isImage
      ? (source as HTMLImageElement).naturalHeight
      : (source as HTMLVideoElement).videoHeight

    if (!width || !height) return

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }

    const { brightness: b, contrast: c, vignette: v } = settingsRef.current

    ctx.clearRect(0, 0, width, height)

    // 1. Apply brightness & contrast filters
    ctx.save()
    ctx.filter = `brightness(${b}%) contrast(${c}%)`
    ctx.drawImage(source, 0, 0, width, height)
    ctx.restore()

    // 2. Apply soft edge / radial vignette if > 0
    if (v > 0) {
      const cx = width / 2
      const cy = height / 2
      const outerRadius = Math.sqrt(cx * cx + cy * cy)
      const innerRadius = outerRadius * (1 - v / 110)

      const gradient = ctx.createRadialGradient(
        cx,
        cy,
        Math.max(0, innerRadius),
        cx,
        cy,
        outerRadius
      )
      gradient.addColorStop(0, 'rgba(0,0,0,0)')
      gradient.addColorStop(1, `rgba(0,0,0,${Math.min(0.85, v / 100)})`)

      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, width, height)
    }
  }, [isImage])

  // Load Image
  useEffect(() => {
    if (!isImage || !asset.signedUrl) return

    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.src = asset.signedUrl
    img.onload = () => {
      imageRef.current = img
      drawFrameToCanvas()
    }
    img.onerror = () => setError('Could not load image.')
  }, [asset.signedUrl, isImage, drawFrameToCanvas])

  // Load Video Preview
  useEffect(() => {
    if (!isVideo || !asset.signedUrl) return

    const video = document.createElement('video')
    video.crossOrigin = 'anonymous'
    video.src = asset.signedUrl
    video.loop = true
    video.muted = true
    video.playsInline = true
    videoRef.current = video

    let active = true

    video.onloadeddata = () => {
      video.play().catch(() => {})
      const loop = () => {
        if (!active) return
        drawFrameToCanvas()
        animFrameRef.current = requestAnimationFrame(loop)
      }
      loop()
    }

    video.onerror = () => setError('Could not load video.')

    return () => {
      active = false
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current)
      video.pause()
      video.src = ''
    }
  }, [asset.signedUrl, isVideo, drawFrameToCanvas])

  function togglePlayback() {
    const video = videoRef.current
    if (!video || isSaving) return
    if (video.paused) {
      video.play()
      setIsPlaying(true)
    } else {
      video.pause()
      setIsPlaying(false)
    }
  }

  function resetAll() {
    setBrightness(100)
    setContrast(100)
    setVignette(0)
    setVolumeGain(100)
  }

  async function handleSaveAsset() {
    const canvas = canvasRef.current
    if (!canvas) return

    const cleanName = asset.name.replace(/\.[^/.]+$/, '')

    if (isImage) {
      try {
        setIsSaving(true)
        setError(null)
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, 'image/png')
        )
        if (!blob) throw new Error('Failed to render image')

        const file = new File([blob], `${cleanName}-adjusted-${Date.now()}.png`, {
          type: 'image/png',
        })
        await onSave(file)
        onClose()
      } catch (err: any) {
        setError(err.message || 'Failed to save image')
        setIsSaving(false)
      }
      return
    }

    if (isVideo && asset.signedUrl) {
      try {
        setIsSaving(true)
        setRenderProgress(0)
        setError(null)

        if (videoRef.current) videoRef.current.pause()

        const renderVideo = document.createElement('video')
        renderVideo.crossOrigin = 'anonymous'
        renderVideo.src = asset.signedUrl
        renderVideo.playsInline = true
        renderVideo.muted = false
        renderVideo.currentTime = 0

        await new Promise<void>((resolve, reject) => {
          renderVideo.onloadeddata = () => resolve()
          renderVideo.onerror = () => reject(new Error('Failed to load video'))
        })

        const prevVideo = videoRef.current
        videoRef.current = renderVideo

        const canvasStream = canvas.captureStream(30)

        // Route audio through GainNode so volume adjustment is baked into the file
        let audioCtx: AudioContext | null = null
        try {
          audioCtx = new AudioContext()
          const sourceNode = audioCtx.createMediaElementSource(renderVideo)
          const gainNode = audioCtx.createGain()
          gainNode.gain.value = volumeGain / 100
          const destNode = audioCtx.createMediaStreamDestination()

          sourceNode.connect(gainNode)
          gainNode.connect(destNode)

          destNode.stream.getAudioTracks().forEach((track) => {
            canvasStream.addTrack(track)
          })
        } catch {
          // Video without audio track
        }

        const chunks: Blob[] = []
        const recorder = new MediaRecorder(canvasStream, {
          mimeType: 'video/webm; codecs=vp9',
        })
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunks.push(e.data)
        }

        const recordingDone = new Promise<Blob>((resolve) => {
          recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }))
        })

        recorder.start()
        await renderVideo.play()

        await new Promise<void>((resolve) => {
          const step = () => {
            if (renderVideo.ended || renderVideo.paused) {
              resolve()
              return
            }
            drawFrameToCanvas()
            if (renderVideo.duration > 0) {
              setRenderProgress(
                Math.min(99, Math.round((renderVideo.currentTime / renderVideo.duration) * 100))
              )
            }
            requestAnimationFrame(step)
          }
          step()
        })

        recorder.stop()
        const finalBlob = await recordingDone
        setRenderProgress(100)

        if (audioCtx) await audioCtx.close()
        videoRef.current = prevVideo

        const file = new File([finalBlob], `${cleanName}-adjusted-${Date.now()}.webm`, {
          type: 'video/webm',
        })

        await onSave(file)
        onClose()
      } catch (err: any) {
        setError(err.message || 'Failed to render adjusted video')
        setIsSaving(false)
      }
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl max-w-2xl w-full p-6 shadow-xl space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <div>
            <h3 className="text-base font-semibold text-gray-900">Quick Adjust & Polish</h3>
            <p className="text-xs text-gray-500 truncate max-w-md">{asset.name}</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={resetAll}
              disabled={isSaving}
              className="text-xs text-gray-500 hover:text-gray-900"
            >
              Reset
            </button>
            <button
              onClick={onClose}
              disabled={isSaving}
              className="text-sm text-gray-400 hover:text-gray-700 px-2 py-1"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Canvas Preview */}
        <div className="relative bg-gray-950 rounded-lg overflow-hidden flex items-center justify-center max-h-72">
          <canvas ref={canvasRef} className="max-h-72 w-auto object-contain" />

          {isVideo && !isSaving && (
            <button
              type="button"
              onClick={togglePlayback}
              className="absolute bottom-2 right-2 text-[11px] bg-black/75 hover:bg-black text-white px-2.5 py-1 rounded"
            >
              {isPlaying ? 'Pause' : 'Play'}
            </button>
          )}

          {isSaving && isVideo && (
            <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-white">
              <p className="text-sm font-medium">Rendering adjusted video...</p>
              <p className="text-xs text-gray-300 mt-1">{renderProgress}%</p>
            </div>
          )}
        </div>

        {/* Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <div className="flex justify-between text-xs text-gray-600 mb-1">
              <span>Brightness</span>
              <span>{brightness}%</span>
            </div>
            <input
              type="range"
              min={50}
              max={150}
              disabled={isSaving}
              value={brightness}
              onChange={(e) => setBrightness(Number(e.target.value))}
              className="w-full accent-black"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs text-gray-600 mb-1">
              <span>Contrast</span>
              <span>{contrast}%</span>
            </div>
            <input
              type="range"
              min={50}
              max={150}
              disabled={isSaving}
              value={contrast}
              onChange={(e) => setContrast(Number(e.target.value))}
              className="w-full accent-black"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs text-gray-600 mb-1">
              <span>Soft Edge / Vignette</span>
              <span>{vignette}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={80}
              disabled={isSaving}
              value={vignette}
              onChange={(e) => setVignette(Number(e.target.value))}
              className="w-full accent-black"
            />
          </div>

          {isVideo && (
            <div>
              <div className="flex justify-between text-xs text-gray-600 mb-1">
                <span>Audio Volume / Boost</span>
                <span>{volumeGain}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={200}
                disabled={isSaving}
                value={volumeGain}
                onChange={(e) => setVolumeGain(Number(e.target.value))}
                className="w-full accent-black"
              />
            </div>
          )}
        </div>

        {error && <p className="text-xs text-red-600">{error}</p>}

        {/* Footer */}
        <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSaveAsset}
            disabled={isSaving}
            className="px-4 py-2 text-sm bg-black text-white rounded-md hover:bg-gray-800 disabled:opacity-50"
          >
            {isSaving
              ? isVideo
                ? `Rendering (${renderProgress}%)...`
                : 'Saving...'
              : 'Save as New Asset'}
          </button>
        </div>
      </div>
    </div>
  )
}