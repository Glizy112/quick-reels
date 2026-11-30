// "use client";

// import { useState, useRef } from 'react'

// interface ScreenRecorderProps {
//   projectId: string
//   onRecordingComplete?: (file: File) => void
// }

// export default function ScreenRecorder({ projectId, onRecordingComplete }: ScreenRecorderProps) {
//   const [isRecording, setIsRecording] = useState(false)
//   const [error, setError] = useState<string | null>(null)
//   const mediaRecorderRef = useRef<MediaRecorder | null>(null)
//   const chunksRef = useRef<Blob[]>([])

//   async function startRecording() {
//     try {
//       setError(null)
//       chunksRef.current = []

//       // Request screen sharing
//       const stream = await navigator.mediaDevices.getDisplayMedia({
//         video: {
//           displaySurface: 'monitor', // or 'window' / 'browser'
//         },
//         audio: true, // set to false if you don't want system audio
//       })

//       const mediaRecorder = new MediaRecorder(stream, {
//         mimeType: 'video/webm;codecs=vp9', // widely supported
//       })

//       mediaRecorderRef.current = mediaRecorder

//       mediaRecorder.ondataavailable = (event) => {
//         if (event.data.size > 0) {
//           chunksRef.current.push(event.data)
//         }
//       }

//       mediaRecorder.onstop = () => {
//         const blob = new Blob(chunksRef.current, { type: 'video/webm' })
//         const file = new File([blob], `screen-recording-${Date.now()}.webm`, {
//           type: 'video/webm',
//         })

//         // Stop all tracks
//         stream.getTracks().forEach((track) => track.stop())

//         // Call the callback so parent can upload it
//         if (onRecordingComplete) {
//             onRecordingComplete(file)
//             //console.log('Recording finished:', file)
//         }
//       }

//       mediaRecorder.start()
//       setIsRecording(true)
//     } catch (err: any) {
//       console.error(err)
//       setError(err.message || 'Failed to start screen recording')
//       setIsRecording(false)
//     }
//   }

//   function stopRecording() {
//     if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
//       mediaRecorderRef.current.stop()
//       setIsRecording(false)
//     }
//   }

//   return (
//     <div className="border border-gray-200 rounded-xl p-5 bg-white">
//       <div className="flex items-center justify-between mb-4">
//         <h3 className="text-sm font-medium text-gray-800">Screen Recorder</h3>
//         {isRecording && (
//           <span className="flex items-center gap-1.5 text-xs text-red-600">
//             <span className="w-2 h-2 bg-red-600 rounded-full animate-pulse"></span>
//             Recording...
//           </span>
//         )}
//       </div>

//       <div className="flex gap-3">
//         {!isRecording ? (
//           <button
//             onClick={startRecording}
//             className="px-4 py-2 text-sm bg-black text-white rounded-md hover:bg-gray-800 transition"
//           >
//             Start Recording
//           </button>
//         ) : (
//           <button
//             onClick={stopRecording}
//             className="px-4 py-2 text-sm bg-red-600 text-white rounded-md hover:bg-red-700 transition"
//           >
//             Stop Recording
//           </button>
//         )}
//       </div>

//       {error && (
//         <p className="text-sm text-red-600 mt-3">{error}</p>
//       )}

//       <p className="text-xs text-gray-400 mt-3">
//         This will record your screen. After stopping, the video will be added to this project.
//       </p>
//     </div>
//   )
// }

// 'use client'

// import { useState, useRef } from 'react'

// type AspectPreset = '9:16' | '1:1' | '16:9'

// interface ScreenRecorderProps {
//   projectId: string
//   onUpload: (file: File) => Promise<void> // parent will handle the actual upload
// }

// const PRESETS: { id: AspectPreset; label: string; hint: string, ratio: number }[] = [
//   { id: '9:16', label: '9:16 Vertical', hint: 'Reels / Shorts / TikTok', ratio: 9/16 },
//   { id: '1:1', label: '1:1 Square', hint: 'Feeds / Carousels', ratio: 1 },
//   { id: '16:9', label: '16:9 Landscape', hint: 'YouTube / Desktop', ratio: 16/9 },
// ]

// export default function ScreenRecorder({ projectId, onUpload }: ScreenRecorderProps) {
//   const [selectedPreset, setSelectedPreset] = useState<AspectPreset>('9:16')
//   const [isRecording, setIsRecording] = useState(false)
//   const [recordedFile, setRecordedFile] = useState<File | null>(null)
//   const [previewUrl, setPreviewUrl] = useState<string | null>(null)
//   const [isUploading, setIsUploading] = useState(false)
//   const [error, setError] = useState<string | null>(null)

//   const mediaRecorderRef = useRef<MediaRecorder | null>(null)
//   const chunksRef = useRef<Blob[]>([])
//   const streamRef = useRef<MediaStream | null>(null)
//   const animationFrameRef = useRef<number | null>(null)

//   function cleanupStreams() {
//     if (animationFrameRef.current) {
//       cancelAnimationFrame(animationFrameRef.current)
//       animationFrameRef.current = null
//     }
//     if (streamRef.current) {
//       streamRef.current.getTracks().forEach((track) => track.stop())
//       streamRef.current = null
//     }
//   }

//   async function startRecording() {
//     try {
//       setError(null)
//       setRecordedFile(null)
//       setPreviewUrl(null)
//       chunksRef.current = []

//       const stream = await navigator.mediaDevices.getDisplayMedia({
//         video: { frameRate: { ideal: 30 } },
//         audio: true,
//       })

//       streamRef.current = stream

//       let streamToRecord: MediaStream = stream

//       // 2. If 9:16 or 1:1, pipe through offscreen canvas for live center-crop
//       if (selectedPreset !== '16:9') {
//         const presetConfig = PRESETS.find((p) => p.id === selectedPreset)!
//         const hiddenVideo = document.createElement('video')
//         hiddenVideo.srcObject = stream
//         hiddenVideo.muted = true
//         hiddenVideo.playsInline = true
//         await hiddenVideo.play()

