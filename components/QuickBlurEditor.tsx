// 'use client'

// import { useState, useRef, useEffect } from 'react'

// type BlurMode = 'region' | 'full'

// interface AssetItem {
//   id: string
//   name: string
//   file_type: string
//   signedUrl: string | null
// }

// interface QuickBlurEditorProps {
//   asset: AssetItem
//   onClose: () => void
//   onSave: (file: File) => Promise<void>
// }

// export default function QuickBlurEditor({
//   asset,
//   onClose,
//   onSave,
// }: QuickBlurEditorProps) {
//   const [mode, setMode] = useState<BlurMode>('region')
//   const [blurAmount, setBlurAmount] = useState<number>(16)
//   const [bgDim, setBgDim] = useState<number>(15) // % darkening for full-background mode
//   const [isSaving, setIsSaving] = useState(false)
//   const [error, setError] = useState<string | null>(null)

//   // Normalized selection box (0 to 1 relative to canvas dimensions)
//   const [box, setBox] = useState({ x: 0.25, y: 0.35, w: 0.5, h: 0.2 })
//   const [isDragging, setIsDragging] = useState(false)
//   const dragStartRef = useRef<{ x: number; y: number } | null>(null)

//   const canvasRef = useRef<HTMLCanvasElement | null>(null)
//   const imageRef = useRef<HTMLImageElement | null>(null)

//   const isImage = asset.file_type.startsWith('image/')

//   // Load image with CORS enabled so canvas export works cleanly
//   useEffect(() => {
//     if (!isImage || !asset.signedUrl) return

//     const img = new Image()
//     img.crossOrigin = 'anonymous'
//     img.src = asset.signedUrl
//     img.onload = () => {
//       imageRef.current = img
//       renderCanvas()
//     }
//     img.onerror = () => {
//       setError('Could not load image for editing.')
//     }
//   }, [asset.signedUrl, isImage])

//   // Re-render whenever controls or box change
//   useEffect(() => {
//     renderCanvas()
//   }, [mode, blurAmount, bgDim, box])

//   function renderCanvas() {
//     const canvas = canvasRef.current
//     const img = imageRef.current
//     if (!canvas || !img) return

//     const ctx = canvas.getContext('2d')
//     if (!ctx) return

//     canvas.width = img.naturalWidth
//     canvas.height = img.naturalHeight

//     ctx.clearRect(0, 0, canvas.width, canvas.height)

//     if (mode === 'full') {
//       // Full-frame ambient background blur (scaled slightly to avoid blurred edge bleed)
//       ctx.save()
//       ctx.filter = `blur(${blurAmount}px)`
//       const bleed = blurAmount * 2
//       ctx.drawImage(
//         img,
//         -bleed,
//         -bleed,
//         canvas.width + bleed * 2,
//         canvas.height + bleed * 2
//       )
//       ctx.restore()

//       // Optional subtle dark overlay so foreground clips pop
//       if (bgDim > 0) {
//         ctx.fillStyle = `rgba(0, 0, 0, ${bgDim / 100})`
//         ctx.fillRect(0, 0, canvas.width, canvas.height)
//       }
//     } else {
//       // Base crisp image
//       ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

//       // Blurred region clipped to selection box
//       const rx = box.x * canvas.width
//       const ry = box.y * canvas.height
//       const rw = box.w * canvas.width
//       const rh = box.h * canvas.height

//       if (rw > 0 && rh > 0) {
//         ctx.save()
//         ctx.beginPath()
//         ctx.rect(rx, ry, rw, rh)
//         ctx.clip()
//         ctx.filter = `blur(${blurAmount}px)`
//         ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
//         ctx.restore()
//       }
//     }
//   }

//   function getNormalizedCoords(e: React.MouseEvent<HTMLCanvasElement>) {
//     const rect = e.currentTarget.getBoundingClientRect()
//     const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
//     const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
//     return { x, y }
//   }

//   function handleMouseDown(e: React.MouseEvent<HTMLCanvasElement>) {
//     if (mode !== 'region') return
//     const coords = getNormalizedCoords(e)
//     dragStartRef.current = coords
//     setBox({ x: coords.x, y: coords.y, w: 0, h: 0 })
//     setIsDragging(true)
//   }

