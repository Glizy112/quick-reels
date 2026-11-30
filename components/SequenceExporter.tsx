// 'use client'

// import { useState } from 'react'
// import type { AssetItem, SequenceClip } from './AssetBoard'

// type ExportFormat = '9:16' | '1:1' | '16:9'

// interface SequenceExporterProps {
//   projectTitle: string
//   sequence: { clip: SequenceClip; asset: AssetItem }[]
//   onSaveFinalToProject?: (file: File) => Promise<void>
// }

// const EXPORT_DIMENSIONS: Record<
//   ExportFormat,
//   { width: number; height: number; label: string }
// > = {
//   '9:16': { width: 1080, height: 1920, label: '9:16 Vertical (1080×1920)' },
//   '1:1': { width: 1080, height: 1080, label: '1:1 Square (1080×1080)' },
//   '16:9': { width: 1920, height: 1080, label: '16:9 Landscape (1920×1080)' },
// }

// export default function SequenceExporter({
//   projectTitle,
//   sequence,
//   onSaveFinalToProject,
// }: SequenceExporterProps) {
//   const [format, setFormat] = useState<ExportFormat>('9:16')
//   const [isExporting, setIsExporting] = useState(false)
//   const [currentStepText, setCurrentStepText] = useState('')
//   const [exportedUrl, setExportedUrl] = useState<string | null>(null)
//   const [exportedFile, setExportedFile] = useState<File | null>(null)
//   const [isSavingToDb, setIsSavingToDb] = useState(false)
//   const [savedSuccess, setSavedSuccess] = useState(false)
//   const [error, setError] = useState<string | null>(null)

//   // Draw source centered & cover-fitted into target canvas dimensions
//   function drawCoverFitted(
//     ctx: CanvasRenderingContext2D,
//     source: HTMLImageElement | HTMLVideoElement,
//     srcW: number,
//     srcH: number,
//     dstW: number,
//     dstH: number
//   ) {
//     ctx.fillStyle = '#000000'
//     ctx.fillRect(0, 0, dstW, dstH)

//     if (!srcW || !srcH) return

//     const srcRatio = srcW / srcH
//     const dstRatio = dstW / dstH

//     let drawW = dstW
//     let drawH = dstH
//     let offsetX = 0
//     let offsetY = 0

//     if (srcRatio > dstRatio) {
//       drawW = dstH * srcRatio
//       offsetX = (dstW - drawW) / 2
//     } else {
//       drawH = dstW / srcRatio
//       offsetY = (dstH - drawH) / 2
//     }

//     ctx.drawImage(source, offsetX, offsetY, drawW, drawH)
//   }

//   async function handleExportSequence() {
//     if (sequence.length === 0 || isExporting) return

//     try {
//       setIsExporting(true)
//       setError(null)
//       setSavedSuccess(false)
//       if (exportedUrl) {
//         URL.revokeObjectURL(exportedUrl)
//         setExportedUrl(null)
//         setExportedFile(null)
//       }

//       const { width, height } = EXPORT_DIMENSIONS[format]
//       const canvas = document.createElement('canvas')
//       canvas.width = width
//       canvas.height = height
//       const ctx = canvas.getContext('2d')!

//       const canvasStream = canvas.captureStream(30)

//       // Shared AudioContext so multiple video clips stitch audio seamlessly
//       const audioCtx = new AudioContext()
//       const audioDest = audioCtx.createMediaStreamDestination()
//       audioDest.stream.getAudioTracks().forEach((track) => {
//         canvasStream.addTrack(track)
//       })

//       // Prefer native MP4 if supported by browser, otherwise WebM
//       const supportsMp4 = MediaRecorder.isTypeSupported('video/mp4;codecs=avc1,mp4a.40.2') ||
//         MediaRecorder.isTypeSupported('video/mp4')
//       const mimeType = supportsMp4
//         ? MediaRecorder.isTypeSupported('video/mp4;codecs=avc1,mp4a.40.2')
//           ? 'video/mp4;codecs=avc1,mp4a.40.2'
//           : 'video/mp4'
//         : 'video/webm;codecs=vp8,opus'
//       const ext = supportsMp4 ? 'mp4' : 'webm'

