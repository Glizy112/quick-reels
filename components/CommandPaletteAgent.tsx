// 'use client'

// import { useState, useEffect, useRef } from 'react'
// import type { AgentActionResponse } from '@/app/api/agent/route'

// export interface AgentAsset {
//   id: string
//   name: string
//   file_type: string
//   signedUrl: string | null
// }

// interface CommandPaletteAgentProps {
//   projectTitle: string
//   assets: AgentAsset[]
//   onSaveExtractedFrame: (file: File) => Promise<void>
//   onOpenStudio: (asset: AgentAsset) => void
//   onAddToSequence: (asset: AgentAsset) => void
//   onTriggerRecorder: (preset: '9:16' | '1:1' | '16:9') => void
// }

// const QUICK_PROMPTS = [
//   'Extract frame at 0:02 from latest video',
//   'Open latest asset in Studio to blur',
//   'Start a 9:16 screen recording',
//   'Add latest asset to sequence',
// ]

// export default function CommandPaletteAgent({
//   projectTitle,
//   assets,
//   onSaveExtractedFrame,
//   onOpenStudio,
//   onAddToSequence,
//   onTriggerRecorder,
// }: CommandPaletteAgentProps) {
//   const [isOpen, setIsOpen] = useState(false)
//   const [prompt, setPrompt] = useState('')
//   const [isRunning, setIsRunning] = useState(false)
//   const [feedback, setFeedback] = useState<string | null>(null)
//   const inputRef = useRef<HTMLInputElement | null>(null)

//   // Global Cmd+K / Ctrl+K shortcut listener
//   useEffect(() => {
//     function handleKeyDown(e: KeyboardEvent) {
//       if ((e.altKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
//         e.preventDefault()
//         setIsOpen((prev) => !prev)
//       } else if (e.key === 'Escape') {
//         setIsOpen(false)
//       }
//     }
//     window.addEventListener('keydown', handleKeyDown)
//     return () => window.removeEventListener('keydown', handleKeyDown)
//   }, [])

//   // Auto-focus input when opened
//   useEffect(() => {
//     if (isOpen) {
//       setFeedback(null)
//       setTimeout(() => inputRef.current?.focus(), 50)
//     }
//   }, [isOpen])

//   // Extracts a clean PNG still from a video asset at timestampSec
//   async function extractFrameFromVideo(asset: AgentAsset, timestampSec: number) {
//     if (!asset.signedUrl) throw new Error('Video URL unavailable')

//     const video = document.createElement('video')
//     video.crossOrigin = 'anonymous'
//     video.src = asset.signedUrl
//     video.muted = true
//     video.playsInline = true

//     await new Promise<void>((resolve, reject) => {
//       video.onloadedmetadata = () => resolve()
//       video.onerror = () => reject(new Error('Failed to load video for frame extraction'))
//     })

//     const clampedTime = Math.min(
//       Math.max(0, timestampSec),
//       Math.max(0, (video.duration || 1) - 0.1)
//     )
//     video.currentTime = clampedTime

//     await new Promise<void>((resolve) => {
//       video.onseeked = () => resolve()
//     })

//     const canvas = document.createElement('canvas')
//     canvas.width = video.videoWidth
//     canvas.height = video.videoHeight
//     const ctx = canvas.getContext('2d')!
//     ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

//     const blob = await new Promise<Blob | null>((resolve) =>
//       canvas.toBlob(resolve, 'image/png')
//     )
//     if (!blob) throw new Error('Failed to encode extracted frame')

//     const cleanName = asset.name.replace(/\.[^/.]+$/, '')
//     const timeLabel = `${Math.floor(clampedTime)}s`
//     const file = new File([blob], `${cleanName}-frame-${timeLabel}-${Date.now()}.png`, {
//       type: 'image/png',
//     })

//     await onSaveExtractedFrame(file)
//   }

//   async function runCommand(commandText: string) {
//     const trimmed = commandText.trim()
//     if (!trimmed || isRunning) return

//     try {
//       setIsRunning(true)
//       setFeedback('Thinking...')

//       const res = await fetch('/api/agent', {
//         method: 'POST',
//         headers: { 'Content-Type': 'application/json' },
//         body: JSON.stringify({
//           prompt: trimmed,
//           projectTitle,
//           assets: assets.map((a) => ({
//             id: a.id,
//             name: a.name,
//             file_type: a.file_type,
//           })),
//         }),
//       })

//       const data: AgentActionResponse = await res.json()
//       if (!res.ok) throw new Error((data as any).error || 'Agent failed')

//       setFeedback(data.reply)

//       if (data.action === 'extract_frame') {
//         const target =
//           assets.find((a) => a.id === data.assetId) ||
//           assets.find((a) => a.file_type.startsWith('video/'))
//         if (!target) throw new Error('No video found in project')

