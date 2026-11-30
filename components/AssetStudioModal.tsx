// 'use client'

// import { useState, useRef, useEffect, useCallback } from 'react'

// type StudioTab = 'blur' | 'adjust'
// type BlurMode = 'region' | 'full'

// export interface StudioAsset {
//   id: string
//   name: string
//   file_type: string
//   signedUrl: string | null
// }

// interface AssetStudioModalProps {
//   asset: StudioAsset
//   onClose: () => void
//   onSaveFinal: (file: File) => Promise<void>
// }

// export default function AssetStudioModal({
//   asset,
//   onClose,
//   onSaveFinal,
// }: AssetStudioModalProps) {
//   const [activeTab, setActiveTab] = useState<StudioTab>('blur')

//   // In-memory staged asset state (avoids Supabase uploads until final approval)
//   const [workingUrl, setWorkingUrl] = useState<string | null>(asset.signedUrl)
//   const [workingBlob, setWorkingBlob] = useState<Blob | null>(null)
//   const [appliedSteps, setAppliedSteps] = useState<string[]>([])
//   const objectUrlsRef = useRef<string[]>([])

//   // Blur tab controls
//   const [blurMode, setBlurMode] = useState<BlurMode>('region')
//   const [blurAmount, setBlurAmount] = useState<number>(16)
//   const [bgDim, setBgDim] = useState<number>(15)
//   const [box, setBox] = useState({ x: 0.25, y: 0.35, w: 0.5, h: 0.2 })
//   const [isDragging, setIsDragging] = useState(false)
//   const dragStartRef = useRef<{ x: number; y: number } | null>(null)

//   // Adjust tab controls
//   const [brightness, setBrightness] = useState<number>(100)
//   const [contrast, setContrast] = useState<number>(100)
//   const [vignette, setVignette] = useState<number>(0)
//   const [volumeGain, setVolumeGain] = useState<number>(100)

//   // Processing / UI states
//   const [isProcessing, setIsProcessing] = useState(false)
//   const [statusLabel, setStatusLabel] = useState<string>('')
//   const [progress, setProgress] = useState<number>(0)
//   const [isPlaying, setIsPlaying] = useState(true)
//   const [error, setError] = useState<string | null>(null)

//   const canvasRef = useRef<HTMLCanvasElement | null>(null)
//   const imageRef = useRef<HTMLImageElement | null>(null)
//   const videoRef = useRef<HTMLVideoElement | null>(null)
//   const animFrameRef = useRef<number | null>(null)

//   const isImage = asset.file_type.startsWith('image/')
//   const isVideo = asset.file_type.startsWith('video/')

//   // Clean up any temporary Blob URLs when modal closes
//   useEffect(() => {
//     return () => {
//       objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
//     }
//   }, [])

//   // Keep latest live settings in a ref so the 60fps preview loop stays smooth
//   const liveSettingsRef = useRef({
//     activeTab,
//     blurMode,
//     blurAmount,
//     bgDim,
//     box,
//     brightness,
//     contrast,
//     vignette,
//   })

//   useEffect(() => {
//     liveSettingsRef.current = {
//       activeTab,
//       blurMode,
//       blurAmount,
//       bgDim,
//       box,
//       brightness,
//       contrast,
//       vignette,
//     }
//     if (isImage) {
//       drawFrameToCanvas()
//     }
//   }, [activeTab, blurMode, blurAmount, bgDim, box, brightness, contrast, vignette])

//   // Renders the current working media + active tab's live effect onto the canvas
//   const drawFrameToCanvas = useCallback(() => {
//     const canvas = canvasRef.current
//     if (!canvas) return
//     const ctx = canvas.getContext('2d')
//     if (!ctx) return

//     const source = isImage ? imageRef.current : videoRef.current
//     if (!source) return

//     const width = isImage
//       ? (source as HTMLImageElement).naturalWidth
//       : (source as HTMLVideoElement).videoWidth
//     const height = isImage
//       ? (source as HTMLImageElement).naturalHeight
//       : (source as HTMLVideoElement).videoHeight

//     if (!width || !height) return

//     if (canvas.width !== width || canvas.height !== height) {
//       canvas.width = width
//       canvas.height = height
//     }

//     const s = liveSettingsRef.current
//     ctx.clearRect(0, 0, width, height)

//     if (s.activeTab === 'blur') {
//       if (s.blurMode === 'full') {
//         ctx.save()
//         ctx.filter = `blur(${s.blurAmount}px)`
//         const bleed = s.blurAmount * 2
//         ctx.drawImage(source, -bleed, -bleed, width + bleed * 2, height + bleed * 2)
//         ctx.restore()

//         if (s.bgDim > 0) {
//           ctx.fillStyle = `rgba(0, 0, 0, ${s.bgDim / 100})`
//           ctx.fillRect(0, 0, width, height)
//         }
//       } else {
//         ctx.drawImage(source, 0, 0, width, height)

//         const rx = s.box.x * width
//         const ry = s.box.y * height
//         const rw = s.box.w * width
//         const rh = s.box.h * height

//         if (rw > 0 && rh > 0) {
//           ctx.save()
//           ctx.beginPath()
//           ctx.rect(rx, ry, rw, rh)
//           ctx.clip()
//           ctx.filter = `blur(${s.blurAmount}px)`
//           ctx.drawImage(source, 0, 0, width, height)
//           ctx.restore()
//         }
//       }
//     } else {
//       // ADJUST TAB
//       ctx.save()
//       ctx.filter = `brightness(${s.brightness}%) contrast(${s.contrast}%)`
//       ctx.drawImage(source, 0, 0, width, height)
//       ctx.restore()

//       if (s.vignette > 0) {
//         const cx = width / 2
//         const cy = height / 2
//         const outerRadius = Math.sqrt(cx * cx + cy * cy)
//         const innerRadius = outerRadius * (1 - s.vignette / 110)

//         const gradient = ctx.createRadialGradient(
//           cx,
//           cy,
//           Math.max(0, innerRadius),
//           cx,
//           cy,
//           outerRadius
//         )
//         gradient.addColorStop(0, 'rgba(0,0,0,0)')
//         gradient.addColorStop(1, `rgba(0,0,0,${Math.min(0.85, s.vignette / 100)})`)

//         ctx.fillStyle = gradient
//         ctx.fillRect(0, 0, width, height)
//       }
//     }
//   }, [isImage])

//   // Load or reload workingUrl whenever a step is applied or reset
//   useEffect(() => {
//     if (!workingUrl) return

//     if (isImage) {
//       const img = new Image()
//       img.crossOrigin = 'anonymous'
//       img.src = workingUrl
//       img.onload = () => {
//         imageRef.current = img
//         drawFrameToCanvas()
//       }
//       img.onerror = () => setError('Could not load image.')
//       return
//     }

//     if (isVideo) {
//       const video = document.createElement('video')
//       video.crossOrigin = 'anonymous'
//       video.src = workingUrl
//       video.loop = true
//       video.muted = true
//       video.playsInline = true
//       videoRef.current = video

//       let active = true

//       video.onloadeddata = () => {
//         video.play().catch(() => {})
//         setIsPlaying(true)
//         const loop = () => {
//           if (!active) return
//           drawFrameToCanvas()
//           animFrameRef.current = requestAnimationFrame(loop)
//         }
//         loop()
//       }

//       video.onerror = () => setError('Could not load video.')

//       return () => {
//         active = false
//         if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current)
//         video.pause()
//         video.src = ''
//       }
//     }
//   }, [workingUrl, isImage, isVideo, drawFrameToCanvas])

//   function togglePlayback() {
//     const video = videoRef.current
//     if (!video || isProcessing) return
//     if (video.paused) {
//       video.play()
//       setIsPlaying(true)
//     } else {
//       video.pause()
//       setIsPlaying(false)
//     }
//   }

//   function getNormalizedCoords(e: React.MouseEvent<HTMLCanvasElement>) {
//     const rect = e.currentTarget.getBoundingClientRect()
//     const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
//     const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
//     return { x, y }
//   }

//   function handleMouseDown(e: React.MouseEvent<HTMLCanvasElement>) {
//     if (activeTab !== 'blur' || blurMode !== 'region' || isProcessing) return
//     const coords = getNormalizedCoords(e)
//     dragStartRef.current = coords
//     setBox({ x: coords.x, y: coords.y, w: 0, h: 0 })
//     setIsDragging(true)
//   }

//   function handleMouseMove(e: React.MouseEvent<HTMLCanvasElement>) {
//     if (!isDragging || activeTab !== 'blur' || blurMode !== 'region' || !dragStartRef.current || isProcessing) {
//       return
//     }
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

//   // Renders the current active tab's edits into an in-memory Blob
//   async function renderCurrentPassToBlob(): Promise<Blob> {
//     const canvas = canvasRef.current
//     if (!canvas) throw new Error('Canvas not ready')

//     if (isImage) {
//       drawFrameToCanvas()
//       const blob = await new Promise<Blob | null>((resolve) =>
//         canvas.toBlob(resolve, 'image/png')
//       )
//       if (!blob) throw new Error('Failed to render image pass')
//       return blob
//     }

//     if (isVideo && workingUrl) {
//       setProgress(0)
//       if (videoRef.current) videoRef.current.pause()