//   function handleMouseMove(e: React.MouseEvent<HTMLCanvasElement>) {
//     if (!isDragging || mode !== 'region' || !dragStartRef.current) return
//     const current = getNormalizedCoords(e)
//     const start = dragStartRef.current
//     setBox({
//       x: Math.min(start.x, current.x),
//       y: Math.min(start.y, current.y),
//       w: Math.abs(current.x - start.x),
//       h: Math.abs(current.y - start.y),
//     })
//   }

//   function handleMouseUp() {
//     setIsDragging(false)
//   }

//   async function handleSaveAsset() {
//     const canvas = canvasRef.current
//     if (!canvas) return

//     try {
//       setIsSaving(true)
//       setError(null)

//       const blob = await new Promise<Blob | null>((resolve) =>
//         canvas.toBlob(resolve, 'image/png')
//       )
//       if (!blob) throw new Error('Failed to render blurred image')

//       const suffix = mode === 'full' ? 'bg-blur' : 'redacted'
//       const cleanName = asset.name.replace(/\.[^/.]+$/, '')
//       const file = new File([blob], `${cleanName}-${suffix}-${Date.now()}.png`, {
//         type: 'image/png',
//       })

//       await onSave(file)
//       onClose()
//     } catch (err: any) {
//       setError(err.message || 'Failed to save blurred asset')
//     } finally {
//       setIsSaving(false)
//     }
//   }

//   return (
//     <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
//       <div className="bg-white rounded-xl max-w-2xl w-full p-6 shadow-xl space-y-5">
//         {/* Header */}
//         <div className="flex items-center justify-between border-b border-gray-100 pb-3">
//           <div>
//             <h3 className="text-base font-semibold text-gray-900">Quick Blur</h3>
//             <p className="text-xs text-gray-500 truncate max-w-md">{asset.name}</p>
//           </div>
//           <button
//             onClick={onClose}
//             className="text-sm text-gray-400 hover:text-gray-700 px-2 py-1"
//           >
//             ✕
//           </button>
//         </div>

//         {/* Mode Toggle */}
//         <div className="grid grid-cols-2 gap-2 bg-gray-100 p-1 rounded-lg">
//           <button
//             type="button"
//             onClick={() => setMode('region')}
//             className={`py-2 text-xs font-medium rounded-md transition ${
//               mode === 'region'
//                 ? 'bg-white text-gray-900 shadow-sm'
//                 : 'text-gray-600 hover:text-gray-900'
//             }`}
//           >
//             Region Blur (Hide Info)
//           </button>
//           <button
//             type="button"
//             onClick={() => setMode('full')}
//             className={`py-2 text-xs font-medium rounded-md transition ${
//               mode === 'full'
//                 ? 'bg-white text-gray-900 shadow-sm'
//                 : 'text-gray-600 hover:text-gray-900'
//             }`}
//           >
//             Full-Frame Blur (Background)
//           </button>
//         </div>

//         {/* Canvas Preview */}
//         {isImage ? (
//           <div className="relative bg-gray-950 rounded-lg overflow-hidden flex items-center justify-center max-h-80">
//             <canvas
//               ref={canvasRef}
//               onMouseDown={handleMouseDown}
//               onMouseMove={handleMouseMove}
//               onMouseUp={handleMouseUp}
//               onMouseLeave={handleMouseUp}
//               className={`max-h-80 w-auto object-contain ${
//                 mode === 'region' ? 'cursor-crosshair' : 'cursor-default'
//               }`}
//             />
//             {mode === 'region' && (
//               <span className="absolute bottom-2 left-2 text-[11px] bg-black/70 text-white px-2 py-0.5 rounded">
//                 Click and drag anywhere on image to move blur box
//               </span>
//             )}
//           </div>
//         ) : (
//           <div className="py-12 text-center text-sm text-gray-500 bg-gray-50 rounded-lg">
//             Video blur rendering is coming right in the next step! Test with an image first.
//           </div>
//         )}