//         await extractFrameFromVideo(target, data.timestampSec || 0)
//         setFeedback(`✓ Saved frame at ${data.timestampSec || 0}s to Asset Board`)
//         setPrompt('')
//         setTimeout(() => setIsOpen(false), 900)
//       } else if (data.action === 'open_studio') {
//         const target = assets.find((a) => a.id === data.assetId) || assets[0]
//         if (target) {
//           setPrompt('')
//           setIsOpen(false)
//           onOpenStudio(target)
//         }
//       } else if (data.action === 'add_to_sequence') {
//         const target = assets.find((a) => a.id === data.assetId) || assets[0]
//         if (target) {
//           onAddToSequence(target)
//           setFeedback(`✓ Added "${target.name}" to Short Structure`)
//           setPrompt('')
//           setTimeout(() => setIsOpen(false), 800)
//         }
//       } else if (data.action === 'trigger_recorder') {
//         setPrompt('')
//         setIsOpen(false)
//         onTriggerRecorder(data.preset || '9:16')
//       }
//     } catch (err: any) {
//       setFeedback(err.message || 'Could not complete action')
//     } finally {
//       setIsRunning(false)
//     }
//   }

//   return (
//     <>
//       {/* Subtle Shortcut Pill Trigger (No sidebar clutter) */}
//       <button
//         type="button"
//         onClick={() => setIsOpen(true)}
//         className="inline-flex items-center gap-2 px-3 py-1.5 text-xs text-gray-600 bg-white border border-gray-200 hover:border-gray-400 rounded-lg shadow-xs transition"
//       >
//         <span>Ask Agent...</span>
//         <kbd className="text-[10px] font-mono bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded">
//           Alt K
//         </kbd>
//       </button>

//       {/* Floating Command Palette Modal */}
//       {isOpen && (
//         <div
//           className="fixed inset-0 bg-black/40 backdrop-blur-[1px] flex items-start justify-center pt-24 z-50 p-4"
//           onClick={() => !isRunning && setIsOpen(false)}
//         >
//           <div
//             className="bg-white border border-gray-200 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden"
//             onClick={(e) => e.stopPropagation()}
//           >
//             <form
//               onSubmit={(e) => {
//                 e.preventDefault()
//                 runCommand(prompt)
//               }}
//               className="flex items-center border-b border-gray-100 px-4 py-3.5"
//             >
//               <span className="text-gray-400 text-sm mr-3">✦</span>
//               <input
//                 ref={inputRef}
//                 type="text"
//                 value={prompt}
//                 disabled={isRunning}
//                 onChange={(e) => setPrompt(e.target.value)}
//                 placeholder="Tell your workspace agent what to do..."
//                 className="w-full text-sm text-gray-900 placeholder-gray-400 focus:outline-none"
//               />
//               <button
//                 type="submit"
//                 disabled={isRunning || !prompt.trim()}
//                 className="ml-2 px-3 py-1 text-xs bg-black text-white rounded-md disabled:opacity-30"
//               >
//                 Run
//               </button>
//             </form>

//             {/* Status / Feedback */}
//             {feedback && (
//               <div className="px-4 py-2.5 bg-gray-50 border-b border-gray-100 text-xs text-gray-700">
//                 {feedback}
//               </div>
//             )}

//             {/* Quick Action Suggestions */}
//             <div className="p-3">
//               <p className="text-[11px] font-medium text-gray-400 px-2 mb-1.5">
//                 Project-Aware Quick Commands ({assets.length} assets loaded)
//               </p>
//               <div className="space-y-1">
//                 {QUICK_PROMPTS.map((suggestion) => (
//                   <button
//                     key={suggestion}
//                     type="button"
//                     disabled={isRunning}
//                     onClick={() => {
//                       setPrompt(suggestion)
//                       runCommand(suggestion)
//                     }}
//                     className="w-full text-left px-3 py-2 text-xs text-gray-700 hover:bg-gray-100 rounded-lg transition flex items-center justify-between"
//                   >
//                     <span>{suggestion}</span>
//                     <span className="text-[10px] text-gray-400">↵</span>
//                   </button>
//                 ))}
//               </div>
//             </div>
//           </div>
//         </div>
//       )}
//     </>
//   )
// }


// 'use client'

// import { useState, useEffect } from 'react'
// import type { AgentActionStep, AgentPlanResponse } from '@/app/api/agent/route'
// import type { AssetItem } from './AssetBoard'
// import type { StudioTab } from './AssetStudioModal'

// interface CommandPaletteAgentProps {
//   projectTitle: string
//   assets: AssetItem[]
//   onSaveExtractedFrame: (file: File) => Promise<void>
//   onOpenStudioWithPreset: (
//     asset: AssetItem,
//     options?: {
//       activeTab?: StudioTab
//       preset?: Record<string, any>
//     }
//   ) => void
//   onAddToSequence: (asset: AssetItem, durationSec?: number) => void
//   onOpenIntroOutro: (role: 'Intro' | 'Outro') => void
//   onTriggerRecorder: () => void
// }

// const EXAMPLE_COMMANDS = [
//   'Crop my recording to 9:16, zoom in 1.25x, and blur the top header',
//   'Zoom out my video to 0.8x with blur fill and add it to the sequence',
//   'Extract a frame at 3 seconds from my recording',
//   'Create a 9:16 Intro card for this project',
// ]