//       const renderVideo = document.createElement('video')
//       renderVideo.crossOrigin = 'anonymous'
//       renderVideo.src = workingUrl
//       renderVideo.playsInline = true
//       renderVideo.muted = false
//       renderVideo.currentTime = 0

//       await new Promise<void>((resolve, reject) => {
//         renderVideo.onloadeddata = () => resolve()
//         renderVideo.onerror = () => reject(new Error('Failed to load video for pass'))
//       })

//       const prevVideo = videoRef.current
//       videoRef.current = renderVideo

//       const canvasStream = canvas.captureStream(30)

//       let audioCtx: AudioContext | null = null
//       try {
//         audioCtx = new AudioContext()
//         const sourceNode = audioCtx.createMediaElementSource(renderVideo)
//         const gainNode = audioCtx.createGain()
//         // Apply volume gain if on adjust tab, otherwise keep 1.0x
//         gainNode.gain.value = activeTab === 'adjust' ? volumeGain / 100 : 1
//         const destNode = audioCtx.createMediaStreamDestination()

//         sourceNode.connect(gainNode)
//         gainNode.connect(destNode)
//         destNode.stream.getAudioTracks().forEach((track) => {
//           canvasStream.addTrack(track)
//         })
//       } catch {
//         // Video has no audio track
//       }

//       const chunks: Blob[] = []
//       const recorder = new MediaRecorder(canvasStream, {
//         mimeType: 'video/webm; codecs=vp9',
//       })
//       recorder.ondataavailable = (e) => {
//         if (e.data.size > 0) chunks.push(e.data)
//       }

//       const recordingDone = new Promise<Blob>((resolve) => {
//         recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }))
//       })

//       recorder.start()
//       await renderVideo.play()

//       await new Promise<void>((resolve) => {
//         const step = () => {
//           if (renderVideo.ended || renderVideo.paused) {
//             resolve()
//             return
//           }
//           drawFrameToCanvas()
//           if (renderVideo.duration > 0) {
//             setProgress(
//               Math.min(99, Math.round((renderVideo.currentTime / renderVideo.duration) * 100))
//             )
//           }
//           requestAnimationFrame(step)
//         }
//         step()
//       })

//       recorder.stop()
//       const resultBlob = await recordingDone
//       setProgress(100)

//       if (audioCtx) await audioCtx.close()
//       videoRef.current = prevVideo

//       return resultBlob
//     }

//     throw new Error('Unsupported media type')
//   }

//   // Stage current tab edit in memory so user can chain another edit before DB upload
//   async function handleApplyStepToDraft() {
//     try {
//       setIsProcessing(true)
//       setStatusLabel(isVideo ? 'Baking step into draft...' : 'Applying step...')
//       setError(null)

//       const newBlob = await renderCurrentPassToBlob()
//       const newUrl = URL.createObjectURL(newBlob)
//       objectUrlsRef.current.push(newUrl)

//       const stepName =
//         activeTab === 'blur'
//           ? blurMode === 'full'
//             ? 'Full Blur'
//             : 'Region Blur'
//           : 'Adjusted'

//       setWorkingBlob(newBlob)
//       setWorkingUrl(newUrl)
//       setAppliedSteps((prev) => [...prev, stepName])

//       // Reset controls so the newly baked draft doesn't double-apply effects
//       if (activeTab === 'blur') {
//         setBlurAmount(0)
//         setBgDim(0)
//       } else {
//         setBrightness(100)
//         setContrast(100)
//         setVignette(0)
//         setVolumeGain(100)
//       }
//     } catch (err: any) {
//       setError(err.message || 'Failed to apply step')
//     } finally {
//       setIsProcessing(false)
//       setStatusLabel('')
//     }
//   }

//   function handleResetToOriginal() {
//     if (isProcessing) return
//     setWorkingUrl(asset.signedUrl)
//     setWorkingBlob(null)
//     setAppliedSteps([])
//     setBlurAmount(16)
//     setBgDim(15)
//     setBrightness(100)
//     setContrast(100)
//     setVignette(0)
//     setVolumeGain(100)
//     setError(null)
//   }

//   // Final approval: upload single combined file to Supabase
//   async function handleFinalSaveToProject() {
//     try {
//       setIsProcessing(true)
//       setStatusLabel(isVideo ? 'Rendering & uploading final asset...' : 'Uploading final asset...')
//       setError(null)

//       // Check if user has un-baked sliders active on the current tab
//       const hasPendingBlur = activeTab === 'blur' && (blurAmount > 0 || (blurMode === 'full' && bgDim > 0))
//       const hasPendingAdjust =
//         activeTab === 'adjust' &&
//         (brightness !== 100 || contrast !== 100 || vignette > 0 || volumeGain !== 100)

//       let finalBlob = workingBlob
//       if (!finalBlob || hasPendingBlur || hasPendingAdjust) {
//         finalBlob = await renderCurrentPassToBlob()
//       }

//       const cleanName = asset.name.replace(/\.[^/.]+$/, '')
//       const ext = isImage ? 'png' : 'webm'
//       const mimeType = isImage ? 'image/png' : 'video/webm'
//       const file = new File([finalBlob], `${cleanName}-edited-${Date.now()}.${ext}`, {
//         type: mimeType,
//       })

//       await onSaveFinal(file)
//       onClose()
//     } catch (err: any) {
//       setError(err.message || 'Failed to save asset to project')
//       setIsProcessing(false)
//       setStatusLabel('')
//     }
//   }

//   return (
//     <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
//       <div className="bg-white rounded-xl max-w-2xl w-full p-6 shadow-xl space-y-4">
//         {/* Header + Pipeline Breadcrumb */}
//         <div className="flex items-start justify-between border-b border-gray-100 pb-3">
//           <div>
//             <div className="flex items-center gap-2">
//               <h3 className="text-base font-semibold text-gray-900">Asset Studio</h3>
//               <span className="text-[11px] px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
//                 {appliedSteps.length === 0
//                   ? 'Original Draft'
//                   : `Draft: Original → ${appliedSteps.join(' → ')}`}
//               </span>
//             </div>
//             <p className="text-xs text-gray-500 truncate max-w-md mt-0.5">{asset.name}</p>
//           </div>

//           <div className="flex items-center gap-2">
//             {appliedSteps.length > 0 && (
//               <button
//                 type="button"
//                 disabled={isProcessing}
//                 onClick={handleResetToOriginal}
//                 className="text-xs text-gray-500 hover:text-red-600 px-2 py-1"
//               >
//                 Reset Original
//               </button>
//             )}
//             <button
//               type="button"
//               disabled={isProcessing}
//               onClick={onClose}
//               className="text-sm text-gray-400 hover:text-gray-700 px-2 py-1 disabled:opacity-40"
//             >
//               ✕
//             </button>
//           </div>
//         </div>

//         {/* Studio Tool Tabs */}
//         <div className="grid grid-cols-2 gap-2 bg-gray-100 p-1 rounded-lg">
//           <button
//             type="button"
//             disabled={isProcessing}
//             onClick={() => {
//               setActiveTab('blur')
//               if (blurAmount === 0) setBlurAmount(16)
//             }}
//             className={`py-2 text-xs font-medium rounded-md transition ${
//               activeTab === 'blur'
//                 ? 'bg-white text-gray-900 shadow-sm'
//                 : 'text-gray-600 hover:text-gray-900'
//             }`}
//           >
//             1. Blur (Region / Background)
//           </button>
//           <button
//             type="button"
//             disabled={isProcessing}
//             onClick={() => setActiveTab('adjust')}
//             className={`py-2 text-xs font-medium rounded-md transition ${
//               activeTab === 'adjust'
//                 ? 'bg-white text-gray-900 shadow-sm'
//                 : 'text-gray-600 hover:text-gray-900'
//             }`}
//           >
//             2. Adjust & Audio Polish
//           </button>
//         </div>

//         {/* Live Canvas Preview */}
//         <div className="relative bg-gray-950 rounded-lg overflow-hidden flex items-center justify-center max-h-72">
//           <canvas
//             ref={canvasRef}
//             onMouseDown={handleMouseDown}
//             onMouseMove={handleMouseMove}
//             onMouseUp={handleMouseUp}
//             onMouseLeave={handleMouseUp}
//             className={`max-h-72 w-auto object-contain ${
//               activeTab === 'blur' && blurMode === 'region' && !isProcessing
//                 ? 'cursor-crosshair'
//                 : 'cursor-default'
//             }`}
//           />

//           {activeTab === 'blur' && blurMode === 'region' && !isProcessing && (
//             <span className="absolute bottom-2 left-2 text-[11px] bg-black/70 text-white px-2 py-0.5 rounded pointer-events-none">
//               Drag anywhere to position blur box
//             </span>
//           )}

//           {isVideo && !isProcessing && (
//             <button
//               type="button"
//               onClick={togglePlayback}
//               className="absolute bottom-2 right-2 text-[11px] bg-black/75 hover:bg-black text-white px-2.5 py-1 rounded"
//             >
//               {isPlaying ? 'Pause' : 'Play'}
//             </button>
//           )}

//           {isProcessing && (
//             <div className="absolute inset-0 bg-black/75 flex flex-col items-center justify-center text-white">
//               <p className="text-sm font-medium">{statusLabel}</p>
//               {isVideo && <p className="text-xs text-gray-300 mt-1">{progress}%</p>}
//             </div>
//           )}
//         </div>