//         {/* Controls */}
//         <div className="space-y-3">
//           <div>
//             <div className="flex justify-between text-xs text-gray-600 mb-1">
//               <span>Blur Intensity</span>
//               <span>{blurAmount}px</span>
//             </div>
//             <input
//               type="range"
//               min={4}
//               max={45}
//               value={blurAmount}
//               onChange={(e) => setBlurAmount(Number(e.target.value))}
//               className="w-full accent-black"
//             />
//           </div>

//           {mode === 'full' && (
//             <div>
//               <div className="flex justify-between text-xs text-gray-600 mb-1">
//                 <span>Background Dim (for foreground contrast)</span>
//                 <span>{bgDim}%</span>
//               </div>
//               <input
//                 type="range"
//                 min={0}
//                 max={60}
//                 value={bgDim}
//                 onChange={(e) => setBgDim(Number(e.target.value))}
//                 className="w-full accent-black"
//               />
//             </div>
//           )}
//         </div>

//         {error && <p className="text-xs text-red-600">{error}</p>}

//         {/* Footer Actions */}
//         <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
//           <button
//             type="button"
//             onClick={onClose}
//             disabled={isSaving}
//             className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
//           >
//             Cancel
//           </button>
//           {isImage && (
//             <button
//               type="button"
//               onClick={handleSaveAsset}
//               disabled={isSaving}
//               className="px-4 py-2 text-sm bg-black text-white rounded-md hover:bg-gray-800 disabled:opacity-50"
//             >
//               {isSaving ? 'Saving...' : 'Save as New Asset'}
//             </button>
//           )}
//         </div>
//       </div>
//     </div>
//   )
// }


'use client'

import { useState, useRef, useEffect, useCallback } from 'react'

type BlurMode = 'region' | 'full'

interface AssetItem {
  id: string
  name: string
  file_type: string
  signedUrl: string | null
}

interface QuickBlurEditorProps {
  asset: AssetItem
  onClose: () => void
  onSave: (file: File) => Promise<void>
}