// export default function CommandPaletteAgent({
//   projectTitle,
//   assets,
//   onSaveExtractedFrame,
//   onOpenStudioWithPreset,
//   onAddToSequence,
//   onOpenIntroOutro,
//   onTriggerRecorder,
// }: CommandPaletteAgentProps) {
//   const [isOpen, setIsOpen] = useState(false)
//   const [prompt, setPrompt] = useState('')
//   const [isRunning, setIsRunning] = useState(false)
//   const [statusLog, setStatusLog] = useState<string[]>([])
//   const [error, setError] = useState<string | null>(null)

//   // Global Cmd+K / Ctrl+K shortcut
//   useEffect(() => {
//     function handleKeyDown(e: KeyboardEvent) {
//       if (e.altKey && e.key.toLowerCase() === 'k') {
//         e.preventDefault()
//         setIsOpen((prev) => !prev)
//       }
//       if (e.key === 'Escape' && isOpen && !isRunning) {
//         setIsOpen(false)
//       }
//     }
//     window.addEventListener('keydown', handleKeyDown)
//     return () => window.removeEventListener('keydown', handleKeyDown)
//   }, [isOpen, isRunning])

//   async function extractVideoFrame(asset: AssetItem, timestampSec: number) {
//     if (!asset.signedUrl) throw new Error(`Missing URL for ${asset.name}`)

//     const video = document.createElement('video')
//     video.crossOrigin = 'anonymous'
//     video.src = asset.signedUrl
//     video.muted = true
//     video.playsInline = true

//     await new Promise<void>((resolve, reject) => {
//       video.onloadedmetadata = () => resolve()
//       video.onerror = () => reject(new Error('Failed to load video for frame extraction'))
//     })

//     const safeTime = Math.min(
//       Math.max(0, timestampSec),
//       Math.max(0, (video.duration || 1) - 0.05)
//     )
//     video.currentTime = safeTime

//     await new Promise<void>((resolve) => {
//       video.onseeked = () => resolve()
//     })

//     const canvas = document.createElement('canvas')
//     canvas.width = video.videoWidth || 1080
//     canvas.height = video.videoHeight || 1920
//     const ctx = canvas.getContext('2d')!
//     ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

//     const blob = await new Promise<Blob | null>((resolve) =>
//       canvas.toBlob(resolve, 'image/png')
//     )
//     if (!blob) throw new Error('Could not encode extracted frame')

//     const baseName = asset.name.replace(/\.[^/.]+$/, '')
//     const frameFile = new File(
//       [blob],
//       `${baseName}-frame-${Math.round(safeTime)}s-${Date.now()}.png`,
//       { type: 'image/png' }
//     )
//     await onSaveExtractedFrame(frameFile)
//   }

//   async function executeStep(step: AgentActionStep, index: number, total: number) {
//     const prefix = `[${index + 1}/${total}]`

//     if (step.type === 'open_recorder') {
//       setStatusLog((prev) => [...prev, `${prefix} Focusing Screen Recorder...`])
//       onTriggerRecorder()
//       return
//     }

//     if (step.type === 'generate_intro_outro') {
//       setStatusLog((prev) => [
//         ...prev,
//         `${prefix} Opening ${step.role} Card Generator...`,
//       ])
//       onOpenIntroOutro(step.role || 'Intro')
//       return
//     }

//     const targetAsset = assets.find((a) => a.id === step.assetId)
//     if (!targetAsset) {
//       throw new Error(`Could not find target asset for step ${index + 1}`)
//     }

//     if (step.type === 'extract_frame') {
//       setStatusLog((prev) => [
//         ...prev,
//         `${prefix} Extracting frame at ${step.timestampSec}s from "${targetAsset.name}"...`,
//       ])
//       await extractVideoFrame(targetAsset, step.timestampSec || 1)
//       return
//     }

//     if (step.type === 'add_to_sequence') {
//       setStatusLog((prev) => [
//         ...prev,
//         `${prefix} Adding "${targetAsset.name}" to Short Structure...`,
//       ])
//       onAddToSequence(targetAsset, step.durationSec)
//       return
//     }

//     if (step.type === 'stage_studio_edits') {
//       const editsDesc = Object.keys(step.preset || {}).join(', ') || 'edits'
//       setStatusLog((prev) => [
//         ...prev,
//         `${prefix} Staging (${editsDesc}) on "${targetAsset.name}" in Asset Studio...`,
//       ])
//       onOpenStudioWithPreset(targetAsset, {
//         activeTab: step.activeTab || 'crop',
//         preset: step.preset,
//       })
//     }
//   }

//   async function handleRunCommand(e?: React.FormEvent, overridePrompt?: string) {
//     if (e) e.preventDefault()
//     const query = (overridePrompt ?? prompt).trim()
//     if (!query || isRunning) return

//     try {
//       setIsRunning(true)
//       setError(null)
//       setStatusLog(['Planning multi-step action...'])

//       const res = await fetch('/api/agent', {
//         method: 'POST',
//         headers: { 'Content-Type': 'application/json' },
//         body: JSON.stringify({
//           prompt: query,
//           projectTitle,
//           assets: assets.map((a) => ({
//             id: a.id,
//             name: a.name,
//             file_type: a.file_type,
//             tag: a.tag || 'None',
//           })),
//         }),
//       })

//       const data: AgentPlanResponse & { error?: string } = await res.json()
//       if (!res.ok) throw new Error(data.error || 'Agent request failed')