//         {/* Active Tab Controls */}
//         {activeTab === 'blur' ? (
//           <div className="space-y-3">
//             <div className="flex gap-2">
//               <button
//                 type="button"
//                 disabled={isProcessing}
//                 onClick={() => setBlurMode('region')}
//                 className={`px-3 py-1.5 text-xs rounded-md border transition ${
//                   blurMode === 'region'
//                     ? 'border-black bg-gray-900 text-white'
//                     : 'border-gray-200 text-gray-600 hover:bg-gray-50'
//                 }`}
//               >
//                 Region Blur (Hide Info)
//               </button>
//               <button
//                 type="button"
//                 disabled={isProcessing}
//                 onClick={() => setBlurMode('full')}
//                 className={`px-3 py-1.5 text-xs rounded-md border transition ${
//                   blurMode === 'full'
//                     ? 'border-black bg-gray-900 text-white'
//                     : 'border-gray-200 text-gray-600 hover:bg-gray-50'
//                 }`}
//               >
//                 Full-Frame Blur (Background)
//               </button>
//             </div>

//             <div>
//               <div className="flex justify-between text-xs text-gray-600 mb-1">
//                 <span>Blur Intensity</span>
//                 <span>{blurAmount}px</span>
//               </div>
//               <input
//                 type="range"
//                 min={0}
//                 max={45}
//                 disabled={isProcessing}
//                 value={blurAmount}
//                 onChange={(e) => setBlurAmount(Number(e.target.value))}
//                 className="w-full accent-black"
//               />
//             </div>

//             {blurMode === 'full' && (
//               <div>
//                 <div className="flex justify-between text-xs text-gray-600 mb-1">
//                   <span>Background Dim</span>
//                   <span>{bgDim}%</span>
//                 </div>
//                 <input
//                   type="range"
//                   min={0}
//                   max={60}
//                   disabled={isProcessing}
//                   value={bgDim}
//                   onChange={(e) => setBgDim(Number(e.target.value))}
//                   className="w-full accent-black"
//                 />
//               </div>
//             )}
//           </div>
//         ) : (
//           <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
//             <div>
//               <div className="flex justify-between text-xs text-gray-600 mb-1">
//                 <span>Brightness</span>
//                 <span>{brightness}%</span>
//               </div>
//               <input
//                 type="range"
//                 min={50}
//                 max={150}
//                 disabled={isProcessing}
//                 value={brightness}
//                 onChange={(e) => setBrightness(Number(e.target.value))}
//                 className="w-full accent-black"
//               />
//             </div>

//             <div>
//               <div className="flex justify-between text-xs text-gray-600 mb-1">
//                 <span>Contrast</span>
//                 <span>{contrast}%</span>
//               </div>
//               <input
//                 type="range"
//                 min={50}
//                 max={150}
//                 disabled={isProcessing}
//                 value={contrast}
//                 onChange={(e) => setContrast(Number(e.target.value))}
//                 className="w-full accent-black"
//               />
//             </div>

//             <div>
//               <div className="flex justify-between text-xs text-gray-600 mb-1">
//                 <span>Soft Edge / Vignette</span>
//                 <span>{vignette}%</span>
//               </div>
//               <input
//                 type="range"
//                 min={0}
//                 max={80}
//                 disabled={isProcessing}
//                 value={vignette}
//                 onChange={(e) => setVignette(Number(e.target.value))}
//                 className="w-full accent-black"
//               />
//             </div>

//             {isVideo && (
//               <div>
//                 <div className="flex justify-between text-xs text-gray-600 mb-1">
//                   <span>Audio Gain / Boost</span>
//                   <span>{volumeGain}%</span>
//                 </div>
//                 <input
//                   type="range"
//                   min={0}
//                   max={200}
//                   disabled={isProcessing}
//                   value={volumeGain}
//                   onChange={(e) => setVolumeGain(Number(e.target.value))}
//                   className="w-full accent-black"
//                 />
//               </div>
//             )}
//           </div>
//         )}

//         {error && <p className="text-xs text-red-600">{error}</p>}

//         {/* Two-Stage Footer: Stage Locally vs Final DB Upload */}
//         <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-gray-100">
//           <button
//             type="button"
//             onClick={handleApplyStepToDraft}
//             disabled={isProcessing}
//             className="px-3.5 py-2 text-xs font-medium border border-gray-300 bg-gray-50 hover:bg-gray-100 text-gray-800 rounded-md transition disabled:opacity-50"
//           >
//             + Apply Step to Draft (Local)
//           </button>

//           <div className="flex gap-2">
//             <button
//               type="button"
//               onClick={onClose}
//               disabled={isProcessing}
//               className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50"
//             >
//               Cancel
//             </button>
//             <button
//               type="button"
//               onClick={handleFinalSaveToProject}
//               disabled={isProcessing}
//               className="px-4 py-2 text-sm bg-black text-white rounded-md hover:bg-gray-800 disabled:opacity-50"
//             >
//               {isProcessing ? 'Saving...' : 'Save Final to Project'}
//             </button>
//           </div>
//         </div>
//       </div>
//     </div>
//   )
// }


'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import {
  evaluateCameraAtTime,
  resolveOutputDimensions,
  computeCameraDrawRect,
  type CameraKeyframe,
  type OutputAspectPreset,
} from '@/lib/CameraMotion'
import type { StudioAtomicStep } from '@/app/api/agent/route'

export type StudioTab = 'crop' | 'zoom' | 'blur' | 'adjust'
export type BlurMode = 'region' | 'full'
export type CropAspectPreset = 'free' | '9:16' | '1:1' | '16:9'
export type SafeZonePreset = 'none' | 'vertical-social' | 'action-safe'

export interface StudioAsset {
  id: string
  name: string
  file_type: string
  signedUrl: string | null
}

interface NormalizedRect {
  x: number
  y: number
  w: number
  h: number
}

interface AssetStudioModalProps {
  asset: StudioAsset
  initialTab?: StudioTab
  initialBlurMode?: BlurMode
  onClose: () => void
  onSaveFinal: (file: File) => Promise<void>
  initialPreset?: Partial<EditSnapshot>
  queuedAgentSteps?: StudioAtomicStep[]
  onSaveFinalAndGetAsset?: (file: File, addToSequenceAfter?: boolean) => Promise<void>
}

interface EditSnapshot {
  cropRect: NormalizedRect
  cropAspect: CropAspectPreset
  zoomScale: number
  panX: number
  panY: number
  zoomOutBackdrop: 'blur' | 'black'
  outputAspect: OutputAspectPreset
  keyframes: CameraKeyframe[]
  blurMode: BlurMode
  blurIntensity: number
  blurRect: NormalizedRect
  brightness: number
  contrast: number
  vignette: number
  volumeGain: number
}