//         const srcWidth = hiddenVideo.videoWidth
//         const srcHeight = hiddenVideo.videoHeight

//         // Calculate largest centered rectangle matching target aspect ratio
//         let cropWidth = srcWidth
//         let cropHeight = srcHeight

//         if (srcWidth / srcHeight > presetConfig.ratio) {
//           // Source is wider than target (e.g., 16:9 screen -> 9:16 target)
//           cropWidth = Math.round(srcHeight * presetConfig.ratio)
//         } else {
//           // Source is taller than target
//           cropHeight = Math.round(srcWidth / presetConfig.ratio)
//         }

//         const offsetX = Math.round((srcWidth - cropWidth) / 2)
//         const offsetY = Math.round((srcHeight - cropHeight) / 2)

//         const canvas = document.createElement('canvas')
//         canvas.width = cropWidth
//         canvas.height = cropHeight
//         const ctx = canvas.getContext('2d')!

//         const drawFrame = () => {
//           if (hiddenVideo.paused || hiddenVideo.ended) return
//           ctx.drawImage(
//             hiddenVideo,
//             offsetX,
//             offsetY,
//             cropWidth,
//             cropHeight,
//             0,
//             0,
//             cropWidth,
//             cropHeight
//           )
//           animationFrameRef.current = requestAnimationFrame(drawFrame)
//         }
//         drawFrame()

//         // Capture 30fps stream from canvas + re-attach audio tracks if present
//         const canvasStream = canvas.captureStream(30)
//         stream.getAudioTracks().forEach((audioTrack) => {
//           canvasStream.addTrack(audioTrack)
//         })

//         streamToRecord = canvasStream
//       }

//       const mediaRecorder = new MediaRecorder(streamToRecord, {
//         mimeType: 'video/webm;codecs=vp9',
//       })

//       mediaRecorderRef.current = mediaRecorder

//       mediaRecorder.ondataavailable = (event) => {
//         if (event.data.size > 0) {
//           chunksRef.current.push(event.data)
//         }
//       }

//       mediaRecorder.onstop = () => {
//         const blob = new Blob(chunksRef.current, { type: 'video/webm' })
//         // Include the target preset in the filename for easy identification
//         const safePreset = selectedPreset.replace(':', 'x')
//         const file = new File([blob], `screen-recording-${safePreset}-${Date.now()}.webm`, {
//           type: 'video/webm',
//         })

//         // Create local preview URL
//         const url = URL.createObjectURL(blob)
//         setPreviewUrl(url)
//         setRecordedFile(file)
//         setIsRecording(false)
//         cleanupStreams()
//         // Stop all tracks
//         stream.getTracks().forEach((track) => track.stop())
//       }

//       // Handle user clicking browser's built-in "Stop sharing" button
//       stream.getVideoTracks()[0].onended = () => {
//         if (mediaRecorder.state !== 'inactive') {
//           mediaRecorder.stop()
//         }
//       }

//       mediaRecorder.start()
//       setIsRecording(true)
//     } catch (err: any) {
//       console.error(err)
//       setError(err.message || 'Failed to start screen recording')
//       setIsRecording(false)
//     }
//   }

//   function stopRecording() {
//     if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
//       mediaRecorderRef.current.stop()
//       setIsRecording(false)
//     }
//   }

//   function discardRecording() {
//     if (previewUrl) {
//       URL.revokeObjectURL(previewUrl)
//     }
//     setPreviewUrl(null)
//     setRecordedFile(null)
//   }

//   async function handleUpload() {
//     if (!recordedFile) return

//     try {
//       setIsUploading(true)
//       setError(null)
//       await onUpload(recordedFile)

//       // Clean up after successful upload
//       discardRecording()
//     } catch (err: any) {
//       setError(err.message || 'Upload failed')
//     } finally {
//       setIsUploading(false)
//     }
//   }

//   return (
//     <div className="border border-gray-200 rounded-xl p-5 bg-white">
//       <div className="flex items-center justify-between mb-4">
//         <div className="flex items-center gap-3">
//           <h3 className="text-sm font-medium text-gray-800">Screen Recorder</h3>
//           {/* Visual Indicator */}
//           <span className="text-xs px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-700 font-medium">
//             {selectedPreset} Center-Crop
//           </span>
//         </div>
//         {isRecording && (
//           <span className="flex items-center gap-1.5 text-xs text-red-600">
//             <span className="w-2 h-2 bg-red-600 rounded-full animate-pulse"></span>
//             Recording for {selectedPreset}...
//           </span>
//         )}
//       </div>

//       {/* Preset Selector (hidden while recording or previewing) */}
//       {!isRecording && !recordedFile && (
//         <div className="mb-4">
//           <label className="block text-xs text-gray-500 mb-2">
//             Select Format Preset
//           </label>
//           <div className="grid grid-cols-3 gap-2">
//             {PRESETS.map((preset) => (
//               <button
//                 key={preset.id}
//                 type="button"
//                 onClick={() => setSelectedPreset(preset.id)}
//                 className={`text-left p-2.5 rounded-lg border text-xs transition ${
//                   selectedPreset === preset.id
//                     ? 'border-black bg-gray-50 font-medium text-gray-900'
//                     : 'border-gray-200 text-gray-600 hover:bg-gray-50'
//                 }`}
//               >
//                 <div>{preset.label}</div>
//                 <div className="text-[11px] text-gray-400 font-normal mt-0.5">
//                   {preset.hint}
//                 </div>
//               </button>
//             ))}
//           </div>
//           {selectedPreset !== '16:9' && (
//             <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1.5 mt-2">
//               Note: Browser captures your full shared screen/window. Keep your main action centered for {selectedPreset} framing.
//             </p>
//           )}
//         </div>
//       )}