//       if (!data.steps || data.steps.length === 0) {
//         setStatusLog([data.summary || 'No executable steps matched that request.'])
//         return
//       }

//       setStatusLog([data.summary])

//       for (let i = 0; i < data.steps.length; i++) {
//         await executeStep(data.steps[i], i, data.steps.length)
//       }

//       setPrompt('')
//       setTimeout(() => {
//         setIsOpen(false)
//         setStatusLog([])
//       }, 900)
//     } catch (err: any) {
//       console.error(err)
//       setError(err.message || 'Command failed')
//     } finally {
//       setIsRunning(false)
//     }
//   }

//   return (
//     <>
//       <button
//         type="button"
//         onClick={() => setIsOpen(true)}
//         className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium bg-gray-900 text-white rounded-lg hover:bg-black transition shadow-xs"
//       >
//         <span>✦ Ask Agent</span>
//         <kbd className="text-[10px] bg-white/15 px-1.5 py-0.5 rounded">⌘K</kbd>
//       </button>

//       {isOpen && (
//         <div
//           onClick={() => !isRunning && setIsOpen(false)}
//           className="fixed inset-0 bg-black/60 flex items-start justify-center z-50 pt-24 p-4"
//         >
//           <div
//             onClick={(e) => e.stopPropagation()}
//             className="bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-gray-200 overflow-hidden"
//           >
//             <form onSubmit={handleRunCommand} className="p-4 border-b border-gray-100">
//               <div className="flex items-center gap-2">
//                 <span className="text-sm text-indigo-600 font-semibold">✦</span>
//                 <input
//                   type="text"
//                   autoFocus
//                   disabled={isRunning}
//                   value={prompt}
//                   onChange={(e) => setPrompt(e.target.value)}
//                   placeholder="Chain edits: e.g., Crop recording to 9:16, zoom 1.2x & blur top bar..."
//                   className="w-full text-sm text-gray-900 placeholder-gray-400 focus:outline-none"
//                 />
//                 <button
//                   type="submit"
//                   disabled={isRunning || !prompt.trim()}
//                   className="px-3 py-1.5 text-xs font-medium bg-black text-white rounded-lg hover:bg-gray-800 disabled:opacity-40 shrink-0"
//                 >
//                   {isRunning ? 'Running...' : 'Run'}
//                 </button>
//               </div>
//             </form>

//             {/* Live Multi-Step Execution Log */}
//             {statusLog.length > 0 && (
//               <div className="px-4 py-3 bg-indigo-50/70 border-b border-indigo-100 space-y-1">
//                 {statusLog.map((line, i) => (
//                   <p key={i} className="text-xs text-indigo-950">
//                     {line}
//                   </p>
//                 ))}
//               </div>
//             )}

//             {error && (
//               <div className="px-4 py-2.5 bg-red-50 border-b border-red-100 text-xs text-red-700">
//                 {error}
//               </div>
//             )}

//             {/* Quick Multi-Chain Presets */}
//             <div className="p-4 bg-gray-50/70 space-y-2">
//               <p className="text-[11px] font-medium text-gray-400 uppercase tracking-wider">
//                 Try Multi-Step Workflows
//               </p>
//               <div className="flex flex-col gap-1.5">
//                 {EXAMPLE_COMMANDS.map((cmd) => (
//                   <button
//                     key={cmd}
//                     type="button"
//                     disabled={isRunning}
//                     onClick={() => {
//                       setPrompt(cmd)
//                       handleRunCommand(undefined, cmd)
//                     }}
//                     className="text-left text-xs text-gray-700 hover:text-black bg-white hover:bg-gray-100 border border-gray-200 rounded-lg px-3 py-2 transition"
//                   >
//                     {cmd}
//                   </button>
//                 ))}
//               </div>
//             </div>
//           </div>
//         </div>
//       )}
//     </>
//   )
// }


// 'use client'

// import { useState, useEffect } from 'react'
// import type { AgentActionStep, AgentPlanResponse } from '@/app/api/agent/route'
// import type { AssetItem } from './AssetBoard'
// import type { StudioTab } from './AssetStudioModal'
// import { renderEditedAssetHeadless } from '@/lib/headlessStudioExecutor'

// interface CommandPaletteAgentProps {
//   projectTitle: string
//   assets: AssetItem[]
//   onSaveProcessedAsset: (file: File) => Promise<AssetItem | null>
//   onOpenStudioWithPreset: (
//     asset: AssetItem,
//     options?: {
//       activeTab?: StudioTab
//       preset?: Record<string, any>
//     }
//   ) => void
//   onAddToSequence: (asset: AssetItem, durationSec?: number) => void
//   onOpenIntroOutro: (role: 'Intro' | 'Outro') => void
//   onTriggerRecorder: () => void
// }

// const EXAMPLE_COMMANDS = [
//   'Crop my recording to 9:16, zoom in 1.25x, and blur the top header',
//   'Zoom out my video to 0.8x with blur fill and add it to the sequence',
//   'Extract a frame at 3 seconds from my recording',
//   'Create a 9:16 Intro card for this project',
// ]