export default function QuickBlurEditor({
  asset,
  onClose,
  onSave,
}: QuickBlurEditorProps) {
  const [mode, setMode] = useState<BlurMode>('region')
  const [blurAmount, setBlurAmount] = useState<number>(16)
  const [bgDim, setBgDim] = useState<number>(15)
  const [isSaving, setIsSaving] = useState(false)
  const [renderProgress, setRenderProgress] = useState<number>(0)
  const [isPlaying, setIsPlaying] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Normalized selection box (0 to 1 relative to canvas dimensions)
  const [box, setBox] = useState({ x: 0.25, y: 0.35, w: 0.5, h: 0.2 })
  const [isDragging, setIsDragging] = useState(false)
  const dragStartRef = useRef<{ x: number; y: number } | null>(null)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const imageRef = useRef<HTMLImageElement | null>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const animFrameRef = useRef<number | null>(null)

  // Keep latest settings in refs so the video animation loop always reads fresh values
  const settingsRef = useRef({ mode, blurAmount, bgDim, box })
  useEffect(() => {
    settingsRef.current = { mode, blurAmount, bgDim, box }
    if (isImage) {
      drawFrameToCanvas()
    }
  }, [mode, blurAmount, bgDim, box])

  const isImage = asset.file_type.startsWith('image/')
  const isVideo = asset.file_type.startsWith('video/')

  // Core drawing function shared by both Image and Video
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

    const { mode: curMode, blurAmount: curBlur, bgDim: curDim, box: curBox } =
      settingsRef.current

    ctx.clearRect(0, 0, width, height)

    if (curMode === 'full') {
      ctx.save()
      ctx.filter = `blur(${curBlur}px)`
      const bleed = curBlur * 2
      ctx.drawImage(source, -bleed, -bleed, width + bleed * 2, height + bleed * 2)
      ctx.restore()

      if (curDim > 0) {
        ctx.fillStyle = `rgba(0, 0, 0, ${curDim / 100})`
        ctx.fillRect(0, 0, width, height)
      }
    } else {
      // Base crisp frame
      ctx.drawImage(source, 0, 0, width, height)

      // Blurred region clipped to box
      const rx = curBox.x * width
      const ry = curBox.y * height
      const rw = curBox.w * width
      const rh = curBox.h * height

      if (rw > 0 && rh > 0) {
        ctx.save()
        ctx.beginPath()
        ctx.rect(rx, ry, rw, rh)
        ctx.clip()
        ctx.filter = `blur(${curBlur}px)`
        ctx.drawImage(source, 0, 0, width, height)
        ctx.restore()
      }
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
    img.onerror = () => setError('Could not load image for editing.')
  }, [asset.signedUrl, isImage, drawFrameToCanvas])

  // Load Video + Start Live Preview Loop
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
      const renderLoop = () => {
        if (!active) return
        drawFrameToCanvas()
        animFrameRef.current = requestAnimationFrame(renderLoop)
      }
      renderLoop()
    }

    video.onerror = () => setError('Could not load video for editing.')

    return () => {
      active = false
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current)
      video.pause()
      video.src = ''
    }
  }, [asset.signedUrl, isVideo, drawFrameToCanvas])

  function toggleVideoPlayback() {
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

  function getNormalizedCoords(e: React.MouseEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
    return { x, y }
  }

  function handleMouseDown(e: React.MouseEvent<HTMLCanvasElement>) {
    if (mode !== 'region' || isSaving) return
    const coords = getNormalizedCoords(e)
    dragStartRef.current = coords
    setBox({ x: coords.x, y: coords.y, w: 0, h: 0 })
    setIsDragging(true)
  }

  function handleMouseMove(e: React.MouseEvent<HTMLCanvasElement>) {
    if (!isDragging || mode !== 'region' || !dragStartRef.current || isSaving) return
    const current = getNormalizedCoords(e)
    const start = dragStartRef.current
    setBox({
      x: Math.min(start.x, current.x),
      y: Math.min(start.y, current.y),
      w: Math.abs(current.x - start.x),
      h: Math.abs(current.y - start.y),
    })
  }

  function handleMouseUp() {
    setIsDragging(false)
  }

  async function handleSaveAsset() {
    const canvas = canvasRef.current
    if (!canvas) return

    const suffix = mode === 'full' ? 'bg-blur' : 'redacted'
    const cleanName = asset.name.replace(/\.[^/.]+$/, '')

    // 1. IMAGE EXPORT
    if (isImage) {
      try {
        setIsSaving(true)
        setError(null)

        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, 'image/png')
        )
        if (!blob) throw new Error('Failed to render blurred image')

        const file = new File([blob], `${cleanName}-${suffix}-${Date.now()}.png`, {
          type: 'image/png',
        })

        await onSave(file)
        onClose()
      } catch (err: any) {
        setError(err.message || 'Failed to save blurred image')
        setIsSaving(false)
      }
      return
    }

    // 2. VIDEO EXPORT (Real-time pass from 0:00 to end with audio)
    if (isVideo && asset.signedUrl) {
      try {
        setIsSaving(true)
        setRenderProgress(0)
        setError(null)

        // Pause preview video so it doesn't compete
        if (videoRef.current) videoRef.current.pause()

        // Create a dedicated render video element so audio routing is clean
        const renderVideo = document.createElement('video')
        renderVideo.crossOrigin = 'anonymous'
        renderVideo.src = asset.signedUrl
        renderVideo.playsInline = true
        renderVideo.muted = false
        renderVideo.currentTime = 0

        await new Promise<void>((resolve, reject) => {
          renderVideo.onloadeddata = () => resolve()
          renderVideo.onerror = () => reject(new Error('Failed to load video for export'))
        })

        // Swap videoRef temporarily so drawFrameToCanvas renders the exact export playback
        const prevPreviewVideo = videoRef.current
        videoRef.current = renderVideo

        const canvasStream = canvas.captureStream(30)

        // Capture audio track via Web Audio API without blasting speakers
        let audioCtx: AudioContext | null = null
        try {
          audioCtx = new AudioContext()
          const sourceNode = audioCtx.createMediaElementSource(renderVideo)
          const destNode = audioCtx.createMediaStreamDestination()
          sourceNode.connect(destNode)
          destNode.stream.getAudioTracks().forEach((track) => {
            canvasStream.addTrack(track)
          })
        } catch {
          // Video may have no audio track; continue with video-only stream
        }

        const chunks: Blob[] = []
        const recorder = new MediaRecorder(canvasStream, {
          mimeType: 'video/webm; codecs=vp9',
        })

        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunks.push(e.data)
        }

        const recordingDone = new Promise<Blob>((resolve) => {
          recorder.onstop = () => {
            resolve(new Blob(chunks, { type: 'video/webm' }))
          }
        })

        recorder.start()
        await renderVideo.play()

        // Progress & render loop until video ends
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
        videoRef.current = prevPreviewVideo

        const file = new File([finalBlob], `${cleanName}-${suffix}-${Date.now()}.webm`, {
          type: 'video/webm',
        })

        await onSave(file)
        onClose()
      } catch (err: any) {
        console.error(err)
        setError(err.message || 'Failed to render blurred video')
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
            <h3 className="text-base font-semibold text-gray-900">Quick Blur</h3>
            <p className="text-xs text-gray-500 truncate max-w-md">{asset.name}</p>
          </div>
          <button
            onClick={onClose}
            disabled={isSaving}
            className="text-sm text-gray-400 hover:text-gray-700 px-2 py-1 disabled:opacity-40"
          >
            ✕
          </button>
        </div>

        {/* Mode Toggle */}
        <div className="grid grid-cols-2 gap-2 bg-gray-100 p-1 rounded-lg">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => setMode('region')}
            className={`py-2 text-xs font-medium rounded-md transition ${
              mode === 'region'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Region Blur (Hide Info)
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => setMode('full')}
            className={`py-2 text-xs font-medium rounded-md transition ${
              mode === 'full'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Full-Frame Blur (Background)
          </button>
        </div>

        {/* Canvas Preview */}
        {(isImage || isVideo) && (
          <div className="relative bg-gray-950 rounded-lg overflow-hidden flex items-center justify-center max-h-80">
            <canvas
              ref={canvasRef}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              className={`max-h-80 w-auto object-contain ${
                mode === 'region' && !isSaving ? 'cursor-crosshair' : 'cursor-default'
              }`}
            />

            {mode === 'region' && !isSaving && (
              <span className="absolute bottom-2 left-2 text-[11px] bg-black/70 text-white px-2 py-0.5 rounded pointer-events-none">
                Click and drag anywhere to move blur box
              </span>
            )}

            {isVideo && !isSaving && (
              <button
                type="button"
                onClick={toggleVideoPlayback}
                className="absolute bottom-2 right-2 text-[11px] bg-black/75 hover:bg-black text-white px-2.5 py-1 rounded"
              >
                {isPlaying ? 'Pause' : 'Play'}
              </button>
            )}

            {isSaving && isVideo && (
              <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-white">
                <p className="text-sm font-medium">Rendering blurred video...</p>
                <p className="text-xs text-gray-300 mt-1">{renderProgress}%</p>
              </div>
            )}
          </div>
        )}

        {/* Controls */}
        <div className="space-y-3">
          <div>
            <div className="flex justify-between text-xs text-gray-600 mb-1">
              <span>Blur Intensity</span>
              <span>{blurAmount}px</span>
            </div>
            <input
              type="range"
              min={4}
              max={45}
              disabled={isSaving}
              value={blurAmount}
              onChange={(e) => setBlurAmount(Number(e.target.value))}
              className="w-full accent-black"
            />
          </div>

          {mode === 'full' && (
            <div>
              <div className="flex justify-between text-xs text-gray-600 mb-1">
                <span>Background Dim (for foreground contrast)</span>
                <span>{bgDim}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={60}
                disabled={isSaving}
                value={bgDim}
                onChange={(e) => setBgDim(Number(e.target.value))}
                className="w-full accent-black"
              />
            </div>
          )}
        </div>

        {error && <p className="text-xs text-red-600">{error}</p>}

        {/* Footer Actions */}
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