//       {/* Recording Controls */}
//       {!recordedFile && (
//         <div className="flex gap-3">
//           {!isRecording ? (
//             <button
//               onClick={startRecording}
//               className="px-4 py-2 text-sm bg-black text-white rounded-md hover:bg-gray-800 transition"
//             >
//               Start Recording ({selectedPreset})
//             </button>
//           ) : (
//             <button
//               onClick={stopRecording}
//               className="px-4 py-2 text-sm bg-red-600 text-white rounded-md hover:bg-red-700 transition"
//             >
//               Stop Recording
//             </button>
//           )}
//         </div>
//       )}

//       {/* Preview + Actions */}
//       {recordedFile && previewUrl && (
//         <div className="mt-4 space-y-4">
//           <video
//             src={previewUrl}
//             controls
//             className="w-full rounded-lg border border-gray-200 max-h-64 bg-black"
//           />

//           <div className="flex gap-3">
//             <button
//               onClick={handleUpload}
//               disabled={isUploading}
//               className="px-4 py-2 text-sm bg-black text-white rounded-md hover:bg-gray-800 transition disabled:opacity-50"
//             >
//               {isUploading ? 'Uploading...' : 'Upload to Project'}
//             </button>

//             <button
//               onClick={discardRecording}
//               disabled={isUploading}
//               className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50 transition disabled:opacity-50"
//             >
//               Discard
//             </button>
//           </div>
//         </div>
//       )}

//       {error && <p className="text-sm text-red-600 mt-3">{error}</p>}

//       <p className="text-xs text-gray-400 mt-3">
//         Record your screen. After stopping, preview the video and choose to upload or discard.
//       </p>
//     </div>
//   )
// }


// 'use client'

// import { useState, useRef } from 'react'

// type AspectPreset = '9:16' | '1:1' | '16:9'

// interface ScreenRecorderProps {
//   projectId: string
//   onUpload: (file: File) => Promise<void>
// }

// const PRESETS: { id: AspectPreset; label: string; hint: string; ratio: number }[] = [
//   { id: '9:16', label: '9:16 Vertical', hint: 'Reels / Shorts / TikTok', ratio: 9 / 16 },
//   { id: '1:1', label: '1:1 Square', hint: 'Feeds / Carousels', ratio: 1 },
//   { id: '16:9', label: '16:9 Landscape', hint: 'YouTube / Desktop', ratio: 16 / 9 },
// ]

// export default function ScreenRecorder({ projectId, onUpload }: ScreenRecorderProps) {
//   const [selectedPreset, setSelectedPreset] = useState<AspectPreset>('9:16')
//   const [isRecording, setIsRecording] = useState(false)
//   const [recordedFile, setRecordedFile] = useState<File | null>(null)
//   const [previewUrl, setPreviewUrl] = useState<string | null>(null)
//   const [isUploading, setIsUploading] = useState(false)
//   const [error, setError] = useState<string | null>(null)

//   const mediaRecorderRef = useRef<MediaRecorder | null>(null)
//   const chunksRef = useRef<Blob[]>([])
//   const rawStreamRef = useRef<MediaStream | null>(null)
//   const drawIntervalRef = useRef<NodeJS.Timeout | null>(null)
//   const hiddenVideoElRef = useRef<HTMLVideoElement | null>(null)

//   function cleanupStreams() {
//     if (drawIntervalRef.current) {
//       clearInterval(drawIntervalRef.current)
//       drawIntervalRef.current = null
//     }
//     if (hiddenVideoElRef.current) {
//       hiddenVideoElRef.current.pause()
//       hiddenVideoElRef.current.srcObject = null
//       hiddenVideoElRef.current.remove()
//       hiddenVideoElRef.current = null
//     }
//     if (rawStreamRef.current) {
//       rawStreamRef.current.getTracks().forEach((track) => track.stop())
//       rawStreamRef.current = null
//     }
//   }

//   async function startRecording() {
//     try {
//       setError(null)
//       setRecordedFile(null)
//       setPreviewUrl(null)
//       chunksRef.current = []

//       // 1. Capture raw screen + optional system audio
//       const rawStream = await navigator.mediaDevices.getDisplayMedia({
//         video: { frameRate: { ideal: 30 } },
//         audio: true,
//       })
//       rawStreamRef.current = rawStream

//       let streamToRecord: MediaStream = rawStream

//       // 2. If 9:16 or 1:1, pipe through DOM-attached hidden video + canvas for live center-crop
//       if (selectedPreset !== '16:9') {
//         const presetConfig = PRESETS.find((p) => p.id === selectedPreset)!

//         const hiddenVideo = document.createElement('video')
//         hiddenVideo.srcObject = rawStream
//         hiddenVideo.muted = true
//         hiddenVideo.playsInline = true
//         // Attach invisibly to DOM so Chromium never throttles frame decoding
//         hiddenVideo.style.position = 'fixed'
//         hiddenVideo.style.top = '-9999px'
//         hiddenVideo.style.left = '-9999px'
//         hiddenVideo.style.width = '1px'
//         hiddenVideo.style.height = '1px'
//         hiddenVideo.style.opacity = '0'
//         hiddenVideo.style.pointerEvents = 'none'
//         document.body.appendChild(hiddenVideo)
//         hiddenVideoElRef.current = hiddenVideo

//         // Wait until actual video dimensions are available
//         await new Promise<void>((resolve) => {
//           if (hiddenVideo.videoWidth > 0) {
//             resolve()
//           } else {
//             hiddenVideo.onloadedmetadata = () => resolve()
//           }
//         })
//         await hiddenVideo.play()

//         const srcWidth = hiddenVideo.videoWidth
//         const srcHeight = hiddenVideo.videoHeight

//         let cropWidth = srcWidth
//         let cropHeight = srcHeight

//         if (srcWidth / srcHeight > presetConfig.ratio) {
//           cropWidth = Math.round(srcHeight * presetConfig.ratio)
//         } else {
//           cropHeight = Math.round(srcWidth / presetConfig.ratio)
//         }