// export default function CommandPaletteAgent({
//   projectTitle,
//   assets,
//   onSaveProcessedAsset,
//   onOpenStudioWithPreset,
//   onAddToSequence,
//   onOpenIntroOutro,
//   onTriggerRecorder,
// }: CommandPaletteAgentProps) {
//   const [isOpen, setIsOpen] = useState(false)
//   const [prompt, setPrompt] = useState('')
//   const [isRunning, setIsRunning] = useState(false)
//   const [statusLog, setStatusLog] = useState<string[]>([])
//   const [error, setError] = useState<string | null>(null)

//   // Global Cmd+K / Ctrl+K shortcut
//   useEffect(() => {
//     function handleKeyDown(e: KeyboardEvent) {
//       if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
//         e.preventDefault()
//         setIsOpen((prev) => !prev)
//       }
//       if (e.key === 'Escape' && isOpen && !isRunning) {
//         setIsOpen(false)
//       }
//     }
//     window.addEventListener('keydown', handleKeyDown)
//     return () => window.removeEventListener('keydown', handleKeyDown)
//   }, [isOpen, isRunning])

//   async function extractVideoFrame(
//     asset: AssetItem,
//     timestampSec: number
//   ): Promise<AssetItem | null> {
//     if (!asset.signedUrl) throw new Error(`Missing URL for ${asset.name}`)

//     const video = document.createElement('video')
//     video.crossOrigin = 'anonymous'
//     video.src = asset.signedUrl
//     video.muted = true
//     video.playsInline = true

//     await new Promise<void>((resolve, reject) => {
//       video.onloadedmetadata = () => resolve()
//       video.onerror = () =>
//         reject(new Error('Failed to load video for frame extraction'))
//     })

//     const safeTime = Math.min(
//       Math.max(0, timestampSec),
//       Math.max(0, (video.duration || 1) - 0.05)
//     )
//     video.currentTime = safeTime

//     await new Promise<void>((resolve) => {
//       video.onseeked = () => resolve()
//     })

//     const canvas = document.createElement('canvas')
//     canvas.width = video.videoWidth || 1080
//     canvas.height = video.videoHeight || 1920
//     const ctx = canvas.getContext('2d')!
//     ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

//     const blob = await new Promise<Blob | null>((resolve) =>
//       canvas.toBlob(resolve, 'image/png')
//     )
//     if (!blob) throw new Error('Could not encode extracted frame')

//     const baseName = asset.name.replace(/\.[^/.]+$/, '')
//     const frameFile = new File(
//       [blob],
//       `${baseName}-frame-${Math.round(safeTime)}s-${Date.now()}.png`,
//       { type: 'image/png' }
//     )
//     return await onSaveProcessedAsset(frameFile)
//   }

//   async function executeStep(
//     step: AgentActionStep,
//     index: number,
//     total: number,
//     lastProducedAsset: AssetItem | null
//   ): Promise<AssetItem | null> {
//     const prefix = `[${index + 1}/${total}]`

//     if (step.type === 'open_recorder') {
//       setStatusLog((prev) => [...prev, `${prefix} Focusing Screen Recorder...`])
//       onTriggerRecorder()
//       return lastProducedAsset
//     }

//     if (step.type === 'generate_intro_outro') {
//       setStatusLog((prev) => [
//         ...prev,
//         `${prefix} Opening ${step.role} Card Generator...`,
//       ])
//       onOpenIntroOutro(step.role || 'Intro')
//       return lastProducedAsset
//     }

//     if (assets.length === 0) {
//       throw new Error('Your Asset Board is empty — upload or record an asset first.')
//     }

//     const targetAsset =
//       assets.find((a) => a.id === step.assetId) ||
//       (step.assetName
//         ? assets.find(
//             (a) => a.name.toLowerCase() === step.assetName!.toLowerCase()
//           )
//         : undefined) ||
//       (step.mediaType === 'video'
//         ? assets.find((a) => a.file_type.startsWith('video/'))
//         : step.mediaType === 'image'
//         ? assets.find((a) => a.file_type.startsWith('image/'))
//         : assets[0])

//     if (!targetAsset) {
//       throw new Error(
//         step.mediaType === 'video'
//           ? 'No video asset found on your Asset Board.'
//           : 'Could not find a matching asset on your Asset Board.'
//       )
//     }

//     if (step.type === 'extract_frame') {
//       setStatusLog((prev) => [
//         ...prev,
//         `${prefix} Extracting frame at ${step.timestampSec}s from "${targetAsset.name}"...`,
//       ])
//       return await extractVideoFrame(targetAsset, step.timestampSec || 1)
//     }

//     if (step.type === 'stage_studio_edits') {
//       if ((step as any).mode === 'preview') {
//         setStatusLog((prev) => [
//           ...prev,
//           `${prefix} Opening "${targetAsset.name}" in Asset Studio for preview...`,
//         ])
//         onOpenStudioWithPreset(targetAsset, {
//           activeTab: step.activeTab || 'crop',
//           preset: step.preset,
//         })
//         return lastProducedAsset
//       }

//       // Autonomous headless execution
//       if (!targetAsset.signedUrl) {
//         throw new Error(`Missing media URL for "${targetAsset.name}"`)
//       }