//       const chunks: Blob[] = []
//       const recorder = new MediaRecorder(canvasStream, {
//         mimeType,
//         videoBitsPerSecond: 5_000_000, // 5 Mbps crisp short-form quality
//       })

//       recorder.ondataavailable = (e) => {
//         if (e.data && e.data.size > 0) chunks.push(e.data)
//       }

//       const recordingStopped = new Promise<Blob>((resolve) => {
//         recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }))
//       })

//       recorder.start(250)

//       // Play & draw each clip in sequence order
//       for (let i = 0; i < sequence.length; i++) {
//         const { clip, asset } = sequence[i]
//         setCurrentStepText(`Rendering clip ${i + 1} of ${sequence.length}: ${asset.name}`)

//         if (!asset.signedUrl) continue

//         if (asset.file_type.startsWith('image/')) {
//           const img = new Image()
//           img.crossOrigin = 'anonymous'
//           img.src = asset.signedUrl

//           await new Promise<void>((resolve, reject) => {
//             img.onload = () => resolve()
//             img.onerror = () => reject(new Error(`Failed to load image: ${asset.name}`))
//           })

//           const durationMs = (clip.durationSec || 3) * 1000
//           const startTime = performance.now()

//           await new Promise<void>((resolve) => {
//             const interval = setInterval(() => {
//               drawCoverFitted(ctx, img, img.naturalWidth, img.naturalHeight, width, height)
//               if (performance.now() - startTime >= durationMs) {
//                 clearInterval(interval)
//                 resolve()
//               }
//             }, 1000 / 30)
//           })
//         } else if (asset.file_type.startsWith('video/')) {
//           const video = document.createElement('video')
//           video.crossOrigin = 'anonymous'
//           video.src = asset.signedUrl
//           video.playsInline = true
//           video.muted = false

//           await new Promise<void>((resolve, reject) => {
//             video.onloadeddata = () => resolve()
//             video.onerror = () => reject(new Error(`Failed to load video: ${asset.name}`))
//           })

//           let sourceNode: MediaElementAudioSourceNode | null = null
//           try {
//             sourceNode = audioCtx.createMediaElementSource(video)
//             sourceNode.connect(audioDest)
//           } catch {}

//           await video.play()

//           await new Promise<void>((resolve) => {
//             const interval = setInterval(() => {
//               if (video.readyState >= 2) {
//                 drawCoverFitted(ctx, video, video.videoWidth, video.videoHeight, width, height)
//               }
//               if (video.ended || video.paused) {
//                 clearInterval(interval)
//                 resolve()
//               }
//             }, 1000 / 30)
//           })

//           if (sourceNode) {
//             try {
//               sourceNode.disconnect()
//             } catch {}
//           }
//           video.src = ''
//         }
//       }

//       recorder.stop()
//       const finalBlob = await recordingStopped
//       await audioCtx.close()

//       const safeTitle = projectTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'short-cut'
//       const file = new File([finalBlob], `${safeTitle}-final-${Date.now()}.${ext}`, {
//         type: supportsMp4 ? 'video/mp4' : 'video/webm',
//       })

//       const url = URL.createObjectURL(finalBlob)
//       setExportedUrl(url)
//       setExportedFile(file)
//       setCurrentStepText('')
//     } catch (err: any) {
//       console.error(err)
//       setError(err.message || 'Export failed')
//     } finally {
//       setIsExporting(false)
//     }
//   }

//   async function handleSaveToProject() {
//     if (!exportedFile || !onSaveFinalToProject || isSavingToDb) return
//     try {
//       setIsSavingToDb(true)
//       await onSaveFinalToProject(exportedFile)
//       setSavedSuccess(true)
//     } catch (err: any) {
//       setError(err.message || 'Failed to save final cut to project')
//     } finally {
//       setIsSavingToDb(false)
//     }
//   }

//   if (sequence.length === 0) return null

