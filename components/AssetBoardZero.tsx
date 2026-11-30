// 'use client'

// import { useState } from 'react'
// import { createClient } from '@/lib/supabase/client'
// import { useRouter } from 'next/navigation'
// import QuickBlurEditor from './QuickBlurEditor'

// interface AssetItem {
//   id: string
//   name: string
//   file_type: string
//   signedUrl: string | null
// }

// interface AssetBoardProps {
//   projectId: string
//   assets: AssetItem[]
// }

// export default function AssetBoard({ projectId, assets }: AssetBoardProps) {
//   const [editingAsset, setEditingAsset] = useState<AssetItem | null>(null)
//   const router = useRouter()
//   const supabase = createClient()

//   async function handleSaveBlurredAsset(file: File) {
//     const {
//       data: { user },
//     } = await supabase.auth.getUser()
//     if (!user) throw new Error('Not authenticated')

//     const filePath = `${user.id}/${projectId}/${file.name}`

//     const { error: uploadError } = await supabase.storage
//       .from('project-assets')
//       .upload(filePath, file)
//     if (uploadError) throw uploadError

//     const { error: dbError } = await supabase.from('assets').insert({
//       project_id: projectId,
//       user_id: user.id,
//       name: file.name,
//       file_path: filePath,
//       file_type: file.type,
//       size: file.size,
//     })
//     if (dbError) throw dbError

//     router.refresh()
//   }

//   return (
//     <div className="bg-white border border-gray-200 rounded-xl p-6 mt-6">
//       <h2 className="text-sm font-medium text-gray-700 mb-4">
//         Assets ({assets.length})
//       </h2>

//       {assets.length === 0 ? (
//         <div className="text-center py-16 text-gray-400 text-sm">
//           No assets yet. Upload your first video or image.
//         </div>
//       ) : (
//         <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
//           {assets.map((asset) => (
//             <div
//               key={asset.id}
//               className="group border border-gray-200 rounded-lg overflow-hidden bg-gray-50 flex flex-col"
//             >
//               <div className="aspect-video bg-gray-100 flex items-center justify-center relative">
//                 {asset.file_type.startsWith('image/') && asset.signedUrl ? (
//                   <img
//                     src={asset.signedUrl}
//                     alt={asset.name}
//                     className="w-full h-full object-cover"
//                   />
//                 ) : asset.file_type.startsWith('video/') && asset.signedUrl ? (
//                   <video
//                     src={asset.signedUrl}
//                     className="w-full h-full object-cover"
//                     muted
//                   />
//                 ) : (
//                   <div className="text-xs text-gray-500">Preview unavailable</div>
//                 )}

//                 {/* Quick Blur Trigger */}
//                 <button
//                   type="button"
//                   onClick={() => setEditingAsset(asset)}
//                   className="absolute top-2 right-2 bg-black/75 hover:bg-black text-white text-[11px] px-2.5 py-1 rounded-md opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition"
//                 >
//                   Blur
//                 </button>
//               </div>

//               <div className="p-2">
//                 <p className="text-xs truncate text-gray-700">{asset.name}</p>
//               </div>
//             </div>
//           ))}
//         </div>
//       )}

//       {editingAsset && (
//         <QuickBlurEditor
//           asset={editingAsset}
//           onClose={() => setEditingAsset(null)}
//           onSave={handleSaveBlurredAsset}
//         />
//       )}
//     </div>
//   )
// }

'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import AssetStudioModal from './AssetStudioModal'
import CommandPaletteAgent from './CommandPaletteAgent'
import SequenceExporter from './SequenceExporter'
// import QuickBlurEditor from './QuickBlurEditor'
// import QuickAdjustEditor from './QuickAdjustEditor'

export interface AssetItem {
  id: string
  name: string
  file_path?: string
  file_type: string
  signedUrl: string | null
}

export interface SequenceClip {
  uid: string
  assetId: string
  durationSec: number // used primarily for image stills
}

interface AssetBoardZeroProps {
  projectId: string
  assets: AssetItem[]
  projectTitle?: string
}