//       const p = step.preset || {}
//       const subActions: string[] = []
//       if (p.cropAspect && p.cropAspect !== 'free') subActions.push(`Crop ${p.cropAspect}`)
//       if (p.zoomScale && p.zoomScale !== 1) subActions.push(`Zoom ${p.zoomScale}×`)
//       if (p.blurIntensity && p.blurIntensity > 0) {
//         subActions.push(`Blur (${p.blurMode || 'region'})`)
//       }
//       if (p.brightness || p.contrast || p.vignette) subActions.push('Color/Vignette')
//       if (p.volumeGain !== undefined && p.volumeGain !== 1) {
//         subActions.push(`Audio ${Math.round(p.volumeGain * 100)}%`)
//       }

//       setStatusLog((prev) => [
//         ...prev,
//         `${prefix} Executing ${subActions.join(' → ') || 'edits'} on "${targetAsset.name}"...`,
//       ])

//       const editedFile = await renderEditedAssetHeadless({
//         assetName: targetAsset.name,
//         fileType: targetAsset.file_type,
//         signedUrl: targetAsset.signedUrl,
//         preset: p,
//         onProgress: (progressMsg) => {
//           setStatusLog((prev) => {
//             const copy = [...prev]
//             copy[copy.length - 1] = `${prefix} ${progressMsg}`
//             return copy
//           })
//         },
//       })

//       setStatusLog((prev) => [
//         ...prev,
//         `${prefix} Saving "${editedFile.name}" to Asset Board...`,
//       ])
//       return await onSaveProcessedAsset(editedFile)
//     }

//     if (step.type === 'add_to_sequence') {
//       const assetToQueue =
//         lastProducedAsset && lastProducedAsset.id !== targetAsset.id
//           ? lastProducedAsset
//           : targetAsset

//       setStatusLog((prev) => [
//         ...prev,
//         `${prefix} Adding "${assetToQueue.name}" to Short Structure...`,
//       ])
//       onAddToSequence(assetToQueue, step.durationSec)
//       return lastProducedAsset
//     }

//     return lastProducedAsset
//   }

//   async function handleRunCommand(e?: React.FormEvent, overridePrompt?: string) {
//     if (e) e.preventDefault()
//     const query = (overridePrompt ?? prompt).trim()
//     if (!query || isRunning) return

//     try {
//       setIsRunning(true)
//       setError(null)
//       setStatusLog(['Planning multi-step action...'])

//       const res = await fetch('/api/agent', {
//         method: 'POST',
//         headers: { 'Content-Type': 'application/json' },
//         body: JSON.stringify({
//           prompt: query,
//           projectTitle,
//           assets: assets.map((a) => ({
//             id: a.id,
//             name: a.name,
//             file_type: a.file_type,
//             tag: a.tag || 'None',
//           })),
//         }),
//       })

//       const data: AgentPlanResponse & { error?: string } = await res.json()
//       if (!res.ok) throw new Error(data.error || 'Agent request failed')

//       if (!data.steps || data.steps.length === 0) {
//         setStatusLog([data.summary || 'No executable steps matched that request.'])
//         return
//       }

//       setStatusLog([data.summary])

//       let lastProducedAsset: AssetItem | null = null
//       for (let i = 0; i < data.steps.length; i++) {
//         lastProducedAsset = await executeStep(
//           data.steps[i],
//           i,
//           data.steps.length,
//           lastProducedAsset
//         )
//       }

//       setPrompt('')
//       setTimeout(() => {
//         setIsOpen(false)
//         setStatusLog([])
//       }, 900)
//     } catch (err: any) {
//       console.error(err)
//       setError(err.message || 'Command failed')
//     } finally {
//       setIsRunning(false)
//     }
//   }

//   return (
//     <>
//       <button
//         type="button"
//         onClick={() => setIsOpen(true)}
//         className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium bg-gray-900 text-white rounded-lg hover:bg-black transition shadow-xs"
//       >
//         <span>✦ Ask Agent</span>
//         <kbd className="text-[10px] bg-white/15 px-1.5 py-0.5 rounded">⌘K</kbd>
//       </button>

//       {isOpen && (
//         <div
//           onClick={() => !isRunning && setIsOpen(false)}
//           className="fixed inset-0 bg-black/60 flex items-start justify-center z-50 pt-24 p-4"
//         >
//           <div
//             onClick={(e) => e.stopPropagation()}
//             className="bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-gray-200 overflow-hidden"
//           >
//             <form onSubmit={handleRunCommand} className="p-4 border-b border-gray-100">
//               <div className="flex items-center gap-2">
//                 <span className="text-sm text-indigo-600 font-semibold">✦</span>
//                 <input
//                   type="text"
//                   autoFocus
//                   disabled={isRunning}
//                   value={prompt}
//                   onChange={(e) => setPrompt(e.target.value)}
//                   placeholder="Chain edits: e.g., Crop recording to 9:16, zoom 1.2x & blur top bar..."
//                   className="w-full text-sm text-gray-900 placeholder-gray-400 focus:outline-none"
//                 />
//                 <button
//                   type="submit"
//                   disabled={isRunning || !prompt.trim()}
//                   className="px-3 py-1.5 text-xs font-medium bg-black text-white rounded-lg hover:bg-gray-800 disabled:opacity-40 shrink-0"
//                 >
//                   {isRunning ? 'Running...' : 'Run'}
//                 </button>
//               </div>
//             </form>