//   return (
//     <div className="mt-4 pt-4 border-t border-gray-100">
//       <div className="flex flex-wrap items-center justify-between gap-3">
//         <div className="flex items-center gap-2">
//           <label className="text-xs text-gray-500">Export Format:</label>
//           <select
//             value={format}
//             disabled={isExporting}
//             onChange={(e) => setFormat(e.target.value as ExportFormat)}
//             className="text-xs border border-gray-300 rounded-md px-2.5 py-1.5 bg-white text-gray-800"
//           >
//             {Object.entries(EXPORT_DIMENSIONS).map(([key, cfg]) => (
//               <option key={key} value={key}>
//                 {cfg.label}
//               </option>
//             ))}
//           </select>
//         </div>

//         <button
//           type="button"
//           onClick={handleExportSequence}
//           disabled={isExporting}
//           className="px-4 py-2 text-xs font-medium bg-black text-white rounded-md hover:bg-gray-800 transition disabled:opacity-50"
//         >
//           {isExporting ? 'Exporting Sequence...' : `Export Final Video (${sequence.length} clips)`}
//         </button>
//       </div>

//       {isExporting && (
//         <div className="mt-3 p-3 bg-gray-50 border border-gray-200 rounded-lg flex items-center gap-2.5 text-xs text-gray-700">
//           <span className="w-2 h-2 bg-black rounded-full animate-ping"></span>
//           <span>{currentStepText || 'Preparing sequence render...'}</span>
//         </div>
//       )}

//       {error && <p className="text-xs text-red-600 mt-2">{error}</p>}

//       {/* Ready-to-Post Output Card */}
//       {exportedUrl && exportedFile && (
//         <div className="mt-4 p-4 bg-emerald-50/60 border border-emerald-200 rounded-xl space-y-3">
//           <div className="flex items-center justify-between">
//             <span className="text-xs font-semibold text-emerald-900">
//               ✓ Ready-to-Post Cut Exported
//             </span>
//             <span className="text-[11px] text-emerald-700">
//               {(exportedFile.size / (1024 * 1024)).toFixed(2)} MB
//             </span>
//           </div>

//           <video
//             src={exportedUrl}
//             controls
//             className="w-full max-h-72 rounded-lg bg-black border border-emerald-200"
//           />

//           <div className="flex flex-wrap gap-2">
//             <a
//               href={exportedUrl}
//               download={exportedFile.name}
//               className="px-4 py-2 text-xs font-medium bg-black text-white rounded-md hover:bg-gray-800 transition"
//             >
//               Download Video
//             </a>

//             {onSaveFinalToProject && (
//               <button
//                 type="button"
//                 onClick={handleSaveToProject}
//                 disabled={isSavingToDb || savedSuccess}
//                 className="px-4 py-2 text-xs font-medium bg-white border border-gray-300 text-gray-800 rounded-md hover:bg-gray-50 transition disabled:opacity-60"
//               >
//                 {savedSuccess
//                   ? '✓ Saved to Asset Board'
//                   : isSavingToDb
//                   ? 'Saving...'
//                   : 'Save Copy to Asset Board'}
//               </button>
//             )}
//           </div>
//         </div>
//       )}
//     </div>
//   )
// }


'use client'

import { useState } from 'react'
import type { AssetItem, SequenceClip } from './AssetBoard'
import JSZip from 'jszip'

type ExportFormat = '9:16' | '1:1' | '16:9'

interface SequenceExporterProps {
  projectTitle: string
  sequence: { clip: SequenceClip; asset: AssetItem }[]
  onSaveFinalToProject?: (file: File) => Promise<void>
}

const EXPORT_DIMENSIONS: Record<
  ExportFormat,
  { width: number; height: number; label: string }
> = {
  '9:16': { width: 1080, height: 1920, label: '9:16 Vertical (1080×1920)' },
  '1:1': { width: 1080, height: 1080, label: '1:1 Square (1080×1080)' },
  '16:9': { width: 1920, height: 1080, label: '16:9 Landscape (1920×1080)' },
}