//         const offsetX = Math.round((srcWidth - cropWidth) / 2)
//         const offsetY = Math.round((srcHeight - cropHeight) / 2)

//         const canvas = document.createElement('canvas')
//         canvas.width = cropWidth
//         canvas.height = cropHeight
//         const ctx = canvas.getContext('2d')!

//         // Draw first frame immediately before starting recorder
//         ctx.drawImage(
//           hiddenVideo,
//           offsetX,
//           offsetY,
//           cropWidth,
//           cropHeight,
//           0,
//           0,
//           cropWidth,
//           cropHeight
//         )

//         // Use setInterval instead of requestAnimationFrame so switching tabs/windows never pauses capture
//         drawIntervalRef.current = setInterval(() => {
//           if (hiddenVideo.readyState >= 2) {
//             ctx.drawImage(
//               hiddenVideo,
//               offsetX,
//               offsetY,
//               cropWidth,
//               cropHeight,
//               0,
//               0,
//               cropWidth,
//               cropHeight
//             )
//           }
//         }, 1000 / 30)

//         const canvasStream = canvas.captureStream(30)
//         rawStream.getAudioTracks().forEach((audioTrack) => {
//           canvasStream.addTrack(audioTrack)
//         })

//         streamToRecord = canvasStream
//       }

//       // 3. Record the resulting stream
//       const mediaRecorder = new MediaRecorder(streamToRecord, {
//         mimeType: 'video/webm; codecs=vp9',
//       })
//       mediaRecorderRef.current = mediaRecorder

//       mediaRecorder.ondataavailable = (event) => {
//         if (event.data.size > 0) {
//           chunksRef.current.push(event.data)
//         }
//       }

//       mediaRecorder.onstop = () => {
//         const blob = new Blob(chunksRef.current, { type: 'video/webm' })
//         const safePreset = selectedPreset.replace(':', 'x')
//         const file = new File(
//           [blob],
//           `screen-rec-${safePreset}-${Date.now()}.webm`,
//           { type: 'video/webm' }
//         )

//         const url = URL.createObjectURL(blob)
//         setPreviewUrl(url)
//         setRecordedFile(file)
//         setIsRecording(false)
//         cleanupStreams()
//       }

//       rawStream.getVideoTracks()[0].onended = () => {
//         if (mediaRecorder.state !== 'inactive') {
//           mediaRecorder.stop()
//         }
//       }

//       mediaRecorder.start(250) // collect chunks every 250ms for smoother reliability
//       setIsRecording(true)
//     } catch (err: any) {
//       console.error(err)
//       setError(err.message || 'Failed to start screen recording')
//       setIsRecording(false)
//       cleanupStreams()
//     }
//   }

//   function stopRecording() {
//     if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
//       mediaRecorderRef.current.stop()
//     }
//   }

//   function discardRecording() {
//     if (previewUrl) {
//       URL.revokeObjectURL(previewUrl)
//     }
//     setPreviewUrl(null)
//     setRecordedFile(null)
//   }

//   async function handleUpload() {
//     if (!recordedFile) return
//     try {
//       setIsUploading(true)
//       setError(null)
//       await onUpload(recordedFile)
//       discardRecording()
//     } catch (err: any) {
//       setError(err.message || 'Upload failed')
//     } finally {
//       setIsUploading(false)
//     }
//   }

//   return (
//     <div className="border border-gray-200 rounded-xl p-5 bg-white">
//       <div className="flex items-center justify-between mb-4">
//         <div className="flex items-center gap-3">
//           <h3 className="text-sm font-medium text-gray-800">Screen Recorder</h3>
//           <span className="text-xs px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-700 font-medium">
//             {selectedPreset} {selectedPreset !== '16:9' ? 'Center-Crop' : 'Full'}
//           </span>
//         </div>

//         {isRecording && (
//           <span className="flex items-center gap-1.5 text-xs text-red-600 font-medium">
//             <span className="w-2 h-2 bg-red-600 rounded-full animate-pulse"></span>
//             Capturing {selectedPreset}...
//           </span>
//         )}
//       </div>

//       {/* Preset Selector */}
//       {!isRecording && !recordedFile && (
//         <div className="mb-4">
//           <label className="block text-xs text-gray-500 mb-2">
//             Select Capture Format
//           </label>
//           <div className="grid grid-cols-3 gap-2">
//             {PRESETS.map((preset) => (
//               <button
//                 key={preset.id}
//                 type="button"
//                 onClick={() => setSelectedPreset(preset.id)}
//                 className={`text-left p-2.5 rounded-lg border text-xs transition ${
//                   selectedPreset === preset.id
//                     ? 'border-black bg-gray-50 font-medium text-gray-900'
//                     : 'border-gray-200 text-gray-600 hover:bg-gray-50'
//                 }`}
//               >
//                 <div>{preset.label}</div>
//                 <div className="text-[11px] text-gray-400 font-normal mt-0.5">
//                   {preset.hint}
//                 </div>
//               </button>
//             ))}
//           </div>
//           {selectedPreset !== '16:9' && (
//             <p className="text-[11px] text-gray-500 mt-2">
//               Captures the exact center <strong>{selectedPreset}</strong> slice of your shared screen or window.
//             </p>
//           )}
//         </div>
//       )}

//       {/* Recording Controls */}
//       {!recordedFile && (
//         <div className="flex gap-3">
//           {!isRecording ? (
//             <button
//               onClick={startRecording}
//               className="px-4 py-2 text-sm bg-black text-white rounded-md hover:bg-gray-800 transition"
//             >
//               Start Recording ({selectedPreset})
//             </button>
//           ) : (
//             <button
//               onClick={stopRecording}
//               className="px-4 py-2 text-sm bg-red-600 text-white rounded-md hover:bg-red-700 transition"
//             >
//               Stop Recording
//             </button>
//           )}
//         </div>
//       )}