//             {statusLog.length > 0 && (
//               <div className="px-4 py-3 bg-indigo-50/70 border-b border-indigo-100 space-y-1">
//                 {statusLog.map((line, i) => (
//                   <p key={i} className="text-xs text-indigo-950">
//                     {line}
//                   </p>
//                 ))}
//               </div>
//             )}

//             {error && (
//               <div className="px-4 py-2.5 bg-red-50 border-b border-red-100 text-xs text-red-700">
//                 {error}
//               </div>
//             )}

//             <div className="p-4 bg-gray-50/70 space-y-2">
//               <p className="text-[11px] font-medium text-gray-400 uppercase tracking-wider">
//                 Try Multi-Step Workflows
//               </p>
//               <div className="flex flex-col gap-1.5">
//                 {EXAMPLE_COMMANDS.map((cmd) => (
//                   <button
//                     key={cmd}
//                     type="button"
//                     disabled={isRunning}
//                     onClick={() => {
//                       setPrompt(cmd)
//                       handleRunCommand(undefined, cmd)
//                     }}
//                     className="text-left text-xs text-gray-700 hover:text-black bg-white hover:bg-gray-100 border border-gray-200 rounded-lg px-3 py-2 transition"
//                   >
//                     {cmd}
//                   </button>
//                 ))}
//               </div>
//             </div>
//           </div>
//         </div>
//       )}
//     </>
//   )
// }


'use client'

import { useState, useEffect } from 'react'
import type {
  AgentPlanResponse,
  SkippedFeature,
  StudioAtomicStep,
} from '@/app/api/agent/route'
import type { AssetItem } from './AssetBoard'

interface CommandPaletteAgentProps {
  projectTitle: string
  assets: AssetItem[]
  onSaveProcessedAsset: (file: File) => Promise<AssetItem | null>
  onRunStudioAgentSteps: (asset: AssetItem, steps: StudioAtomicStep[]) => void
  onAddToSequence: (asset: AssetItem, durationSec?: number) => void
  onOpenIntroOutro: (role: 'Intro' | 'Outro') => void
  onTriggerRecorder: () => void
}

const EXAMPLE_COMMANDS = [
  'Crop my recording to 9:16, zoom in 1.2x, and blur the top header',
  'Crop my video to 9:16, add auto-captions, and blur the whole frame',
  'Extract a frame at 3 seconds from my recording',
  'Create a 9:16 Intro card for this project',
]