export default function SequenceExporter({
  projectTitle,
  sequence,
  onSaveFinalToProject,
}: SequenceExporterProps) {
  const [format, setFormat] = useState<ExportFormat>('9:16')
  const [isExporting, setIsExporting] = useState(false)
  const [isZipping, setIsZipping] = useState(false)
  const [currentStepText, setCurrentStepText] = useState('')
  const [exportedUrl, setExportedUrl] = useState<string | null>(null)
  const [exportedFile, setExportedFile] = useState<File | null>(null)
  const [isSavingToDb, setIsSavingToDb] = useState(false)
  const [savedSuccess, setSavedSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function drawCoverFitted(
    ctx: CanvasRenderingContext2D,
    source: HTMLImageElement | HTMLVideoElement,
    srcW: number,
    srcH: number,
    dstW: number,
    dstH: number
  ) {
    ctx.fillStyle = '#000000'
    ctx.fillRect(0, 0, dstW, dstH)

    if (!srcW || !srcH) return

    const srcRatio = srcW / srcH
    const dstRatio = dstW / dstH

    let drawW = dstW
    let drawH = dstH
    let offsetX = 0
    let offsetY = 0

    if (srcRatio > dstRatio) {
      drawW = dstH * srcRatio
      offsetX = (dstW - drawW) / 2
    } else {
      drawH = dstW / srcRatio
      offsetY = (dstH - drawH) / 2
    }

    ctx.drawImage(source, offsetX, offsetY, drawW, drawH)
  }

  // EXPORT PATH A: Download numbered Ready-to-Use Asset Pack (.zip) for CapCut / Premiere / Canva
  async function handleExportAssetPackZip() {
    if (sequence.length === 0 || isZipping || isExporting) return

    try {
      setIsZipping(true)
      setError(null)
      setCurrentStepText('Bundling ready-to-use assets into ZIP...')

      const zip = new JSZip()
      const manifestLines: string[] = [
        `Project: ${projectTitle}`,
        `Target Format: ${format}`,
        `Exported Clips (${sequence.length}):`,
        `----------------------------------------`,
      ]

      for (let i = 0; i < sequence.length; i++) {
        const { clip, asset } = sequence[i]
        if (!asset.signedUrl) continue

        setCurrentStepText(`Packaging asset ${i + 1} of ${sequence.length}: ${asset.name}`)
        const res = await fetch(asset.signedUrl)
        if (!res.ok) throw new Error(`Failed to fetch ${asset.name}`)
        const blob = await res.blob()

        const orderPrefix = String(i + 1).padStart(2, '0')
        const zippedFilename = `${orderPrefix}_${asset.name}`
        zip.file(zippedFilename, blob)

        const durationNote = asset.file_type.startsWith('image/')
          ? ` (Suggested duration: ${clip.durationSec || 3}s)`
          : ' (Video clip)'
        manifestLines.push(`${orderPrefix}. ${zippedFilename}${durationNote}`)
      }

      zip.file('sequence-guide.txt', manifestLines.join('\n'))

      const zipBlob = await zip.generateAsync({ type: 'blob' })
      const safeTitle =
        projectTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'project'
      const zipUrl = URL.createObjectURL(zipBlob)

      const link = document.createElement('a')
      link.href = zipUrl
      link.download = `${safeTitle}-ready-assets.zip`
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(zipUrl), 5000)

      setCurrentStepText('')
    } catch (err: any) {
      console.error(err)
      setError(err.message || 'Failed to create asset pack ZIP')
    } finally {
      setIsZipping(false)
    }
  }

  async function handleExportSequence() {
    if (sequence.length === 0 || isExporting || isZipping) return

    let renderCanvas: HTMLCanvasElement | null = null
    let audioCtx: AudioContext | null = null

    try {
      setIsExporting(true)
      setError(null)
      setSavedSuccess(false)
      if (exportedUrl) {
        URL.revokeObjectURL(exportedUrl)
        setExportedUrl(null)
        setExportedFile(null)
      }

      const { width, height } = EXPORT_DIMENSIONS[format]

      // Attach canvas invisibly to DOM so Chromium never throttles rendering during image slides
      renderCanvas = document.createElement('canvas')
      renderCanvas.width = width
      renderCanvas.height = height
      renderCanvas.style.position = 'fixed'
      renderCanvas.style.top = '-9999px'
      renderCanvas.style.left = '-9999px'
      renderCanvas.style.pointerEvents = 'none'
      document.body.appendChild(renderCanvas)

      const ctx = renderCanvas.getContext('2d')!
      ctx.fillStyle = '#000000'
      ctx.fillRect(0, 0, width, height)

      // Use manual frame pumping (0 fps) + explicit requestFrame() for deterministic clip timing
      const canvasStream = renderCanvas.captureStream(0)
      const videoTrack = canvasStream.getVideoTracks()[0] as MediaStreamTrack & {
        requestFrame?: () => void
      }

      // Shared AudioContext with a continuous silent carrier so MediaRecorder never stalls on silent images
      audioCtx = new AudioContext()
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume()
      }
      const audioDest = audioCtx.createMediaStreamDestination()

      const silentOsc = audioCtx.createOscillator()
      const silentGain = audioCtx.createGain()
      silentGain.gain.value = 0.00001 // Inaudible continuous clock signal
      silentOsc.connect(silentGain)
      silentGain.connect(audioDest)
      silentOsc.start()

      audioDest.stream.getAudioTracks().forEach((track) => {
        canvasStream.addTrack(track)
      })

      const supportsMp4 =
        MediaRecorder.isTypeSupported('video/mp4;codecs=avc1,mp4a.40.2') ||
        MediaRecorder.isTypeSupported('video/mp4')
      const mimeType = supportsMp4
        ? MediaRecorder.isTypeSupported('video/mp4;codecs=avc1,mp4a.40.2')
          ? 'video/mp4;codecs=avc1,mp4a.40.2'
          : 'video/mp4'
        : 'video/webm;codecs=vp8,opus'
      const ext = supportsMp4 ? 'mp4' : 'webm'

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

      recorder.start(100)

      // Render every clip sequentially
      for (let i = 0; i < sequence.length; i++) {
        const { clip, asset } = sequence[i]
        setCurrentStepText(`Rendering clip ${i + 1} of ${sequence.length}: ${asset.name}`)

        if (!asset.signedUrl) continue

        if (asset.file_type.startsWith('image/')) {
          const img = new Image()
          img.crossOrigin = 'anonymous'
          img.src = asset.signedUrl

          await new Promise<void>((resolve, reject) => {
            img.onload = () => resolve()
            img.onerror = () => reject(new Error(`Failed to load image: ${asset.name}`))
          })

          const durationMs = Math.max(1, clip.durationSec || 3) * 1000
          const startTime = performance.now()

          // Draw immediately on frame 0 and pump at 30fps for exact durationSec
          drawCoverFitted(ctx, img, img.naturalWidth, img.naturalHeight, width, height)
          if (videoTrack.requestFrame) videoTrack.requestFrame()

          await new Promise<void>((resolve) => {
            const interval = setInterval(() => {
              drawCoverFitted(ctx, img, img.naturalWidth, img.naturalHeight, width, height)
              if (videoTrack.requestFrame) videoTrack.requestFrame()

              if (performance.now() - startTime >= durationMs) {
                clearInterval(interval)
                resolve()
              }
            }, 1000 / 30)
          })
        } else if (asset.file_type.startsWith('video/')) {
          const video = document.createElement('video')
          video.crossOrigin = 'anonymous'
          video.src = asset.signedUrl
          video.playsInline = true
          video.muted = false

          await new Promise<void>((resolve, reject) => {
            video.onloadeddata = () => resolve()
            video.onerror = () => reject(new Error(`Failed to load video: ${asset.name}`))
          })

          let sourceNode: MediaElementAudioSourceNode | null = null
          try {
            sourceNode = audioCtx.createMediaElementSource(video)
            sourceNode.connect(audioDest)
          } catch {}

          await video.play()

          await new Promise<void>((resolve) => {
            const interval = setInterval(() => {
              if (video.readyState >= 2) {
                drawCoverFitted(ctx, video, video.videoWidth, video.videoHeight, width, height)
                if (videoTrack.requestFrame) videoTrack.requestFrame()
              }
              if (video.ended || video.paused) {
                clearInterval(interval)
                resolve()
              }
            }, 1000 / 30)
          })

          if (sourceNode) {
            try {
              sourceNode.disconnect()
            } catch {}
          }
          video.src = ''
        }
      }

      recorder.stop()
      const finalBlob = await recordingStopped

      try {
        silentOsc.stop()
      } catch {}
      await audioCtx.close()
      audioCtx = null

      const safeTitle =
        projectTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'short-cut'
      const file = new File([finalBlob], `${safeTitle}-final-${Date.now()}.${ext}`, {
        type: supportsMp4 ? 'video/mp4' : 'video/webm',
      })

      const url = URL.createObjectURL(finalBlob)
      setExportedUrl(url)
      setExportedFile(file)
      setCurrentStepText('')
    } catch (err: any) {
      console.error(err)
      setError(err.message || 'Export failed')
    } finally {
      if (renderCanvas) {
        renderCanvas.remove()
      }
      if (audioCtx) {
        try {
          await audioCtx.close()
        } catch {}
      }
      setIsExporting(false)
    }
  }

  async function handleSaveToProject() {
    if (!exportedFile || !onSaveFinalToProject || isSavingToDb) return
    try {
      setIsSavingToDb(true)
      await onSaveFinalToProject(exportedFile)
      setSavedSuccess(true)
    } catch (err: any) {
      setError(err.message || 'Failed to save final cut to project')
    } finally {
      setIsSavingToDb(false)
    }
  }

  if (sequence.length === 0) return null

  return (
    <div className="mt-4 pt-4 border-t border-gray-100">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <label className="text-xs text-gray-500">Export Format:</label>
          <select
            value={format}
            disabled={isExporting || isZipping}
            onChange={(e) => setFormat(e.target.value as ExportFormat)}
            className="text-xs border border-gray-300 rounded-md px-2.5 py-1.5 bg-white text-gray-800"
          >
            {Object.entries(EXPORT_DIMENSIONS).map(([key, cfg]) => (
              <option key={key} value={key}>
                {cfg.label}
              </option>
            ))}
          </select>
        </div>
        
        {/* Dual Export Options: External Editor Pack vs In-App Final Video */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportAssetPackZip}
            disabled={isExporting || isZipping}
            title="Download all sequence clips in order for CapCut, Premiere, or Canva"
            className="px-3.5 py-2 text-xs font-medium bg-white border border-gray-300 text-gray-800 rounded-md hover:bg-gray-50 transition disabled:opacity-50"
          >
            {isZipping ? 'Bundling ZIP...' : `Download Asset Pack (.zip)`}
          </button>

          <button
            type="button"
            onClick={handleExportSequence}
            disabled={isExporting || isZipping}
            className="px-4 py-2 text-xs font-medium bg-black text-white rounded-md hover:bg-gray-800 transition disabled:opacity-50"
          >
            {isExporting
              ? 'Exporting Video...'
              : `Export Final Video (${sequence.length} clips)`}
          </button>
        </div>
      </div>

      {(isExporting || isZipping) && (
        <div className="mt-3 p-3 bg-gray-50 border border-gray-200 rounded-lg flex items-center gap-2.5 text-xs text-gray-700">
          <span className="w-2 h-2 bg-black rounded-full animate-ping"></span>
          <span>{currentStepText || 'Preparing export...'}</span>
        </div>
      )}

      {error && <p className="text-xs text-red-600 mt-2">{error}</p>}

      {exportedUrl && exportedFile && (
        <div className="mt-4 p-4 bg-emerald-50/60 border border-emerald-200 rounded-xl space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-900">
              ✓ Ready-to-Post Cut Exported
            </span>
            <span className="text-[11px] text-emerald-700">
              {(exportedFile.size / (1024 * 1024)).toFixed(2)} MB
            </span>
          </div>

          <video
            src={exportedUrl}
            controls
            className="w-full max-h-72 rounded-lg bg-black border border-emerald-200"
          />

          <div className="flex flex-wrap gap-2">
            <a
              href={exportedUrl}
              download={exportedFile.name}
              className="px-4 py-2 text-xs font-medium bg-black text-white rounded-md hover:bg-gray-800 transition"
            >
              Download Video
            </a>

            {onSaveFinalToProject && (
              <button
                type="button"
                onClick={handleSaveToProject}
                disabled={isSavingToDb || savedSuccess}
                className="px-4 py-2 text-xs font-medium bg-white border border-gray-300 text-gray-800 rounded-md hover:bg-gray-50 transition disabled:opacity-60"
              >
                {savedSuccess
                  ? '✓ Saved to Asset Board'
                  : isSavingToDb
                  ? 'Saving...'
                  : 'Save Copy to Asset Board'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}