//       {/* Preview + Actions */}
//       {recordedFile && previewUrl && (
//         <div className="mt-4 space-y-4">
//           <video
//             src={previewUrl}
//             controls
//             className="w-full rounded-lg border border-gray-200 max-h-72 bg-black"
//           />
//           <div className="flex gap-3">
//             <button
//               onClick={handleUpload}
//               disabled={isUploading}
//               className="px-4 py-2 text-sm bg-black text-white rounded-md hover:bg-gray-800 transition disabled:opacity-50"
//             >
//               {isUploading ? 'Uploading...' : 'Upload to Project'}
//             </button>
//             <button
//               onClick={discardRecording}
//               disabled={isUploading}
//               className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50 transition disabled:opacity-50"
//             >
//               Discard
//             </button>
//           </div>
//         </div>
//       )}

//       {error && <p className="text-sm text-red-600 mt-3">{error}</p>}
//     </div>
//   )
// }


// 'use client'

// import { useState, useRef } from 'react'

// type AspectPreset = '9:16' | '1:1' | '16:9'

// interface ScreenRecorderProps {
//   projectId: string
//   onUpload: (file: File) => Promise<void>
// }

// const PRESETS: { id: AspectPreset; label: string; hint: string; ratio: number }[] = [
//   { id: '9:16', label: '9:16 Vertical', hint: 'Reels / Shorts / TikTok', ratio: 9 / 16 },
//   { id: '1:1', label: '1:1 Square', hint: 'Feeds / Carousels', ratio: 1 },
//   { id: '16:9', label: '16:9 Landscape', hint: 'YouTube / Desktop', ratio: 16 / 9 },
// ]

// export default function ScreenRecorder({ projectId, onUpload }: ScreenRecorderProps) {
//   const [selectedPreset, setSelectedPreset] = useState<AspectPreset>('9:16')
//   const [isRecording, setIsRecording] = useState(false)
//   const [recordedFile, setRecordedFile] = useState<File | null>(null)
//   const [previewUrl, setPreviewUrl] = useState<string | null>(null)
//   const [isUploading, setIsUploading] = useState(false)
//   const [error, setError] = useState<string | null>(null)

//   const mediaRecorderRef = useRef<MediaRecorder | null>(null)
//   const chunksRef = useRef<Blob[]>([])
//   const rawStreamRef = useRef<MediaStream | null>(null)
//   const readerRef = useRef<ReadableStreamDefaultReader<any> | null>(null)
//   const writerRef = useRef<WritableStreamDefaultWriter<any> | null>(null)
//   const workerRef = useRef<Worker | null>(null)
//   const fallbackVideoRef = useRef<HTMLVideoElement | null>(null)
//   const isStoppingRef = useRef(false)

//   async function cleanupStreams() {
//     isStoppingRef.current = true

//     if (workerRef.current) {
//       workerRef.current.terminate()
//       workerRef.current = null
//     }
//     if (fallbackVideoRef.current) {
//       fallbackVideoRef.current.pause()
//       fallbackVideoRef.current.srcObject = null
//       fallbackVideoRef.current.remove()
//       fallbackVideoRef.current = null
//     }
//     if (readerRef.current) {
//       try {
//         await readerRef.current.cancel()
//       } catch {}
//       readerRef.current = null
//     }
//     if (writerRef.current) {
//       try {
//         await writerRef.current.close()
//       } catch {}
//       writerRef.current = null
//     }
//     if (rawStreamRef.current) {
//       rawStreamRef.current.getTracks().forEach((track) => track.stop())
//       rawStreamRef.current = null
//     }
//   }

//   async function startRecording() {
//     try {
//       setError(null)
//       setRecordedFile(null)
//       setPreviewUrl(null)
//       chunksRef.current = []
//       isStoppingRef.current = false

//       // 1. Capture raw screen + optional system audio
//       const rawStream = await navigator.mediaDevices.getDisplayMedia({
//         video: { frameRate: { ideal: 30 } },
//         audio: true,
//       })
//       rawStreamRef.current = rawStream

//       let streamToRecord: MediaStream = rawStream

//       // 2. Live center-crop for 9:16 or 1:1
//       if (selectedPreset !== '16:9') {
//         const presetConfig = PRESETS.find((p) => p.id === selectedPreset)!
//         const rawVideoTrack = rawStream.getVideoTracks()[0]

//         const TrackProcessor = (window as any).MediaStreamTrackProcessor
//         const TrackGenerator = (window as any).MediaStreamTrackGenerator

//         if (TrackProcessor && TrackGenerator && 'OffscreenCanvas' in window) {
//           // PRIMARY PATH: WebCodecs hardware frame pipeline (never freezes in background tabs)
//           const processor = new TrackProcessor({ track: rawVideoTrack })
//           const generator = new TrackGenerator({ kind: 'video' })

//           const reader = processor.readable.getReader()
//           const writer = generator.writable.getWriter()
//           readerRef.current = reader
//           writerRef.current = writer

//           let offscreen: OffscreenCanvas | null = null
//           let ctx: OffscreenCanvasRenderingContext2D | null = null
//           let cropWidth = 0
//           let cropHeight = 0
//           let offsetX = 0
//           let offsetY = 0

//           // Pump frames continuously in background
//           ;(async () => {
//             try {
//               while (!isStoppingRef.current) {
//                 const { value: frame, done } = await reader.read()
//                 if (done || !frame) break

//                 try {
//                   if (!offscreen || !ctx) {
//                     const srcW = frame.displayWidth || frame.codedWidth
//                     const srcH = frame.displayHeight || frame.codedHeight

//                     let w = srcW
//                     let h = srcH
//                     if (srcW / srcH > presetConfig.ratio) {
//                       w = Math.round(srcH * presetConfig.ratio)
//                     } else {
//                       h = Math.round(srcW / presetConfig.ratio)
//                     }