export default function CommandPaletteAgent({
  projectTitle,
  assets,
  onSaveProcessedAsset,
  onRunStudioAgentSteps,
  onAddToSequence,
  onOpenIntroOutro,
  onTriggerRecorder,
}: CommandPaletteAgentProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [prompt, setPrompt] = useState('')
  const [isRunning, setIsRunning] = useState(false)
  const [statusLog, setStatusLog] = useState<string[]>([])
  const [skippedList, setSkippedList] = useState<SkippedFeature[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setIsOpen((prev) => !prev)
      }
      if (e.key === 'Escape' && isOpen && !isRunning) {
        setIsOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, isRunning])

  async function extractVideoFrame(asset: AssetItem, timestampSec: number) {
    if (!asset.signedUrl) throw new Error(`Missing URL for ${asset.name}`)

    const video = document.createElement('video')
    video.crossOrigin = 'anonymous'
    video.src = asset.signedUrl
    video.muted = true
    video.playsInline = true

    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve()
      video.onerror = () => reject(new Error('Failed to load video'))
    })

    const safeTime = Math.min(
      Math.max(0, timestampSec),
      Math.max(0, (video.duration || 1) - 0.05)
    )
    video.currentTime = safeTime

    await new Promise<void>((resolve) => {
      video.onseeked = () => resolve()
    })

    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth || 1080
    canvas.height = video.videoHeight || 1920
    canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height)

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/png')
    )
    if (!blob) throw new Error('Could not encode frame')

    const baseName = asset.name.replace(/\.[^/.]+$/, '')
    const frameFile = new File(
      [blob],
      `${baseName}-frame-${Math.round(safeTime)}s-${Date.now()}.png`,
      { type: 'image/png' }
    )
    await onSaveProcessedAsset(frameFile)
  }

  async function handleRunCommand(e?: React.FormEvent, overridePrompt?: string) {
    if (e) e.preventDefault()
    const query = (overridePrompt ?? prompt).trim()
    if (!query || isRunning) return

    try {
      setIsRunning(true)
      setError(null)
      setSkippedList([])
      setStatusLog(['Analyzing prompt & compiling function plan...'])

      const res = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: query,
          projectTitle,
          assets: assets.map((a) => ({
            id: a.id,
            name: a.name,
            file_type: a.file_type,
            tag: a.tag || 'None',
          })),
        }),
      })

      const plan: AgentPlanResponse & { error?: string } = await res.json()
      if (!res.ok) throw new Error(plan.error || 'Agent request failed')

      setSkippedList(plan.skipped || [])
      setStatusLog([plan.summary])

      if (!plan.steps || plan.steps.length === 0) {
        return
      }

      // Give user 1.4s to read any skipped-feature warning before executing supported steps
      if (plan.skipped && plan.skipped.length > 0) {
        await new Promise((r) => setTimeout(r, 2800))
      }

      const targetAsset =
        assets.find((a) => a.id === plan.targetAssetId) ||
        (plan.targetAssetName
          ? assets.find(
              (a) => a.name.toLowerCase() === plan.targetAssetName.toLowerCase()
            )
          : undefined) ||
        (plan.mediaType === 'video'
          ? assets.find((a) => a.file_type.startsWith('video/'))
          : plan.mediaType === 'image'
          ? assets.find((a) => a.file_type.startsWith('image/'))
          : assets[0])

      // Collect Studio atomic steps if present
      const studioFns = new Set([
        'applyCrop',
        'applyZoom',
        'applyBlur',
        'applyAdjust',
        'saveAsNewAsset',
      ])
      const studioSteps = plan.steps.filter((s) =>
        studioFns.has(s.fn)
      ) as StudioAtomicStep[]

      // Execute non-studio workspace steps first if any
      for (const step of plan.steps) {
        if (step.fn === 'openRecorder') {
          onTriggerRecorder()
        } else if (step.fn === 'generateIntroOutro') {
          onOpenIntroOutro(step.args.role || 'Intro')
        } else if (step.fn === 'extractFrame') {
          if (!targetAsset) throw new Error('No video found to extract frame from.')
          setStatusLog((prev) => [
            ...prev,
            `Extracting frame at ${step.args.timestampSec}s...`,
          ])
          await extractVideoFrame(targetAsset, step.args.timestampSec || 1)
        } else if (step.fn === 'addToSequence') {
          if (!targetAsset) throw new Error('No matching asset found.')
          onAddToSequence(targetAsset, step.args.durationSec)
        }
      }

      // Hand off atomic Studio steps for visible sequential execution
      if (studioSteps.length > 0) {
        if (!targetAsset) {
          throw new Error('Could not find target asset on your board.')
        }
        setPrompt('')
        setIsOpen(false)
        setStatusLog([])
        setSkippedList([])
        onRunStudioAgentSteps(targetAsset, studioSteps)
        return
      }

      setPrompt('')
      setTimeout(() => {
        setIsOpen(false)
        setStatusLog([])
        setSkippedList([])
      }, 900)
    } catch (err: any) {
      console.error(err)
      setError(err.message || 'Command failed')
    } finally {
      setIsRunning(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium bg-gray-900 text-white rounded-lg hover:bg-black transition shadow-xs"
      >
        <span>✦ Ask Agent</span>
        <kbd className="text-[10px] bg-white/15 px-1.5 py-0.5 rounded">⌘K</kbd>
      </button>

      {isOpen && (
        <div
          onClick={() => !isRunning && setIsOpen(false)}
          className="fixed inset-0 bg-black/60 flex items-start justify-center z-50 pt-24 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-gray-200 overflow-hidden"
          >
            <form onSubmit={handleRunCommand} className="p-4 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <span className="text-sm text-indigo-600 font-semibold">✦</span>
                <input
                  type="text"
                  autoFocus
                  disabled={isRunning}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Describe edits: e.g., Crop recording to 9:16, zoom 1.2x & blur top bar..."
                  className="w-full text-sm text-gray-900 placeholder-gray-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isRunning || !prompt.trim()}
                  className="px-3 py-1.5 text-xs font-medium bg-black text-white rounded-lg hover:bg-gray-800 disabled:opacity-40 shrink-0"
                >
                  {isRunning ? 'Running...' : 'Run'}
                </button>
              </div>
            </form>

            {/* Skipped Unsupported Features Warning */}
            {skippedList.length > 0 && (
              <div className="px-4 py-2.5 bg-amber-50 border-b border-amber-200 space-y-1">
                <p className="text-[11px] font-semibold text-amber-900">
                  Skipped unsupported features (Beta):
                </p>
                {skippedList.map((item, idx) => (
                  <p key={idx} className="text-xs text-amber-800">
                    • <span className="font-medium">{item.requestedFeature}</span> —{' '}
                    {item.reason}
                  </p>
                ))}
              </div>
            )}

            {statusLog.length > 0 && (
              <div className="px-4 py-3 bg-indigo-50/70 border-b border-indigo-100 space-y-1">
                {statusLog.map((line, i) => (
                  <p key={i} className="text-xs text-indigo-950">
                    {line}
                  </p>
                ))}
              </div>
            )}

            {error && (
              <div className="px-4 py-2.5 bg-red-50 border-b border-red-100 text-xs text-red-700">
                {error}
              </div>
            )}

            <div className="p-4 bg-gray-50/70 space-y-2">
              <p className="text-[11px] font-medium text-gray-400 uppercase tracking-wider">
                Try Step-by-Step Workflows
              </p>
              <div className="flex flex-col gap-1.5">
                {EXAMPLE_COMMANDS.map((cmd) => (
                  <button
                    key={cmd}
                    type="button"
                    disabled={isRunning}
                    onClick={() => {
                      setPrompt(cmd)
                      handleRunCommand(undefined, cmd)
                    }}
                    className="text-left text-xs text-gray-700 hover:text-black bg-white hover:bg-gray-100 border border-gray-200 rounded-lg px-3 py-2 transition"
                  >
                    {cmd}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}