export default function AssetStudioModal({
  asset,
  initialTab = 'crop',
  initialBlurMode = 'region',
  onClose,
  onSaveFinal,
  initialPreset,
  onSaveFinalAndGetAsset,
  queuedAgentSteps
}: AssetStudioModalProps) {
  const [activeTab, setActiveTab] = useState<StudioTab>(initialTab)

  // --- 1. FREE-FORM CROP STATE (Normalized 0..1) ---
  const [cropRect, setCropRect] = useState<NormalizedRect>({
    x: 0,
    y: 0,
    w: 1,
    h: 1,
  })
  const [cropAspect, setCropAspect] = useState<CropAspectPreset>('free')
  const [isDraggingCrop, setIsDraggingCrop] = useState(false)
  const [cropDragStart, setCropDragStart] = useState<{ x: number; y: number } | null>(null)

  // --- 2. ZOOM & PAN STATE ---
  const [zoomScale, setZoomScale] = useState<number>(1) // 0.5x (zoom out) to 3.0x (zoom in)
  const [panX, setPanX] = useState<number>(0) // -100% to +100%
  const [panY, setPanY] = useState<number>(0) // -100% to +100%
  const [zoomOutBackdrop, setZoomOutBackdrop] = useState<'blur' | 'black'>('blur')
  const [outputAspect, setOutputAspect] = useState<OutputAspectPreset>('original')
  const [keyframes, setKeyframes] = useState<CameraKeyframe[]>([])
  const [currentTimeSec, setCurrentTimeSec] = useState<number>(0)
  const [durationSec, setDurationSec] = useState<number>(0)

  // --- 3. BLUR STATE ---
  const [blurMode, setBlurMode] = useState<BlurMode>(initialBlurMode)
  const [blurIntensity, setBlurIntensity] = useState<number>(18)
  const [blurRect, setBlurRect] = useState<NormalizedRect>({
    x: 0.2,
    y: 0.25,
    w: 0.6,
    h: 0.2,
  })
  const [isDraggingBlur, setIsDraggingBlur] = useState(false)
  const [blurDragStart, setBlurDragStart] = useState<{ x: number; y: number } | null>(null)

  // --- 4. ADJUSTMENTS & AUDIO STATE ---
  const [brightness, setBrightness] = useState<number>(100)
  const [contrast, setContrast] = useState<number>(100)
  const [vignette, setVignette] = useState<number>(0)
  const [volumeGain, setVolumeGain] = useState<number>(1)

  // --- EXPORT / PREVIEW STATE ---
  const [isProcessing, setIsProcessing] = useState(false)
  const [exportStatus, setExportStatus] = useState<string>('')
  const [error, setError] = useState<string | null>(null)
  const [mediaSize, setMediaSize] = useState<{ w: number; h: number }>({ w: 1080, h: 1920 })

  // --- SAFE-ZONE GUIDE STATE ---
  const [safeZone, setSafeZone] = useState<SafeZonePreset>('none')

  // --- EDIT SNAPSHOT STATES ---
  const [past, setPast] = useState<EditSnapshot[]>([])
  const [future, setFuture] = useState<EditSnapshot[]>([])

  // --- Automated Edit Agent ---
  const [agentStepBanner, setAgentStepBanner] = useState<string | null>(null)
  const [mediaReady, setMediaReady] = useState(false)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const imageRef = useRef<HTMLImageElement | null>(null)

  const isVideo = asset.file_type.startsWith('video/')
  const isImage = asset.file_type.startsWith('image/')

  function getCurrentSnapshot(): EditSnapshot {
    return {
      cropRect,
      cropAspect,
      zoomScale,
      panX,
      panY,
      zoomOutBackdrop,
      outputAspect,
      keyframes,
      blurMode,
      blurIntensity,
      blurRect,
      brightness,
      contrast,
      vignette,
      volumeGain,
    }
  }

  function applySnapshot(snap: EditSnapshot) {
    setCropRect(snap.cropRect)
    setCropAspect(snap.cropAspect)
    setZoomScale(snap.zoomScale)
    setPanX(snap.panX)
    setPanY(snap.panY)
    setZoomOutBackdrop(snap.zoomOutBackdrop)
    setOutputAspect(snap.outputAspect)
    setKeyframes(snap.keyframes)
    setBlurMode(snap.blurMode)
    setBlurIntensity(snap.blurIntensity)
    setBlurRect(snap.blurRect)
    setBrightness(snap.brightness)
    setContrast(snap.contrast)
    setVignette(snap.vignette)
    setVolumeGain(snap.volumeGain)
  }

  // Call this right BEFORE mutating a setting so the pre-change state is saved
  const recordHistory = useCallback(() => {
    setPast((prev) => [...prev.slice(-29), getCurrentSnapshot()])
    setFuture([])
  }, [
    cropRect,
    cropAspect,
    zoomScale,
    panX,
    panY,
    zoomOutBackdrop,
    outputAspect,
    keyframes,
    blurMode,
    blurIntensity,
    blurRect,
    brightness,
    contrast,
    vignette,
    volumeGain,
  ])

  const handleUndo = useCallback(() => {
    if (past.length === 0) return
    const previous = past[past.length - 1]
    setPast((prev) => prev.slice(0, -1))
    setFuture((prev) => [getCurrentSnapshot(), ...prev])
    applySnapshot(previous)
  }, [past, getCurrentSnapshot])

  const handleRedo = useCallback(() => {
    if (future.length === 0) return
    const next = future[0]
    setFuture((prev) => prev.slice(1))
    setPast((prev) => [...prev, getCurrentSnapshot()])
    applySnapshot(next)
  }, [future, getCurrentSnapshot])

  // Apply aspect ratio constraint helper when preset is chosen
  function applyCropAspectPreset(preset: CropAspectPreset) {
    recordHistory()
    setCropAspect(preset)
    if (preset === 'free') return

    const targetRatio =
      preset === '9:16' ? 9 / 16 : preset === '1:1' ? 1 : 16 / 9
    const srcRatio = mediaSize.w / mediaSize.h

    let newW = 1
    let newH = 1
    if (srcRatio > targetRatio) {
      newW = targetRatio / srcRatio
    } else {
      newH = srcRatio / targetRatio
    }

    setCropRect({
      x: (1 - newW) / 2,
      y: (1 - newH) / 2,
      w: newW,
      h: newH,
    })
  }

  function upsertKeyframeAtCurrentTime(overrides?: {
    zoom?: number
    panX?: number
    panY?: number
  }) {
    const vidTime = videoRef.current ? videoRef.current.currentTime : currentTimeSec
    const roundedTime = Math.round(vidTime * 10) / 10

    const activeCam = evaluateCameraAtTime(keyframes, roundedTime, {
      zoom: zoomScale,
      panX,
      panY,
    })

    const nextZoom = overrides?.zoom ?? activeCam.zoom
    const nextPanX = overrides?.panX ?? activeCam.panX
    const nextPanY = overrides?.panY ?? activeCam.panY

    recordHistory()

    setKeyframes((prev) => {
      // If a keyframe already exists within 0.25s of current playhead, update it in place
      const existingIdx = prev.findIndex(
        (k) => Math.abs(k.timeSec - roundedTime) <= 0.25
      )
      if (existingIdx >= 0) {
        const updated = [...prev]
        updated[existingIdx] = {
          ...updated[existingIdx],
          zoom: nextZoom,
          panX: nextPanX,
          panY: nextPanY,
        }
        return updated
      }
      return [
        ...prev,
        {
          id: `kf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timeSec: roundedTime,
          zoom: nextZoom,
          panX: nextPanX,
          panY: nextPanY,
        },
      ].sort((a, b) => a.timeSec - b.timeSec)
    })

    setZoomScale(nextZoom)
    setPanX(nextPanX)
    setPanY(nextPanY)
  }

  function deleteKeyframe(id: string) {
    recordHistory()
    setKeyframes((prev) => prev.filter((k) => k.id !== id))
  }

  function seekToTimestamp(sec: number) {
    if (!videoRef.current) return
    videoRef.current.currentTime = sec
    setCurrentTimeSec(sec)
    const cam = evaluateCameraAtTime(keyframes, sec, {
      zoom: zoomScale,
      panX,
      panY,
    })
    setZoomScale(cam.zoom)
    setPanX(cam.panX)
    setPanY(cam.panY)
  }

  // Core unified frame renderer
  const renderFrameToCanvas = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      source: HTMLImageElement | HTMLVideoElement,
      srcW: number,
      srcH: number
    ) => {
      if (!srcW || !srcH) return

      // When on the 'crop' tab, show full uncropped frame so user can drag crop box freely.
      // On all other tabs & during final export, output the cropped region dimensions.
      const isEditingCrop = activeTab === 'crop'
      const sx = isEditingCrop ? 0 : Math.round(cropRect.x * srcW)
      const sy = isEditingCrop ? 0 : Math.round(cropRect.y * srcH)
      const sw = isEditingCrop ? srcW : Math.max(16, Math.round(cropRect.w * srcW))
      const sh = isEditingCrop ? srcH : Math.max(16, Math.round(cropRect.h * srcH))

      //const outW = sw
      //const outH = sh

      const { outW, outH } = isEditingCrop
      ? { outW: sw, outH: sh }
      : resolveOutputDimensions(sw, sh, outputAspect)

      if (ctx.canvas.width !== outW || ctx.canvas.height !== outH) {
        ctx.canvas.width = outW
        ctx.canvas.height = outH
      }

      // Evaluate dynamic keyframe camera if video has keyframes
      const liveTime =
        isVideo && videoRef.current ? videoRef.current.currentTime : 0
      const activeCamera =
        isVideo && keyframes.length > 0
          ? evaluateCameraAtTime(keyframes, liveTime, {
              zoom: zoomScale,
              panX,
              panY,
            })
          : { zoom: zoomScale, panX, panY }

      const effectiveZoom = isEditingCrop ? 1 : activeCamera.zoom
      const effectivePanX = isEditingCrop ? 0 : activeCamera.panX
      const effectivePanY = isEditingCrop ? 0 : activeCamera.panY

      ctx.save()
      ctx.clearRect(0, 0, outW, outH)

      /*ctx.save()
      ctx.clearRect(0, 0, outW, outH)*/

      // // Safe-Zone Guides Overlay (preview only, stripped during export)
      // if (safeZone !== 'none' && !isProcessing) {
      //   ctx.save()
      //   if (safeZone === 'vertical-social') {
      //     ctx.fillStyle = 'rgba(239, 68, 68, 0.22)' // subtle red danger zone
      //     ctx.strokeStyle = 'rgba(239, 68, 68, 0.7)'
      //     ctx.lineWidth = Math.max(1.5, Math.round(outW / 500))
      //     ctx.setLineDash([6, 4])

      //     // Top header / status bar (~12% height)
      //     const topH = outH * 0.12
      //     ctx.fillRect(0, 0, outW, topH)
      //     ctx.strokeRect(0, 0, outW, topH)

      //     // Right-hand engagement buttons (~16% width, middle-bottom)
      //     const rightW = outW * 0.16
      //     const rightTop = outH * 0.45
      //     const rightH = outH * 0.35
      //     ctx.fillRect(outW - rightW, rightTop, rightW, rightH)
      //     ctx.strokeRect(outW - rightW, rightTop, rightW, rightH)

      //     // Bottom caption & audio bar (~20% height)
      //     const botH = outH * 0.2
      //     ctx.fillRect(0, outH - botH, outW, botH)
      //     ctx.strokeRect(0, outH - botH, outW, botH)

      //     // Label badge
      //     const fontSize = Math.max(11, Math.round(outW / 42))
      //     ctx.font = `600 ${fontSize}px sans-serif`
      //     ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'
      //     ctx.fillText('Reels / Shorts / TikTok UI Danger Zones', outW * 0.04, topH - 8)
      //   } else if (safeZone === 'action-safe') {
      //     const marginX = outW * 0.08
      //     const marginY = outH * 0.08
      //     ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)'
      //     ctx.lineWidth = Math.max(2, Math.round(outW / 450))
      //     ctx.setLineDash([8, 6])
      //     ctx.strokeRect(marginX, marginY, outW - marginX * 2, outH - marginY * 2)
      //   }
      //   ctx.restore()
      // }

      /*// Backdrop when zoomed out (< 1.0x)
      if (!isEditingCrop && zoomScale < 1) {
        if (zoomOutBackdrop === 'blur') {
          ctx.save()
          ctx.filter = 'blur(24px) brightness(75%)'
          ctx.drawImage(source, sx, sy, sw, sh, -24, -24, outW + 48, outH + 48)
          ctx.restore()
        } else {
          ctx.fillStyle = '#000000'
          ctx.fillRect(0, 0, outW, outH)
        }
      }

      // Compute Zoom + Pan destination box
      //const effectiveZoom = isEditingCrop ? 1 : zoomScale
      const destW = outW * effectiveZoom
      const destH = outH * effectiveZoom
      const maxOffsetX = Math.abs(destW - outW) / 2
      const maxOffsetY = Math.abs(destH - outH) / 2
      const offsetX =
        (outW - destW) / 2 + (isEditingCrop ? 0 : (panX / 100) * maxOffsetX)
      const offsetY =
        (outH - destH) / 2 + (isEditingCrop ? 0 : (panY / 100) * maxOffsetY)*/

      // Ambient blurred backdrop (great when zoomed out < 1.0x or framing 16:9 into 9:16)
      if (!isEditingCrop && (effectiveZoom < 1 || outputAspect !== 'original')) {
        if (zoomOutBackdrop === 'blur') {
          ctx.save()
          ctx.filter = 'blur(26px) brightness(72%)'
          ctx.drawImage(source, sx, sy, sw, sh, -28, -28, outW + 56, outH + 56)
          ctx.restore()
        } else {
          ctx.fillStyle = '#000000'
          ctx.fillRect(0, 0, outW, outH)
        }
      }

      const { destW, destH, offsetX, offsetY } = computeCameraDrawRect({
        srcW: sw,
        srcH: sh,
        outW,
        outH,
        zoom: effectiveZoom,
        panX: effectivePanX,
        panY: effectivePanY,
      })

      // Apply brightness & contrast filters
      ctx.filter = `brightness(${brightness}%) contrast(${contrast}%)`

      if (!isEditingCrop && blurMode === 'full' && blurIntensity > 0) {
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
        ctx.drawImage(source, sx, sy, sw, sh, offsetX, offsetY, destW, destH)
      }
      ctx.filter = 'none'

      // Region Blur Overlay (when not editing crop)
      if (!isEditingCrop && blurMode === 'region' && blurIntensity > 0) {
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

      // Vignette / Edge Softening
      if (!isEditingCrop && vignette > 0) {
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

      // Interactive Crop Overlay Mask (only while on Crop tab & not exporting)
      if (isEditingCrop && !isProcessing) {
        const cx = cropRect.x * outW
        const cy = cropRect.y * outH
        const cw = cropRect.w * outW
        const ch = cropRect.h * outH

        // Dim area outside crop selection
        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)'
        ctx.fillRect(0, 0, outW, cy) // top
        ctx.fillRect(0, cy + ch, outW, outH - (cy + ch)) // bottom
        ctx.fillRect(0, cy, cx, ch) // left
        ctx.fillRect(cx + cw, cy, outW - (cx + cw), ch) // right

        // Crisp border + rule-of-thirds grid
        ctx.strokeStyle = '#ffffff'
        ctx.lineWidth = Math.max(2, Math.round(outW / 350))
        ctx.strokeRect(cx, cy, cw, ch)

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(cx + cw / 3, cy)
        ctx.lineTo(cx + cw / 3, cy + ch)
        ctx.moveTo(cx + (2 * cw) / 3, cy)
        ctx.lineTo(cx + (2 * cw) / 3, cy + ch)
        ctx.moveTo(cx, cy + ch / 3)
        ctx.lineTo(cx + cw, cy + ch / 3)
        ctx.moveTo(cx, cy + (2 * ch) / 3)
        ctx.lineTo(cx + cw, cy + (2 * ch) / 3)
        ctx.stroke()
      }

      // Interactive Region Blur Guide Box (only while on Blur -> Region tab & not exporting)
      if (activeTab === 'blur' && blurMode === 'region' && !isProcessing) {
        const bx = blurRect.x * outW
        const by = blurRect.y * outH
        const bw = blurRect.w * outW
        const bh = blurRect.h * outH
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)'
        ctx.lineWidth = Math.max(2, Math.round(outW / 350))
        ctx.setLineDash([8, 6])
        ctx.strokeRect(bx, by, bw, bh)
      }

      ctx.restore()
    },
    [
      activeTab,
      cropRect,
      zoomScale,
      panX,
      panY,
      zoomOutBackdrop,
      blurMode,
      blurIntensity,
      blurRect,
      brightness,
      contrast,
      vignette,
      isProcessing,
    ]
  )

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) {
          handleRedo()
        } else {
          handleUndo()
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        handleRedo()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleUndo, handleRedo])

  useEffect(() => {
    if (!initialPreset) return
    setPast([getCurrentSnapshot()]) // Keeps clean original state as 1-click Undo!
    if (initialPreset.cropRect) setCropRect(initialPreset.cropRect)
    if (initialPreset.cropAspect) setCropAspect(initialPreset.cropAspect)
    if (initialPreset.zoomScale !== undefined) setZoomScale(initialPreset.zoomScale)
    if (initialPreset.panX !== undefined) setPanX(initialPreset.panX)
    if (initialPreset.panY !== undefined) setPanY(initialPreset.panY)
    if (initialPreset.zoomOutBackdrop) setZoomOutBackdrop(initialPreset.zoomOutBackdrop)
    if (initialPreset.blurMode) setBlurMode(initialPreset.blurMode)
    if (initialPreset.blurIntensity !== undefined) setBlurIntensity(initialPreset.blurIntensity)
    if (initialPreset.blurRect) setBlurRect(initialPreset.blurRect)
    if (initialPreset.brightness !== undefined) setBrightness(initialPreset.brightness)
    if (initialPreset.contrast !== undefined) setContrast(initialPreset.contrast)
    if (initialPreset.vignette !== undefined) setVignette(initialPreset.vignette)
    if (initialPreset.volumeGain !== undefined) setVolumeGain(initialPreset.volumeGain)
  }, [])

  // Live preview loop
  useEffect(() => {
    let animId: number | null = null

    if (isImage && imageRef.current && canvasRef.current) {
      const img = imageRef.current
      const ctx = canvasRef.current.getContext('2d')
      if (ctx && img.complete && img.naturalWidth > 0) {
        renderFrameToCanvas(ctx, img, img.naturalWidth, img.naturalHeight)
      }
    }

    if (isVideo && videoRef.current && canvasRef.current) {
      const video = videoRef.current
      const ctx = canvasRef.current.getContext('2d')
      const loop = () => {
        if (ctx && video.readyState >= 2) {
          renderFrameToCanvas(ctx, video, video.videoWidth, video.videoHeight)
        }
        animId = requestAnimationFrame(loop)
        setCurrentTimeSec(video.currentTime)
      }
      animId = requestAnimationFrame(loop)
    }

    return () => {
      if (animId) cancelAnimationFrame(animId)
    }
  }, [isImage, isVideo, renderFrameToCanvas, safeZone, outputAspect, keyframes])

  useEffect(() => {
    if (!queuedAgentSteps || queuedAgentSteps.length === 0 || !mediaReady) return

    let cancelled = false
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

    async function runAgentSequence() {
      // Allow initial baseline snapshot before first mutation
      await sleep(500)

      for (let i = 0; i < queuedAgentSteps!.length; i++) {
        if (cancelled) return
        const step = queuedAgentSteps![i]
        const label = `[Step ${i + 1}/${queuedAgentSteps!.length}]`

        if (step.fn === 'applyCrop') {
          setAgentStepBanner(`${label} Cropping to ${step.args.aspect}...`)
          setActiveTab('crop')
          setPast((prev) => [...prev, getCurrentSnapshot()])
          setFuture([])
          if (step.args.rect) {
            setCropAspect(step.args.aspect)
            setCropRect(step.args.rect)
          } else {
            applyCropAspectPreset(step.args.aspect)
          }
          await sleep(1200)
        } else if (step.fn === 'applyZoom') {
          setAgentStepBanner(`${label} Setting zoom to ${step.args.scale}×...`)
          setActiveTab('zoom')
          setPast((prev) => [...prev, getCurrentSnapshot()])
          setFuture([])
          setZoomScale(step.args.scale)
          if (step.args.panX !== undefined) setPanX(step.args.panX)
          if (step.args.panY !== undefined) setPanY(step.args.panY)
          if (step.args.backdrop) setZoomOutBackdrop(step.args.backdrop)
          await sleep(1200)
        } else if (step.fn === 'applyBlur') {
          setAgentStepBanner(
            `${label} Applying ${step.args.mode} blur (${step.args.intensity}px)...`
          )
          setActiveTab('blur')
          setPast((prev) => [...prev, getCurrentSnapshot()])
          setFuture([])
          setBlurMode(step.args.mode)
          setBlurIntensity(step.args.intensity)
          if (step.args.rect) setBlurRect(step.args.rect)
          await sleep(1200)
        } else if (step.fn === 'applyAdjust') {
          setAgentStepBanner(`${label} Adjusting color & audio levels...`)
          setActiveTab('adjust')
          setPast((prev) => [...prev, getCurrentSnapshot()])
          setFuture([])
          if (step.args.brightness !== undefined) setBrightness(step.args.brightness)
          if (step.args.contrast !== undefined) setContrast(step.args.contrast)
          if (step.args.vignette !== undefined) setVignette(step.args.vignette)
          if (step.args.volumeGain !== undefined) setVolumeGain(step.args.volumeGain)
          await sleep(1200)
        } else if (step.fn === 'saveAsNewAsset') {
          setAgentStepBanner(`${label} Rendering & saving new asset...`)
          await sleep(700)
          await handleSaveAsset(Boolean(step.args?.addToSequenceAfter))
          return
        }
      }

      if (!cancelled) {
        setAgentStepBanner('Agent steps applied — review or tweak anytime (Undo ready).')
        setTimeout(() => setAgentStepBanner(null), 3500)
      }
    }

    runAgentSequence()
    return () => {
      cancelled = true
    }
  }, [queuedAgentSteps, mediaReady])

  // Pointer drag handlers for Free-Form Crop & Blur Region
  function getNormalizedCoords(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width))
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height))
    return { x, y }
  }

  function handleCanvasPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const pos = getNormalizedCoords(e)
    if (activeTab === 'crop') {
      recordHistory()
      setIsDraggingCrop(true)
      setCropDragStart(pos)
      setCropRect({ x: pos.x, y: pos.y, w: 0.02, h: 0.02 })
    } else if (activeTab === 'blur' && blurMode === 'region') {
      setIsDraggingBlur(true)
      setBlurDragStart(pos)
      setBlurRect({ x: pos.x, y: pos.y, w: 0.02, h: 0.02 })
    } else if (activeTab === 'zoom' && isVideo) {
      // Map clicked point (0..1) to panX / panY (-100..+100)
      const targetPanX = Math.round((pos.x - 0.5) * 200)
      const targetPanY = Math.round((pos.y - 0.5) * 200)
      const nextZoom = zoomScale === 1 ? 1.35 : zoomScale
      upsertKeyframeAtCurrentTime({
        zoom: nextZoom,
        panX: targetPanX,
        panY: targetPanY,
      })
    }
  }

  function handleCanvasPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const pos = getNormalizedCoords(e)

    if (isDraggingCrop && cropDragStart) {
      let x = Math.min(cropDragStart.x, pos.x)
      let y = Math.min(cropDragStart.y, pos.y)
      let w = Math.max(0.05, Math.abs(pos.x - cropDragStart.x))
      let h = Math.max(0.05, Math.abs(pos.y - cropDragStart.y))

      if (cropAspect !== 'free') {
        const targetRatio =
          cropAspect === '9:16' ? 9 / 16 : cropAspect === '1:1' ? 1 : 16 / 9
        const srcRatio = mediaSize.w / mediaSize.h
        const normRatio = targetRatio / srcRatio
        h = w / normRatio
        if (y + h > 1) {
          h = 1 - y
          w = h * normRatio
        }
      }

      setCropRect({ x, y, w: Math.min(1 - x, w), h: Math.min(1 - y, h) })
    }

    if (isDraggingBlur && blurDragStart) {
      const x = Math.min(blurDragStart.x, pos.x)
      const y = Math.min(blurDragStart.y, pos.y)
      const w = Math.max(0.03, Math.abs(pos.x - blurDragStart.x))
      const h = Math.max(0.03, Math.abs(pos.y - blurDragStart.y))
      setBlurRect({ x, y, w, h })
    }
  }

  function handleCanvasPointerUp() {
    setIsDraggingCrop(false)
    setCropDragStart(null)
    setIsDraggingBlur(false)
    setBlurDragStart(null)
  }

  // Export final staged asset (runs full pipeline on cropped output)
  async function handleSaveAsset(addToSequenceAfter = false) {
    if (!canvasRef.current || isProcessing) return
    try {
      setIsProcessing(true)
      setError(null)

      // Temporarily switch off crop overlay guide if user clicks Save while on Crop tab
      const previousTab = activeTab
      if (previousTab === 'crop') {
        setActiveTab('zoom')
        await new Promise((r) => setTimeout(r, 40))
      }

      const baseName = asset.name.replace(/\.[^/.]+$/, '')

      if (isImage && imageRef.current) {
        setExportStatus('Rendering edited image...')
        const ctx = canvasRef.current.getContext('2d')!
        renderFrameToCanvas(
          ctx,
          imageRef.current,
          imageRef.current.naturalWidth,
          imageRef.current.naturalHeight
        )

        const blob = await new Promise<Blob | null>((resolve) =>
          canvasRef.current!.toBlob(resolve, 'image/png')
        )
        if (!blob) throw new Error('Failed to render image')

        const file = new File([blob], `${baseName}-edited-${Date.now()}.png`, {
          type: 'image/png',
        })
        if (onSaveFinalAndGetAsset) {
          await onSaveFinalAndGetAsset(file, addToSequenceAfter)
        } else {
          await onSaveFinal(file)
        }
        onClose()
        return
      }

      if (isVideo && videoRef.current) {
        setExportStatus('Recording edited video pass (playing once)...')
        const video = videoRef.current
        const canvas = canvasRef.current

        video.pause()
        video.currentTime = 0
        video.loop = false

        const canvasStream = canvas.captureStream(30)

        const audioCtx = new AudioContext()
        const sourceNode = audioCtx.createMediaElementSource(video)
        const gainNode = audioCtx.createGain()
        gainNode.gain.value = volumeGain
        const destNode = audioCtx.createMediaStreamDestination()

        sourceNode.connect(gainNode)
        gainNode.connect(destNode)
        gainNode.connect(audioCtx.destination)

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

        recorder.start(200)
        await video.play()

        await new Promise<void>((resolve) => {
          video.onended = () => resolve()
        })

        recorder.stop()
        const finalBlob = await recordingStopped
        await audioCtx.close()

        const file = new File([finalBlob], `${baseName}-edited-${Date.now()}.webm`, {
          type: 'video/webm',
        })
        if (onSaveFinalAndGetAsset) {
          await onSaveFinalAndGetAsset(file, addToSequenceAfter)
        } else {
          await onSaveFinal(file)
        }
        onClose()
      }
    } catch (err: any) {
      console.error(err)
      setError(err.message || 'Failed to save edited asset')
    } finally {
      setIsProcessing(false)
      setExportStatus('')
    }
  }

  return (
    <div className="fixed inset-0 bg-black/65 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl max-w-4xl w-full p-6 shadow-2xl border border-gray-200 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-gray-100">
          <div>
            <h2 className="text-base font-semibold text-gray-900">Asset Studio</h2>
            <p className="text-xs text-gray-500 truncate max-w-md">{asset.name}</p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={past.length === 0 || isProcessing}
              title="Undo (Ctrl+Z)"
              className="px-2.5 py-1 text-xs border border-gray-200 rounded-md text-gray-700 hover:bg-gray-50 disabled:opacity-35 transition"
            >
              ↶ Undo
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={future.length === 0 || isProcessing}
              title="Redo (Ctrl+Shift+Z)"
              className="px-2.5 py-1 text-xs border border-gray-200 rounded-md text-gray-700 hover:bg-gray-50 disabled:opacity-35 transition"
            >
              ↷ Redo
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={isProcessing}
              className="text-sm text-gray-400 hover:text-gray-800 px-2 py-1 ml-1"
            >
              ✕
            </button>
          </div>
          {/* <button
            type="button"
            onClick={onClose}
            disabled={isProcessing}
            className="text-sm text-gray-400 hover:text-gray-800 px-2 py-1"
          >
            ✕
          </button> */}
        </div>

        {agentStepBanner && (
          <div className="mt-3 px-3.5 py-2 bg-indigo-50 border border-indigo-200 rounded-lg flex items-center gap-2 text-xs text-indigo-950 font-medium">
            <span className="inline-block w-2 h-2 rounded-full bg-indigo-600 animate-ping" />
            <span>{agentStepBanner}</span>
          </div>
        )}

        {/* Hidden source media loaders */}
        {isImage && asset.signedUrl && (
          <img
            ref={imageRef}
            src={asset.signedUrl}
            alt={asset.name}
            crossOrigin="anonymous"
            className="hidden"
            onLoad={(e) => {
              setMediaReady(true)
              const img = e.currentTarget
              setMediaSize({ w: img.naturalWidth, h: img.naturalHeight })
              if (canvasRef.current) {
                const ctx = canvasRef.current.getContext('2d')!
                renderFrameToCanvas(ctx, img, img.naturalWidth, img.naturalHeight)
              }
            }}
          />
        )}
        {isVideo && asset.signedUrl && (
          <video
            ref={videoRef}
            src={asset.signedUrl}
            crossOrigin="anonymous"
            playsInline
            loop
            autoPlay
            muted={false}
            onLoadedMetadata={(e) => {
              setMediaReady(true)
              const v = e.currentTarget
              setMediaSize({ w: v.videoWidth, h: v.videoHeight })
            }}
            className="hidden"
          />
        )}

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 mt-5">
          {/* Left: Live Interactive Canvas + Safe-Zone Overlay */}
          <div className="md:col-span-7 flex flex-col items-center justify-center bg-gray-950 rounded-xl p-3 relative min-h-80">
            {/* Safe Zone Toggle Container */}
            <div className="flex items-center gap-1.5 mb-2 self-end">
              <span className="text-[11px] text-gray-400">Safe Zones:</span>
              {(
                [
                  { id: 'none', label: 'Off' },
                  { id: 'vertical-social', label: 'Reels / Shorts' },
                  { id: 'action-safe', label: 'Action Safe' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSafeZone(opt.id)}
                  className={`px-2 py-0.5 rounded text-[11px] transition ${
                    safeZone === opt.id
                      ? 'bg-white text-gray-900 font-medium'
                      : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {/* Canvas + Pointer-Events-None Overlay Wrapper */}
            <div className="relative inline-flex items-center justify-center">
              <canvas
                ref={canvasRef}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                className={`max-h-107.5 w-auto max-w-full rounded-lg shadow ${
                  activeTab === 'crop' || (activeTab === 'blur' && blurMode === 'region')
                    ? 'cursor-crosshair'
                    : 'cursor-default'
                }`}
              />
              {/* REELS / SHORTS / TIKTOK UI DANGER ZONES */}
              {safeZone === 'vertical-social' && (
                <div className="absolute inset-0 pointer-events-none rounded-lg overflow-hidden">
                  {/* Top Header / Status Bar (12%) */}
                  <div className="absolute top-0 inset-x-0 h-[12%] bg-red-500/25 border-b border-dashed border-red-400/80 flex items-end px-2.5 pb-1">
                    <span className="text-[10px] font-medium text-white/90 drop-shadow">
                      Top UI / Search Bar
                    </span>
                  </div>

                  {/* Right Engagement Stack (Like, Comment, Share) */}
                  <div className="absolute right-0 top-[44%] h-[36%] w-[16%] bg-red-500/25 border-l border-y border-dashed border-red-400/80 flex flex-col items-center justify-around py-2">
                    <span className="w-4 h-4 rounded-full border border-white/70 bg-white/10" />
                    <span className="w-4 h-4 rounded-full border border-white/70 bg-white/10" />
                    <span className="w-4 h-4 rounded-full border border-white/70 bg-white/10" />
                  </div>

                  {/* Bottom Caption & Audio Ticker (20%) */}
                  <div className="absolute bottom-0 inset-x-0 h-[20%] bg-red-500/25 border-t border-dashed border-red-400/80 flex flex-col justify-center px-3 gap-1">
                    <span className="text-[10px] font-medium text-white/90 drop-shadow">
                      @username • Caption & Audio Bar
                    </span>
                    <div className="w-2/3 h-1.5 rounded bg-white/30" />
                  </div>
                </div>
              )}

              {/* 8% ACTION-SAFE MARGIN */}
              {safeZone === 'action-safe' && (
                <div className="absolute inset-0 pointer-events-none p-[8%]">
                  <div className="w-full h-full border-2 border-dashed border-sky-400/85 rounded-md flex items-start justify-start p-1.5">
                    <span className="text-[10px] font-medium text-sky-200 bg-black/50 px-1.5 py-0.5 rounded">
                      Action-Safe Frame
                    </span>
                  </div>
                </div>
              )}
            </div>

            {activeTab === 'crop' && (
              <p className="text-[11px] text-gray-300 mt-2">
                Click and drag across the preview to select your crop region
              </p>
            )}
            {activeTab === 'blur' && blurMode === 'region' && (
              <p className="text-[11px] text-gray-300 mt-2">
                Click and drag on the preview to position the blur box
              </p>
            )}
            {isVideo && (
              <button
                type="button"
                onClick={() => {
                  if (!videoRef.current) return
                  videoRef.current.paused
                    ? videoRef.current.play()
                    : videoRef.current.pause()
                }}
                className="mt-2 text-xs text-gray-300 hover:text-white underline"
              >
                Play / Pause Preview
              </button>
            )}
          </div>

          {/* Right: 4-Tab Non-Destructive Controls */}
          <div className="md:col-span-5 flex flex-col justify-between space-y-5">
            <div>
              {/* 4-Tab Switcher */}
              <div className="grid grid-cols-4 bg-gray-100 p-1 rounded-lg mb-5 gap-1">
                {(['crop', 'zoom', 'blur', 'adjust'] as StudioTab[]).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    className={`py-1.5 text-xs font-medium capitalize rounded-md transition ${
                      activeTab === tab
                        ? 'bg-white text-gray-900 shadow-sm'
                        : 'text-gray-500 hover:text-gray-800'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              {/* TAB 1: FREE-FORM CROP */}
              {activeTab === 'crop' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">
                      Crop Aspect Preset
                    </label>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(['free', '9:16', '1:1', '16:9'] as CropAspectPreset[]).map(
                        (preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => applyCropAspectPreset(preset)}
                            className={`py-1.5 text-xs rounded-md border capitalize ${
                              cropAspect === preset
                                ? 'border-black bg-black text-white'
                                : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                            }`}
                          >
                            {preset}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 text-xs text-gray-600 space-y-1">
                    <div className="flex justify-between">
                      <span>Output Size:</span>
                      <span className="font-medium text-gray-900">
                        {Math.round(cropRect.w * mediaSize.w)} ×{' '}
                        {Math.round(cropRect.h * mediaSize.h)} px
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-400">
                      Switch to Zoom, Blur, or Adjust to preview the cropped result live.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      recordHistory()
                      setCropAspect('free')
                      setCropRect({ x: 0, y: 0, w: 1, h: 1 })
                    }}
                    className="text-xs text-gray-500 hover:text-black underline"
                  >
                    Reset Crop to Full Frame
                  </button>
                </div>
              )}

              {/* TAB 2: ZOOM/PAN (IN / OUT) - UPDATED */}
              {activeTab === 'zoom' && (
                <div className="space-y-4">
                  {/* 1. Output Canvas Aspect (Turn 16:9 Screen Recording -> 9:16 Reel/Short) */}
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">
                      Output Frame Ratio
                    </label>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          { id: 'original', label: 'Original' },
                          { id: '9:16', label: '9:16 Reel' },
                          { id: '1:1', label: '1:1' },
                          { id: '16:9', label: '16:9' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            recordHistory()
                            setOutputAspect(opt.id)
                          }}
                          className={`py-1.5 text-xs rounded-md border ${
                            outputAspect === opt.id
                              ? 'border-black bg-black text-white font-medium'
                              : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 2. Video Scrubber + Keyframe Bar (For Recordings / Videos) */}
                  {isVideo && (
                    <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-gray-700">
                          Dynamic Camera Keyframes ({keyframes.length})
                        </span>
                        <span className="text-[11px] font-mono text-gray-500">
                          {currentTimeSec.toFixed(1)}s / {durationSec.toFixed(1)}s
                        </span>
                      </div>

                      {/* Scrubber with Keyframe Diamonds */}
                      <div className="relative pt-1">
                        <input
                          type="range"
                          min={0}
                          max={durationSec || 1}
                          step={0.05}
                          value={currentTimeSec}
                          onChange={(e) => {
                            if (videoRef.current && !videoRef.current.paused) {
                              videoRef.current.pause()
                            }
                            seekToTimestamp(Number(e.target.value))
                          }}
                          className="w-full accent-indigo-600"
                        />

                        {/* Visual Keyframe Markers on Timeline */}
                        {durationSec > 0 && (
                          <div className="relative h-3 -mt-1">
                            {keyframes.map((kf) => {
                              const leftPct = Math.min(
                                100,
                                Math.max(0, (kf.timeSec / durationSec) * 100)
                              )
                              return (
                                <button
                                  key={kf.id}
                                  type="button"
                                  onClick={() => seekToTimestamp(kf.timeSec)}
                                  title={`${kf.timeSec.toFixed(1)}s — ${kf.zoom.toFixed(2)}×`}
                                  style={{ left: `${leftPct}%` }}
                                  className="absolute -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-indigo-600 border border-white shadow-xs hover:scale-125 transition"
                                />
                              )
                            })}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => upsertKeyframeAtCurrentTime()}
                          className="flex-1 py-1.5 text-xs font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition"
                        >
                          + Keyframe at {currentTimeSec.toFixed(1)}s
                        </button>
                        {keyframes.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              recordHistory()
                              setKeyframes([])
                            }}
                            className="px-2.5 py-1.5 text-xs border border-gray-200 bg-white rounded-lg text-gray-600 hover:text-red-600"
                          >
                            Clear
                          </button>
                        )}
                      </div>

                      {/* Keyframe Chips List */}
                      {keyframes.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {keyframes.map((kf) => (
                            <div
                              key={kf.id}
                              className="inline-flex items-center gap-1.5 bg-white border border-gray-200 rounded-md px-2 py-1 text-[11px]"
                            >
                              <button
                                type="button"
                                onClick={() => seekToTimestamp(kf.timeSec)}
                                className="font-medium text-indigo-700 hover:underline"
                              >
                                {kf.timeSec.toFixed(1)}s
                              </button>
                              <span className="text-gray-500">
                                {kf.zoom.toFixed(2)}× ({kf.panX}%, {kf.panY}%)
                              </span>
                              <button
                                type="button"
                                onClick={() => deleteKeyframe(kf.id)}
                                className="text-gray-400 hover:text-red-600 ml-0.5"
                              >
                                ×
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* 3. Zoom & Pan Sliders (Live-updates keyframe at current playhead when keyframes exist) */}
                  <div>
                    <div className="flex justify-between text-xs text-gray-700 mb-1">
                      <span>Zoom Level (In / Out)</span>
                      <span className="font-medium">{zoomScale.toFixed(2)}×</span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={3}
                      step={0.05}
                      value={zoomScale}
                      onPointerDown={recordHistory}
                      onChange={(e) => {
                        const val = Number(e.target.value)
                        setZoomScale(val)
                        if (isVideo && keyframes.length > 0) {
                          upsertKeyframeAtCurrentTime({ zoom: val })
                        }
                      }}
                      className="w-full accent-black"
                    />
                    <div className="flex justify-between text-[10px] text-gray-400 mt-0.5">
                      <span>0.5× (Full Screen)</span>
                      <span>1.0×</span>
                      <span>3.0× (Close-Up)</span>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs text-gray-700 mb-1">
                      <span>Horizontal Camera Pan (Left ↔ Right)</span>
                      <span>{panX}%</span>
                    </div>
                    <input
                      type="range"
                      min={-100}
                      max={100}
                      value={panX}
                      onPointerDown={recordHistory}
                      onChange={(e) => {
                        const val = Number(e.target.value)
                        setPanX(val)
                        if (isVideo && keyframes.length > 0) {
                          upsertKeyframeAtCurrentTime({ panX: val })
                        }
                      }}
                      className="w-full accent-black"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs text-gray-700 mb-1">
                      <span>Vertical Camera Pan (Top ↕ Bottom)</span>
                      <span>{panY}%</span>
                    </div>
                    <input
                      type="range"
                      min={-100}
                      max={100}
                      value={panY}
                      onPointerDown={recordHistory}
                      onChange={(e) => {
                        const val = Number(e.target.value)
                        setPanY(val)
                        if (isVideo && keyframes.length > 0) {
                          upsertKeyframeAtCurrentTime({ panY: val })
                        }
                      }}
                      className="w-full accent-black"
                    />
                  </div>

                  {(zoomScale < 1 || outputAspect !== 'original') && (
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1.5">
                        Outer Frame Backdrop
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            recordHistory()
                            setZoomOutBackdrop('blur')
                          }}
                          className={`py-1.5 text-xs rounded-md border ${
                            zoomOutBackdrop === 'blur'
                              ? 'border-black bg-black text-white'
                              : 'border-gray-200 text-gray-600'
                          }`}
                        >
                          Ambient Blur Fill
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            recordHistory()
                            setZoomOutBackdrop('black')
                          }}
                          className={`py-1.5 text-xs rounded-md border ${
                            zoomOutBackdrop === 'black'
                              ? 'border-black bg-black text-white'
                              : 'border-gray-200 text-gray-600'
                          }`}
                        >
                          Clean Black
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: ZOOM (IN / OUT) & PAN - */}
              {/* {activeTab === 'zoom' && (
                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-xs text-gray-700 mb-1">
                      <span>Zoom Level (In / Out)</span>
                      <span className="font-medium">{zoomScale.toFixed(2)}×</span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={3}
                      step={0.05}
                      value={zoomScale}
                      onChange={(e) => setZoomScale(Number(e.target.value))}
                      onPointerDown={recordHistory}
                      className="w-full accent-black"
                    />
                    <div className="flex justify-between text-[10px] text-gray-400 mt-0.5">
                      <span>0.5× (Zoom Out)</span>
                      <span>1.0×</span>
                      <span>3.0× (Zoom In)</span>
                    </div>
                  </div>

                  {zoomScale < 1 && (
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1.5">
                        Zoom-Out Backdrop Fill
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => { recordHistory(); setZoomOutBackdrop('blur'); }}
                          className={`py-1.5 text-xs rounded-md border ${
                            zoomOutBackdrop === 'blur'
                              ? 'border-black bg-black text-white'
                              : 'border-gray-200 text-gray-600'
                          }`}
                        >
                          Ambient Blur Fill
                        </button>
                        <button
                          type="button"
                          onClick={() => { recordHistory(); setZoomOutBackdrop('black'); }}
                          className={`py-1.5 text-xs rounded-md border ${
                            zoomOutBackdrop === 'black'
                              ? 'border-black bg-black text-white'
                              : 'border-gray-200 text-gray-600'
                          }`}
                        >
                          Clean Black
                        </button>
                      </div>
                    </div>
                  )}

                  {zoomScale !== 1 && (
                    <>
                      <div>
                        <div className="flex justify-between text-xs text-gray-700 mb-1">
                          <span>Horizontal Pan (X)</span>
                          <span>{panX}%</span>
                        </div>
                        <input
                          type="range"
                          min={-100}
                          max={100}
                          value={panX}
                          onChange={(e) => setPanX(Number(e.target.value))}
                          onPointerDown={recordHistory}
                          className="w-full accent-black"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-xs text-gray-700 mb-1">
                          <span>Vertical Pan (Y)</span>
                          <span>{panY}%</span>
                        </div>
                        <input
                          type="range"
                          min={-100}
                          max={100}
                          value={panY}
                          onChange={(e) => setPanY(Number(e.target.value))}
                          onPointerDown={recordHistory}
                          className="w-full accent-black"
                        />
                      </div>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      recordHistory()
                      setZoomScale(1)
                      setPanX(0)
                      setPanY(0)
                    }}
                    className="text-xs text-gray-500 hover:text-black underline"
                  >
                    Reset Zoom & Pan
                  </button>
                </div>
              )} */}

              {/* TAB 3: BLUR */}
              {activeTab === 'blur' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">
                      Blur Mode
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => { recordHistory(); setBlurMode('region'); }}
                        className={`py-2 px-3 text-xs rounded-lg border text-left ${
                          blurMode === 'region'
                            ? 'border-black bg-gray-50 font-medium text-gray-900'
                            : 'border-gray-200 text-gray-600'
                        }`}
                      >
                        Region Blur
                        <span className="block text-[10px] text-gray-400 font-normal">
                          Hide sensitive info
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { recordHistory(); setBlurMode('full'); }}
                        className={`py-2 px-3 text-xs rounded-lg border text-left ${
                          blurMode === 'full'
                            ? 'border-black bg-gray-50 font-medium text-gray-900'
                            : 'border-gray-200 text-gray-600'
                        }`}
                      >
                        Full Blur
                        <span className="block text-[10px] text-gray-400 font-normal">
                          Ambient background
                        </span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs text-gray-700 mb-1">
                      <span>Blur Intensity</span>
                      <span>{blurIntensity}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={45}
                      value={blurIntensity}
                      onChange={(e) => setBlurIntensity(Number(e.target.value))}
                      onPointerDown={recordHistory}
                      className="w-full accent-black"
                    />
                  </div>
                </div>
              )}

              {/* TAB 4: ADJUSTMENTS & AUDIO */}
              {activeTab === 'adjust' && (
                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-xs text-gray-700 mb-1">
                      <span>Brightness</span>
                      <span>{brightness}%</span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={150}
                      value={brightness}
                      onChange={(e) => setBrightness(Number(e.target.value))}
                      onPointerDown={recordHistory}
                      className="w-full accent-black"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs text-gray-700 mb-1">
                      <span>Contrast</span>
                      <span>{contrast}%</span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={150}
                      value={contrast}
                      onChange={(e) => setContrast(Number(e.target.value))}
                      onPointerDown={recordHistory}
                      className="w-full accent-black"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs text-gray-700 mb-1">
                      <span>Edge Softening (Vignette)</span>
                      <span>{vignette}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={vignette}
                      onChange={(e) => setVignette(Number(e.target.value))}
                      onPointerDown={recordHistory}
                      className="w-full accent-black"
                    />
                  </div>

                  {isVideo && (
                    <div>
                      <div className="flex justify-between text-xs text-gray-700 mb-1">
                        <span>Audio Volume Boost</span>
                        <span>{Math.round(volumeGain * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={2}
                        step={0.1}
                        value={volumeGain}
                        onChange={(e) => setVolumeGain(Number(e.target.value))}
                        onPointerDown={recordHistory}
                        className="w-full accent-black"
                      />
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      recordHistory()
                      setBrightness(100)
                      setContrast(100)
                      setVignette(0)
                      setVolumeGain(1)
                    }}
                    className="text-xs text-gray-500 hover:text-black underline"
                  >
                    Reset Adjustments
                  </button>
                </div>
              )}
            </div>

            {/* Footer Save Actions */}
            <div className="pt-4 border-t border-gray-100 space-y-2">
              {exportStatus && (
                <p className="text-xs text-gray-600 animate-pulse">{exportStatus}</p>
              )}
              {error && <p className="text-xs text-red-600">{error}</p>}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isProcessing}
                  className="flex-1 py-2 text-xs border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={()=> handleSaveAsset(false)}
                  disabled={isProcessing}
                  className="flex-1 py-2 text-xs bg-black text-white rounded-lg hover:bg-gray-800 disabled:opacity-50 font-medium"
                >
                  {isProcessing ? 'Saving...' : 'Save as New Asset'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}