//                     // Enforce even dimensions for VP9 video encoder compatibility
//                     cropWidth = w & ~1
//                     cropHeight = h & ~1
//                     offsetX = Math.round((srcW - cropWidth) / 2)
//                     offsetY = Math.round((srcH - cropHeight) / 2)

//                     offscreen = new OffscreenCanvas(cropWidth, cropHeight)
//                     ctx = offscreen.getContext('2d')!
//                   }

//                   ctx.drawImage(
//                     frame,
//                     offsetX,
//                     offsetY,
//                     cropWidth,
//                     cropHeight,
//                     0,
//                     0,
//                     cropWidth,
//                     cropHeight
//                   )

//                   const croppedFrame = new (window as any).VideoFrame(offscreen, {
//                     timestamp: frame.timestamp,
//                   })

//                   if (!isStoppingRef.current) {
//                     await writer.write(croppedFrame)
//                   }
//                   croppedFrame.close()
//                 } finally {
//                   frame.close()
//                 }
//               }
//             } catch (loopErr) {
//               if (!isStoppingRef.current) {
//                 console.error('Frame crop loop error:', loopErr)
//               }
//             }
//           })()

//           streamToRecord = new MediaStream([generator, ...rawStream.getAudioTracks()])
//         } else {
//           // FALLBACK PATH (Firefox/Safari): In-viewport tiny video + unthrottled Web Worker timer
//           const videoEl = document.createElement('video')
//           videoEl.srcObject = rawStream
//           videoEl.muted = true
//           videoEl.playsInline = true
//           videoEl.style.position = 'fixed'
//           videoEl.style.bottom = '0'
//           videoEl.style.right = '0'
//           videoEl.style.width = '8px'
//           videoEl.style.height = '8px'
//           videoEl.style.opacity = '0.01'
//           videoEl.style.pointerEvents = 'none'
//           videoEl.style.zIndex = '-1'
//           document.body.appendChild(videoEl)
//           fallbackVideoRef.current = videoEl

//           await new Promise<void>((resolve) => {
//             if (videoEl.videoWidth > 0) resolve()
//             else videoEl.onloadedmetadata = () => resolve()
//           })
//           await videoEl.play()

//           const srcW = videoEl.videoWidth
//           const srcH = videoEl.videoHeight
//           let w = srcW
//           let h = srcH
//           if (srcW / srcH > presetConfig.ratio) w = Math.round(srcH * presetConfig.ratio)
//           else h = Math.round(srcW / presetConfig.ratio)

//           const cropWidth = w & ~1
//           const cropHeight = h & ~1
//           const offsetX = Math.round((srcW - cropWidth) / 2)
//           const offsetY = Math.round((srcH - cropHeight) / 2)

//           const canvas = document.createElement('canvas')
//           canvas.width = cropWidth
//           canvas.height = cropHeight
//           const ctx = canvas.getContext('2d')!

//           const workerBlob = new Blob(
//             [`setInterval(() => postMessage('tick'), 1000 / 30)`],
//             { type: 'application/javascript' }
//           )
//           const worker = new Worker(URL.createObjectURL(workerBlob))
//           workerRef.current = worker

//           worker.onmessage = () => {
//             if (videoEl.readyState >= 2) {
//               ctx.drawImage(
//                 videoEl,
//                 offsetX,
//                 offsetY,
//                 cropWidth,
//                 cropHeight,
//                 0,
//                 0,
//                 cropWidth,
//                 cropHeight
//               )
//             }
//           }

//           const canvasStream = canvas.captureStream(30)
//           rawStream.getAudioTracks().forEach((t) => canvasStream.addTrack(t))
//           streamToRecord = canvasStream
//         }
//       }

//       // 3. Record stream
//       const mediaRecorder = new MediaRecorder(streamToRecord, {
//         mimeType: 'video/webm; codecs=vp9',
//       })
//       mediaRecorderRef.current = mediaRecorder

//       mediaRecorder.ondataavailable = (event) => {
//         if (event.data.size > 0) {
//           chunksRef.current.push(event.data)
//         }
//       }

//       mediaRecorder.onstop = async () => {
//         const blob = new Blob(chunksRef.current, { type: 'video/webm' })
//         const safePreset = selectedPreset.replace(':', 'x')
//         const file = new File(
//           [blob],
//           `screen-rec-${safePreset}-${Date.now()}.webm`,
//           { type: 'video/webm' }
//         )

//         const url = URL.createObjectURL(blob)
//         setPreviewUrl(url)
//         setRecordedFile(file)
//         setIsRecording(false)
//         await cleanupStreams()
//       }

//       rawStream.getVideoTracks()[0].onended = () => {
//         if (mediaRecorder.state !== 'inactive') {
//           mediaRecorder.stop()
//         }
//       }

//       mediaRecorder.start(250)
//       setIsRecording(true)
//     } catch (err: any) {
//       console.error(err)
//       setError(err.message || 'Failed to start screen recording')
//       setIsRecording(false)
//       await cleanupStreams()
//     }
//   }

//   function stopRecording() {
//     if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
//       mediaRecorderRef.current.stop()
//     }
//   }

//   function discardRecording() {
//     if (previewUrl) {
//       URL.revokeObjectURL(previewUrl)
//     }
//     setPreviewUrl(null)
//     setRecordedFile(null)
//   }

//   async function handleUpload() {
//     if (!recordedFile) return
//     try {
//       setIsUploading(true)
//       setError(null)
//       await onUpload(recordedFile)
//       discardRecording()
//     } catch (err: any) {
//       setError(err.message || 'Upload failed')
//     } finally {
//       setIsUploading(false)
//     }
//   }

//   return (
//     <div className="border border-gray-200 rounded-xl p-5 bg-white">
//       <div className="flex items-center justify-between mb-4">
//         <div className="flex items-center gap-3">
//           <h3 className="text-sm font-medium text-gray-800">Screen Recorder</h3>
//           <span className="text-xs px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-700 font-medium">
//             {selectedPreset} {selectedPreset !== '16:9' ? 'Center-Crop' : 'Full'}
//           </span>
//         </div>