export default function AssetBoardZero({ projectId, assets, projectTitle = 'Untitled Project' }: AssetBoardZeroProps) {
//   const [blurAsset, setBlurAsset] = useState<AssetItem | null>(null)
//   const [adjustAsset, setAdjustAsset] = useState<AssetItem | null>(null)
  const [studioAsset, setStudioAsset] = useState<AssetItem | null>(null)
  const [previewAsset, setPreviewAsset] = useState<AssetItem | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [sequence, setSequence] = useState<SequenceClip[]>([])
  const [isSequenceReady, setIsSequenceReady] = useState(false)

  const router = useRouter()
  const supabase = createClient()

  // Load saved sequence order for this project
  useEffect(() => {
    const saved = localStorage.getItem(`project-sequence-${projectId}`)
    if (saved) {
      try {
        const parsed = JSON.parse(saved)
        setSequence(parsed.clips || [])
        setIsSequenceReady(Boolean(parsed.ready))
      } catch {}
    }
  }, [projectId])

  function persistSequence(clips: SequenceClip[], ready: boolean) {
    setSequence(clips)
    setIsSequenceReady(ready)
    localStorage.setItem(
      `project-sequence-${projectId}`,
      JSON.stringify({ clips, ready })
    )
  }

  function addToSequence(asset: AssetItem) {
    const newClip: SequenceClip = {
      uid: `${asset.id}-${Date.now()}`,
      assetId: asset.id,
      durationSec: asset.file_type.startsWith('image/') ? 3 : 0, // 0 = full video length
    }
    persistSequence([...sequence, newClip], false)
  }

  function moveClip(index: number, direction: -1 | 1) {
    const target = index + direction
    if (target < 0 || target >= sequence.length) return
    const updated = [...sequence]
    const [item] = updated.splice(index, 1)
    updated.splice(target, 0, item)
    persistSequence(updated, isSequenceReady)
  }

  function removeClip(uid: string) {
    const updated = sequence.filter((c) => c.uid !== uid)
    persistSequence(updated, updated.length === 0 ? false : isSequenceReady)
  }

  function updateImageDuration(uid: string, sec: number) {
    const updated = sequence.map((c) =>
      c.uid === uid ? { ...c, durationSec: Math.max(1, sec) } : c
    )
    persistSequence(updated, isSequenceReady)
  }

  async function handleDeleteAsset(asset: AssetItem) {
    try {
      setDeletingId(asset.id)
      if (asset.file_path) {
        await supabase.storage.from('project-assets').remove([asset.file_path])
      }
      const { error } = await supabase.from('assets').delete().eq('id', asset.id)
      if (error) throw error

      // Also clean from local sequence if present
      const cleanedSeq = sequence.filter((c) => c.assetId !== asset.id)
      persistSequence(cleanedSeq, cleanedSeq.length === 0 ? false : isSequenceReady)

      setConfirmDeleteId(null)
      router.refresh()
    } catch (err) {
      console.error('Delete failed:', err)
    } finally {
      setDeletingId(null)
    }
  }

  async function handleSaveProcessedAsset(file: File) {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')

    const filePath = `${user.id}/${projectId}/${file.name}`

    const { error: uploadError } = await supabase.storage
      .from('project-assets')
      .upload(filePath, file)
    if (uploadError) throw uploadError

    const { error: dbError } = await supabase.from('assets').insert({
      project_id: projectId,
      user_id: user.id,
      name: file.name,
      file_path: filePath,
      file_type: file.type,
      size: file.size,
    })
    if (dbError) throw dbError

    router.refresh()
  }

  function handleTriggerRecorderFromAgent(preset: '9:16' | '1:1' | '16:9') {
    // Scroll smoothly to top where ScreenRecorder lives
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Filter out sequence items whose underlying asset was deleted
  const validSequence = sequence
    .map((clip) => ({
      clip,
      asset: assets.find((a) => a.id === clip.assetId),
    }))
    .filter((entry): entry is { clip: SequenceClip; asset: AssetItem } => Boolean(entry.asset))

  return (
    <div className="space-y-6 mt-6">
      {/* Agent Command Bar */}
      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-400">
          Workspace Assistant Ready
        </span>
        <CommandPaletteAgent
          projectTitle={projectTitle}
          assets={assets}
          onSaveExtractedFrame={handleSaveProcessedAsset}
          onOpenStudio={(asset) => setStudioAsset(asset)}
          onAddToSequence={(asset) => addToSequence(asset)}
          onTriggerRecorder={handleTriggerRecorderFromAgent}
        />
      </div>
      {/* 1. ORDERED STRUCTURE VIEW (Timeline-Light) */}
      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-medium text-gray-800">
              Short Structure ({validSequence.length} clips)
            </h2>
            <p className="text-xs text-gray-400">
              Arrange the order of clips for your final cut
            </p>
          </div>

          {validSequence.length > 0 && (
            <button
              type="button"
              onClick={() => persistSequence(sequence, !isSequenceReady)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
                isSequenceReady
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {isSequenceReady ? '✓ Marked Ready' : 'Mark Structure Ready'}
            </button>
          )}
        </div>

        {validSequence.length === 0 ? (
          <div className="border border-dashed border-gray-200 rounded-lg py-8 text-center text-xs text-gray-400">
            Click <strong>+ Sequence</strong> on any asset below to start building your short.
          </div>
        ) : (
          <div className="flex gap-3 overflow-x-auto pb-2">
            {validSequence.map(({ clip, asset }, idx) => (
              <div
                key={clip.uid}
                className="w-44 shrink-0 border border-gray-200 rounded-lg bg-gray-50 overflow-hidden flex flex-col"
              >
                <div className="aspect-video bg-gray-900 relative">
                  {asset.file_type.startsWith('image/') && asset.signedUrl ? (
                    <img
                      src={asset.signedUrl}
                      alt={asset.name}
                      className="w-full h-full object-cover"
                    />
                  ) : asset.file_type.startsWith('video/') && asset.signedUrl ? (
                    <video
                      src={asset.signedUrl}
                      className="w-full h-full object-cover"
                      muted
                    />
                  ) : null}

                  <span className="absolute top-1.5 left-1.5 bg-black/75 text-white text-[10px] font-semibold px-1.5 py-0.5 rounded">
                    #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeClip(clip.uid)}
                    title="Remove from sequence"
                    className="absolute top-1.5 right-1.5 bg-black/75 hover:bg-red-600 text-white text-[10px] px-1.5 py-0.5 rounded"
                  >
                    ✕
                  </button>
                </div>

                <div className="p-2 flex-1 flex flex-col justify-between gap-2">
                  <p className="text-[11px] text-gray-700 truncate">{asset.name}</p>
                  {asset.file_type.startsWith('image/') && (
                    <div className="flex items-center justify-between text-[11px] text-gray-500">
                      <span>Duration:</span>
                      <input
                        type="number"
                        min={1}
                        max={30}
                        value={clip.durationSec}
                        onChange={(e) =>
                          updateImageDuration(clip.uid, Number(e.target.value))
                        }
                        className="w-12 border border-gray-300 rounded px-1 py-0.5 text-right text-gray-800 bg-white"
                      />
                      <span>s</span>
                    </div>
                  )}

                  {/* Reorder Controls */}
                  <div className="flex justify-between pt-1 border-t border-gray-200">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveClip(idx, -1)}
                      className="text-xs px-2 py-0.5 rounded bg-white border border-gray-200 disabled:opacity-30 hover:bg-gray-100"
                    >
                      ←
                    </button>
                    <button
                      type="button"
                      disabled={idx === validSequence.length - 1}
                      onClick={() => moveClip(idx, 1)}
                      className="text-xs px-2 py-0.5 rounded bg-white border border-gray-200 disabled:opacity-30 hover:bg-gray-100"
                    >
                      →
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
        {/* <SequenceExporter
          projectTitle={projectTitle}
          sequence={validSequence}
          onSaveFinalToProject={handleSaveProcessedAsset}
        /> */}
      </div>

      {/* 2. ASSET BOARD */}
      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <h2 className="text-sm font-medium text-gray-700 mb-4">
          Assets ({assets.length})
        </h2>

        {assets.length === 0 ? (
          <div className="text-center py-16 text-gray-400 text-sm">
            No assets yet. Upload your first video or image.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {assets.map((asset) => (
              <div
                key={asset.id}
                className="group border border-gray-200 rounded-lg overflow-hidden bg-gray-50 flex flex-col"
              >
                <div className="aspect-video bg-gray-100 flex items-center justify-center relative">
                  {asset.file_type.startsWith('image/') && asset.signedUrl ? (
                    <img
                      onClick={() => setPreviewAsset(asset)}
                      src={asset.signedUrl}
                      alt={asset.name}
                      className="w-full h-full object-cover cursor-pointer"
                    />
                  ) : asset.file_type.startsWith('video/') && asset.signedUrl ? (
                    <video
                      onClick={() => setPreviewAsset(asset)}
                      src={asset.signedUrl}
                      className="w-full h-full object-cover cursor-pointer"
                      muted
                    />
                  ) : (
                    <div className="text-xs text-gray-500">Preview unavailable</div>
                  )}

                  {/* Quick Micro-Edit Triggers */}
                  {/* <div className="absolute top-2 right-2 flex gap-1.5 opacity-95 sm:opacity-0 sm:group-hover:opacity-100 transition">
                    <button
                      type="button"
                      onClick={() => setAdjustAsset(asset)}
                      className="bg-black/75 hover:bg-black text-white text-[11px] px-2 py-1 rounded-md"
                    >
                      Adjust
                    </button>
                    <button
                      type="button"
                      onClick={() => setBlurAsset(asset)}
                      className="bg-black/75 hover:bg-black text-white text-[11px] px-2 py-1 rounded-md"
                    >
                      Blur
                    </button>
                  </div> */}

                  {/* Top-left Delete Trigger */}
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute top-2 left-2 opacity-95 sm:opacity-0 sm:group-hover:opacity-100 transition"
                  >
                    {confirmDeleteId === asset.id ? (
                      <div className="flex items-center gap-1 bg-white border border-red-200 rounded-md px-1.5 py-0.5 shadow-sm">
                        <button
                          type="button"
                          disabled={deletingId === asset.id}
                          onClick={() => handleDeleteAsset(asset)}
                          className="text-[10px] font-semibold text-red-600 hover:underline"
                        >
                          {deletingId === asset.id ? '...' : 'Delete'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-[10px] text-gray-400 hover:text-gray-700 ml-1"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(asset.id)}
                        title="Delete asset"
                        className="bg-black/70 hover:bg-red-600 text-white text-[11px] px-2 py-1 rounded-md transition"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                  
                  {/* Single Studio Trigger */}
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setStudioAsset(asset); }}
                    className="absolute top-2 right-2 bg-black/75 hover:bg-black text-white text-[11px] px-2.5 py-1 rounded-md opacity-95 sm:opacity-0 sm:group-hover:opacity-100 transition"
                  >
                    Edit
                  </button>
                </div>

                <div className="p-2.5 flex items-center justify-between gap-2">
                  <p 
                    // onClick={() => setPreviewAsset(asset)}
                    title={asset.name}
                    className="text-xs truncate text-gray-700 cursor-pointer hover:text-black"
                  >{asset.name}</p>
                  <button
                    type="button"
                    onClick={() => addToSequence(asset)}
                    className="shrink-0 text-[11px] font-medium text-gray-700 bg-white border border-gray-200 hover:border-black px-2 py-0.5 rounded transition"
                  >
                    + Sequence
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Full Lightbox Preview Modal */}
      {previewAsset && (
        <div
          onClick={() => setPreviewAsset(null)}
          className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl max-w-3xl w-full p-4 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-gray-800 truncate">
                {previewAsset.name}
              </p>
              <button
                type="button"
                onClick={() => setPreviewAsset(null)}
                className="text-sm text-gray-400 hover:text-gray-800 px-2"
              >
                ✕
              </button>
            </div>

            <div className="bg-black rounded-lg overflow-hidden flex items-center justify-center max-h-[70vh]">
              {previewAsset.file_type.startsWith('image/') && previewAsset.signedUrl ? (
                <img
                  src={previewAsset.signedUrl}
                  alt={previewAsset.name}
                  className="max-h-[70vh] w-auto object-contain"
                />
              ) : previewAsset.file_type.startsWith('video/') && previewAsset.signedUrl ? (
                <video
                  src={previewAsset.signedUrl}
                  controls
                  autoPlay
                  className="max-h-[70vh] w-auto"
                />
              ) : (
                <p className="text-xs text-gray-400 py-12">Preview unavailable</p>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const target = previewAsset
                  setPreviewAsset(null)
                  setStudioAsset(target)
                }}
                className="px-3 py-1.5 text-xs border border-gray-300 rounded-md hover:bg-gray-50"
              >
                Open in Studio
              </button>
              <button
                type="button"
                onClick={() => {
                  addToSequence(previewAsset)
                  setPreviewAsset(null)
                }}
                className="px-3 py-1.5 text-xs bg-black text-white rounded-md hover:bg-gray-800"
              >
                + Add to Sequence
              </button>
              <a
                href={previewAsset.signedUrl!}
                download={previewAsset.name}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 text-xs border border-gray-300 rounded-md hover:bg-gray-50"
              >
                Download
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Unified Asset Studio Modal */}
      {studioAsset && (
        <AssetStudioModal
          asset={studioAsset}
          onClose={() => setStudioAsset(null)}
          onSaveFinal={handleSaveProcessedAsset}
        />
      )}

      {/* Micro-Edit Modals
      {blurAsset && (
        <QuickBlurEditor
          asset={blurAsset}
          onClose={() => setBlurAsset(null)}
          onSave={handleSaveProcessedAsset}
        />
      )}

      {adjustAsset && (
        <QuickAdjustEditor
          asset={adjustAsset}
          onClose={() => setAdjustAsset(null)}
          onSave={handleSaveProcessedAsset}
        />
      )} */}
    </div>
  )
}