//         {isRecording && (
//           <span className="flex items-center gap-1.5 text-xs text-red-600 font-medium">
//             <span className="w-2 h-2 bg-red-600 rounded-full animate-pulse"></span>
//             Capturing {selectedPreset}...
//           </span>
//         )}
//       </div>

//       {/* Preset Selector */}
//       {!isRecording && !recordedFile && (
//         <div className="mb-4">
//           <label className="block text-xs text-gray-500 mb-2">
//             Select Capture Format
//           </label>
//           <div className="grid grid-cols-3 gap-2">
//             {PRESETS.map((preset) => (
//               <button
//                 key={preset.id}
//                 type="button"
//                 onClick={() => setSelectedPreset(preset.id)}
//                 className={`text-left p-2.5 rounded-lg border text-xs transition ${
//                   selectedPreset === preset.id
//                     ? 'border-black bg-gray-50 font-medium text-gray-900'
//                     : 'border-gray-200 text-gray-600 hover:bg-gray-50'
//                 }`}
//               >
//                 <div>{preset.label}</div>
//                 <div className="text-[11px] text-gray-400 font-normal mt-0.5">
//                   {preset.hint}
//                 </div>
//               </button>
//             ))}
//           </div>
//           {selectedPreset !== '16:9' && (
//             <p className="text-[11px] text-gray-500 mt-2">
//               Captures the exact center <strong>{selectedPreset}</strong> slice of your shared screen or window.
//             </p>
//           )}
//         </div>
//       )}

//       {/* Recording Controls */}
//       {!recordedFile && (
//         <div className="flex gap-3">
//           {!isRecording ? (
//             <button
//               onClick={startRecording}
//               className="px-4 py-2 text-sm bg-black text-white rounded-md hover:bg-gray-800 transition"
//             >
//               Start Recording ({selectedPreset})
//             </button>
//           ) : (
//             <button
//               onClick={stopRecording}
//               className="px-4 py-2 text-sm bg-red-600 text-white rounded-md hover:bg-red-700 transition"
//             >
//               Stop Recording
//             </button>
//           )}
//         </div>
//       )}

//       {/* Preview + Actions */}
//       {recordedFile && previewUrl && (
//         <div className="mt-4 space-y-4">
//           <video
//             src={previewUrl}
//             controls
//             className="w-full rounded-lg border border-gray-200 max-h-72 bg-black"
//           />
//           <div className="flex gap-3">
//             <button
//               onClick={handleUpload}
//               disabled={isUploading}
//               className="px-4 py-2 text-sm bg-black text-white rounded-md hover:bg-gray-800 transition disabled:opacity-50"
//             >
//               {isUploading ? 'Uploading...' : 'Upload to Project'}
//             </button>
//             <button
//               onClick={discardRecording}
//               disabled={isUploading}
//               className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50 transition disabled:opacity-50"
//             >
//               Discard
//             </button>
//           </div>
//         </div>
//       )}

//       {error && <p className="text-sm text-red-600 mt-3">{error}</p>}
//     </div>
//   )
// }



'use client'

import { useState, useRef } from 'react'

type AspectPreset = '9:16' | '1:1' | '16:9'

interface ScreenRecorderProps {
  projectId: string
  onUpload: (file: File) => Promise<void>
}

const PRESETS: { id: AspectPreset; label: string; hint: string; ratio: number }[] = [
  { id: '9:16', label: '9:16 Vertical', hint: 'Reels / Shorts / TikTok', ratio: 9 / 16 },
  { id: '1:1', label: '1:1 Square', hint: 'Feeds / Carousels', ratio: 1 },
  { id: '16:9', label: '16:9 Landscape', hint: 'YouTube / Desktop', ratio: 16 / 9 },
]

export default function ScreenRecorder({ projectId, onUpload }: ScreenRecorderProps) {
  const [selectedPreset, setSelectedPreset] = useState<AspectPreset>('9:16')
  const [isRecording, setIsRecording] = useState(false)
  const [recordedFile, setRecordedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const rawStreamRef = useRef<MediaStream | null>(null)
  const liveVideoRef = useRef<HTMLVideoElement | null>(null)
  const liveCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const rafRef = useRef<number | null>(null)
  const timerRef = useRef<NodeJS.Timeout | null>(null)

  function cleanupStreams() {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    if (liveVideoRef.current) {
      liveVideoRef.current.pause()
      liveVideoRef.current.srcObject = null
    }
    if (rawStreamRef.current) {
      rawStreamRef.current.getTracks().forEach((track) => track.stop())
      rawStreamRef.current = null
    }
  }

  async function startRecording() {
    try {
      setError(null)
      setRecordedFile(null)
      setPreviewUrl(null)
      chunksRef.current = []

      const rawStream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 30 } },
        audio: true,
      })
      rawStreamRef.current = rawStream

      // Attach raw stream to visible live monitor video element so Chromium NEVER pauses decoding
      const videoEl = liveVideoRef.current!
      videoEl.srcObject = rawStream
      await new Promise<void>((resolve) => {
        if (videoEl.videoWidth > 0) resolve()
        else videoEl.onloadedmetadata = () => resolve()
      })
      await videoEl.play()

      let streamToRecord: MediaStream = rawStream

      if (selectedPreset !== '16:9') {
        const presetConfig = PRESETS.find((p) => p.id === selectedPreset)!
        const srcW = videoEl.videoWidth
        const srcH = videoEl.videoHeight

        let w = srcW
        let h = srcH
        if (srcW / srcH > presetConfig.ratio) {
          w = Math.round(srcH * presetConfig.ratio)
        } else {
          h = Math.round(srcW / presetConfig.ratio)
        }

        const cropWidth = w & ~1
        const cropHeight = h & ~1
        const offsetX = Math.round((srcW - cropWidth) / 2)
        const offsetY = Math.round((srcH - cropHeight) / 2)

        const canvas = liveCanvasRef.current!
        canvas.width = cropWidth
        canvas.height = cropHeight
        const ctx = canvas.getContext('2d')!

        const draw = () => {
          if (videoEl.readyState >= 2) {
            ctx.drawImage(
              videoEl,
              offsetX,
              offsetY,
              cropWidth,
              cropHeight,
              0,
              0,
              cropWidth,
              cropHeight
            )
          }
        }

        draw()
        // Both rAF (when visible) and setInterval (when window is behind another app)
        const rafLoop = () => {
          draw()
          rafRef.current = requestAnimationFrame(rafLoop)
        }
        rafRef.current = requestAnimationFrame(rafLoop)
        timerRef.current = setInterval(draw, 33)

        const canvasStream = canvas.captureStream(30)
        rawStream.getAudioTracks().forEach((track) => canvasStream.addTrack(track))
        streamToRecord = canvasStream
      }

      // Use standard webm mimeType fallback if vp9 has issues
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
        ? 'video/webm;codecs=vp8,opus'
        : 'video/webm'

      const mediaRecorder = new MediaRecorder(streamToRecord, { mimeType })
      mediaRecorderRef.current = mediaRecorder

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data)
        }
      }

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' })
        const safePreset = selectedPreset.replace(':', 'x')
        const file = new File(
          [blob],
          `screen-rec-${safePreset}-${Date.now()}.webm`,
          { type: 'video/webm' }
        )

        const url = URL.createObjectURL(blob)
        setPreviewUrl(url)
        setRecordedFile(file)
        setIsRecording(false)
        cleanupStreams()
      }

      rawStream.getVideoTracks()[0].onended = () => {
        if (mediaRecorder.state !== 'inactive') {
          mediaRecorder.stop()
        }
      }

      mediaRecorder.start(250)
      setIsRecording(true)
    } catch (err: any) {
      console.error(err)
      setError(err.message || 'Failed to start screen recording')
      setIsRecording(false)
      cleanupStreams()
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop()
    }
  }

  function discardRecording() {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl)
    }
    setPreviewUrl(null)
    setRecordedFile(null)
  }

  async function handleUpload() {
    if (!recordedFile) return
    try {
      setIsUploading(true)
      setError(null)
      await onUpload(recordedFile)
      discardRecording()
    } catch (err: any) {
      setError(err.message || 'Upload failed')
    } finally {
      setIsUploading(false)
    }
  }

  return (
    <div className="border border-gray-200 rounded-xl p-5 bg-white">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <h3 className="text-sm font-medium text-gray-800">Screen Recorder</h3>
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-700 font-medium">
            {selectedPreset} {selectedPreset !== '16:9' ? 'Center-Crop' : 'Full'}
          </span>
        </div>

        {isRecording && (
          <span className="flex items-center gap-1.5 text-xs text-red-600 font-medium">
            <span className="w-2 h-2 bg-red-600 rounded-full animate-pulse"></span>
            Capturing {selectedPreset}...
          </span>
        )}
      </div>

      {/* Live Monitor Elements (kept mounted & visible during capture so Chromium never throttles) */}
      <div className={isRecording ? 'mb-4 flex items-center gap-3 bg-gray-950 p-3 rounded-lg' : 'hidden'}>
        <video
          ref={liveVideoRef}
          muted
          playsInline
          className={selectedPreset === '16:9' ? 'max-h-36 rounded border border-gray-700' : 'w-24 h-14 object-cover rounded border border-gray-700 opacity-60'}
        />
        <canvas
          ref={liveCanvasRef}
          className={selectedPreset !== '16:9' ? 'max-h-36 rounded border border-emerald-500/60' : 'hidden'}
        />
        <span className="text-[11px] text-gray-400">
          Live capture feed active
        </span>
      </div>

      {/* Preset Selector */}
      {!isRecording && !recordedFile && (
        <div className="mb-4">
          <label className="block text-xs text-gray-500 mb-2">
            Select Capture Format
          </label>
          <div className="grid grid-cols-3 gap-2">
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setSelectedPreset(preset.id)}
                className={`text-left p-2.5 rounded-lg border text-xs transition ${
                  selectedPreset === preset.id
                    ? 'border-black bg-gray-50 font-medium text-gray-900'
                    : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                }`}
              >
                <div>{preset.label}</div>
                <div className="text-[11px] text-gray-400 font-normal mt-0.5">
                  {preset.hint}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Recording Controls */}
      {!recordedFile && (
        <div className="flex gap-3">
          {!isRecording ? (
            <button
              onClick={startRecording}
              className="px-4 py-2 text-sm bg-black text-white rounded-md hover:bg-gray-800 transition"
            >
              Start Recording ({selectedPreset})
            </button>
          ) : (
            <button
              onClick={stopRecording}
              className="px-4 py-2 text-sm bg-red-600 text-white rounded-md hover:bg-red-700 transition"
            >
              Stop Recording
            </button>
          )}
        </div>
      )}

      {/* Preview + Actions */}
      {recordedFile && previewUrl && (
        <div className="mt-4 space-y-4">
          <video
            src={previewUrl}
            controls
            className="w-full rounded-lg border border-gray-200 max-h-72 bg-black"
          />
          <div className="flex gap-3">
            <button
              onClick={handleUpload}
              disabled={isUploading}
              className="px-4 py-2 text-sm bg-black text-white rounded-md hover:bg-gray-800 transition disabled:opacity-50"
            >
              {isUploading ? 'Uploading...' : 'Upload to Project'}
            </button>
            <button
              onClick={discardRecording}
              disabled={isUploading}
              className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50 transition disabled:opacity-50"
            >
              Discard
            </button>
          </div>
        </div>
      )}

      {error && <p className="text-sm text-red-600 mt-3">{error}</p>}
    </div>
  )
}