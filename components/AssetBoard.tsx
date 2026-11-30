'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import AssetStudioModal from './AssetStudioModal'
import CommandPaletteAgent from './CommandPaletteAgent'
import SequenceExporter from './SequenceExporter'
import IntroOutroModal from './IntroOutroModal'
import { StudioAtomicStep } from '@/app/api/agent/route'

export type AssetTag = 'None' | 'Primary' | 'Secondary' | 'B-Roll' | 'Final'

export interface AssetItem {
  id: string
  name: string
  file_path: string
  file_type: string
  signedUrl: string | null
  tag?: AssetTag | string | null
  sort_order?: number | null
  type: string
}

export interface SequenceClip {
  uid: string
  assetId: string
  durationSec: number
}

interface AssetBoardProps {
  projectId: string
  projectTitle?: string
  assets: AssetItem[]
}

const TAG_OPTIONS: AssetTag[] = ['None', 'Primary', 'Secondary', 'B-Roll', 'Final']

const TAG_STYLES: Record<AssetTag, string> = {
  None: 'bg-gray-100 text-gray-500 border-gray-200',
  Primary: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Secondary: 'bg-amber-50 text-amber-800 border-amber-200',
  'B-Roll': 'bg-sky-50 text-sky-700 border-sky-200',
  Final: 'bg-emerald-50 text-emerald-700 border-emerald-200',
}

export default function AssetBoard({
  projectId,
  projectTitle = 'Untitled Project',
  assets,
}: AssetBoardProps) {
  // Local optimistic copy of assets so rename, tags & drag-reorder feel instant
  const [boardAssets, setBoardAssets] = useState<AssetItem[]>(assets)

  // Inline rename state
  const [editingNameId, setEditingNameId] = useState<string | null>(null)
  const [draftName, setDraftName] = useState<string>('')

  // Drag-and-drop state
  const [draggedAssetId, setDraggedAssetId] = useState<string | null>(null)
  const [dragOverAssetId, setDragOverAssetId] = useState<string | null>(null)
  const [isDraggingOverSequence, setIsDraggingOverSequence] = useState(false)

  // Modals & delete state
  const [studioAsset, setStudioAsset] = useState<AssetItem | null>(null)
  const [previewAsset, setPreviewAsset] = useState<AssetItem | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [isIntroOutroOpen, setIsIntroOutroOpen] = useState(false)

  // Sequence state
  const [sequence, setSequence] = useState<SequenceClip[]>([])
  const [isSequenceReady, setIsSequenceReady] = useState(false)

  // Studio Preset State
  const [studioTab, setStudioTab] = useState<'crop' | 'zoom' | 'blur' | 'adjust'>('crop')
  const [studioPreset, setStudioPreset] = useState<Record<string, any> | undefined>(undefined)

  const [queuedAgentSteps, setQueuedAgentSteps] = useState<StudioAtomicStep[] | undefined>(undefined)

  const router = useRouter()
  const supabase = createClient()

  type CanvaAspect = '9:16' | '1:1' | '16:9'

  const [canvaAspect, setCanvaAspect] = useState<CanvaAspect>('9:16')
  const [isSendingToCanva, setIsSendingToCanva] = useState(false)
  const [canvaToast, setCanvaToast] = useState<string | null>(null)
  const [canvaEditUrl, setCanvaEditUrl] = useState<string | null>(null)

  const [activeCanvaDesign, setActiveCanvaDesign] = useState<{
    designId: string
    title: string
    isVideo: boolean
  } | null>(null)
  const [isPullingFromCanva, setIsPullingFromCanva] = useState(false)

  async function handleOpenInCanva(asset: AssetItem) {
    if (!asset.signedUrl || isSendingToCanva) return

    try {
      setIsSendingToCanva(true)
      setCanvaEditUrl(null)
      setCanvaToast(
        `Uploading "${asset.name}" & creating ${canvaAspect} Canva design...`
      )

      const res = await fetch('/api/integrations/canva/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assetName: asset.name,
          signedUrl: asset.signedUrl,
          aspect: canvaAspect,
        }),
      })

      const data = await res.json()

      if (data.designId) {
        setActiveCanvaDesign({
          designId: data.designId,
          title: asset.name.replace(/\.[^/.]+$/, ''),
          isVideo: asset.type === 'video' || /\.(mp4|webm|mov)$/i.test(asset.name),
        })
      }

      if (res.status === 401 && data.needsAuth) {
        window.location.href = `/api/integrations/canva/auth?returnTo=${encodeURIComponent(
          window.location.pathname
        )}`
        return
      }

      if (!res.ok) {
        throw new Error(data.error || 'Canva handoff failed')
      }
      setCanvaEditUrl(data.editUrl || null)
      setCanvaToast(
        `Created ${canvaAspect} Canva design with "${asset.name}"!`
      )
      // setCanvaToast(
      //   `Opened "${asset.name}" directly inside Canva (${canvaAspect})!`
      // )
      if (data.editUrl) {
        window.open(data.editUrl, '_blank', 'noopener,noreferrer')
      }
    } catch (err: any) {
      setCanvaToast(err.message || 'Could not send asset to Canva')
    } finally {
      setIsSendingToCanva(false)
    }
  }

  async function handlePullFromCanva() {
    if (!activeCanvaDesign || isPullingFromCanva) return

    try {
      setIsPullingFromCanva(true)
      setCanvaToast(
        `Rendering & importing "${activeCanvaDesign.title}" from Canva...`
      )

      const res = await fetch('/api/integrations/canva/pull', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          designId: activeCanvaDesign.designId,
          projectId,
          designTitle: activeCanvaDesign.title,
          format: activeCanvaDesign.isVideo ? 'mp4' : 'png',
        }),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to import from Canva')

      setCanvaToast(
        `Imported "${data.asset.name}" back onto your Asset Board!`
      )
      setActiveCanvaDesign(null)
      // Trigger your existing asset list reload / router.refresh()
      router.refresh()
    } catch (err: any) {
      setCanvaToast(err.message || 'Could not import from Canva')
    } finally {
      setIsPullingFromCanva(false)
    }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('canva_connected') === '1') {
      setCanvaToast('Canva account connected! Select any asset and click "Open in Canva ↗".')
      window.history.replaceState({}, '', window.location.pathname)
    } else if (params.get('canva_error')) {
      setCanvaToast(`Canva connection error: ${params.get('canva_error')}`)
      window.history.replaceState({}, '', window.location.pathname)
    }
  }, [])

  // Sync when server props refresh (e.g. after upload or delete)
  useEffect(() => {
    setBoardAssets(assets)
  }, [assets])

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

  // Auto-scroll window when dragging an asset near top or bottom edges of viewport
  useEffect(() => {
    if (!draggedAssetId) return

    let scrollSpeed = 0
    let rafId: number | null = null

    const scrollLoop = () => {
      if (scrollSpeed !== 0) {
        window.scrollBy(0, scrollSpeed)
      }
      rafId = requestAnimationFrame(scrollLoop)
    }
    rafId = requestAnimationFrame(scrollLoop)

    const handleWindowDragOver = (e: DragEvent) => {
      const edgeThreshold = 110 // px from top/bottom edge
      const maxSpeed = 18
      const y = e.clientY
      const vh = window.innerHeight

      if (y < edgeThreshold) {
        // Closer to top edge = faster upward scroll
        const intensity = 1 - y / edgeThreshold
        scrollSpeed = -Math.ceil(maxSpeed * intensity)
      } else if (y > vh - edgeThreshold) {
        // Closer to bottom edge = faster downward scroll
        const intensity = 1 - (vh - y) / edgeThreshold
        scrollSpeed = Math.ceil(maxSpeed * intensity)
      } else {
        scrollSpeed = 0
      }
    }

    const stopScroll = () => {
      scrollSpeed = 0
    }

    window.addEventListener('dragover', handleWindowDragOver)
    window.addEventListener('drop', stopScroll)
    window.addEventListener('dragend', stopScroll)

    return () => {
      if (rafId) cancelAnimationFrame(rafId)
      window.removeEventListener('dragover', handleWindowDragOver)
      window.removeEventListener('drop', stopScroll)
      window.removeEventListener('dragend', stopScroll)
    }
  }, [draggedAssetId])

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
      durationSec: asset.file_type.startsWith('image/') ? 3 : 0,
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

  // --- INLINE RENAME ---
  function startRenaming(asset: AssetItem) {
    setEditingNameId(asset.id)
    setDraftName(asset.name)
  }

  async function commitRename(asset: AssetItem) {
    const trimmed = draftName.trim()
    setEditingNameId(null)

    if (!trimmed || trimmed === asset.name) return

    // Preserve extension if user accidentally removed it
    const originalExtMatch = asset.name.match(/(\.[^.]+)$/)
    const finalName =
      originalExtMatch && !trimmed.includes('.')
        ? `${trimmed}${originalExtMatch[1]}`
        : trimmed

    setBoardAssets((prev) =>
      prev.map((a) => (a.id === asset.id ? { ...a, name: finalName } : a))
    )

    const { error } = await supabase
      .from('assets')
      .update({ name: finalName })
      .eq('id', asset.id)

    if (error) {
      console.error('Rename failed:', error)
      setBoardAssets(assets)
    } else {
      router.refresh()
    }
  }

  // --- TAGGING ---
  async function handleTagChange(assetId: string, newTag: AssetTag) {
    setBoardAssets((prev) =>
      prev.map((a) => (a.id === assetId ? { ...a, tag: newTag } : a))
    )

    const { error } = await supabase
      .from('assets')
      .update({ tag: newTag })
      .eq('id', assetId)

    if (error) {
      console.error('Tag update failed:', error)
      setBoardAssets(assets)
    } else {
      router.refresh()
    }
  }

  // --- DRAG AND DROP (BOARD REORDER + DRAG INTO SEQUENCE) ---
  function handleDragStart(e: React.DragEvent, assetId: string) {
    setDraggedAssetId(assetId)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', assetId)
  }

  function handleDragEnd() {
    setDraggedAssetId(null)
    setDragOverAssetId(null)
    setIsDraggingOverSequence(false)
  }

  async function handleDropOnAssetCard(e: React.DragEvent, targetAssetId: string) {
    e.preventDefault()
    const sourceId = draggedAssetId || e.dataTransfer.getData('text/plain')
    setDragOverAssetId(null)
    setDraggedAssetId(null)

    if (!sourceId || sourceId === targetAssetId) return

    const oldIndex = boardAssets.findIndex((a) => a.id === sourceId)
    const newIndex = boardAssets.findIndex((a) => a.id === targetAssetId)
    if (oldIndex === -1 || newIndex === -1) return

    const reordered = [...boardAssets]
    const [moved] = reordered.splice(oldIndex, 1)
    reordered.splice(newIndex, 0, moved)

    const withOrders = reordered.map((item, index) => ({
      ...item,
      sort_order: index,
    }))
    setBoardAssets(withOrders)

    // Persist updated sort_order to Supabase
    await Promise.all(
      withOrders.map((item) =>
        supabase
          .from('assets')
          .update({ sort_order: item.sort_order })
          .eq('id', item.id)
      )
    )
    router.refresh()
  }

  function handleDropOnSequenceZone(e: React.DragEvent) {
    e.preventDefault()
    const sourceId = draggedAssetId || e.dataTransfer.getData('text/plain')
    setIsDraggingOverSequence(false)
    setDraggedAssetId(null)

    if (!sourceId) return
    const asset = boardAssets.find((a) => a.id === sourceId)
    if (asset) {
      addToSequence(asset)
    }
  }

  // --- DELETE & SAVE ---
  async function handleDeleteAsset(asset: AssetItem) {
    try {
      setDeletingId(asset.id)
      if (asset.file_path) {
        await supabase.storage.from('project-assets').remove([asset.file_path])
      }
      const { error } = await supabase.from('assets').delete().eq('id', asset.id)
      if (error) throw error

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

  async function handleSaveProcessedAsset(file: File): Promise<AssetItem | null> {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')

    const filePath = `${user.id}/${projectId}/${file.name}`

    const { error: uploadError } = await supabase.storage
      .from('project-assets')
      .upload(filePath, file)
    if (uploadError) throw uploadError

    const { data: inserted, error: dbError } = await supabase.from('assets').insert({
      project_id: projectId,
      user_id: user.id,
      name: file.name,
      file_path: filePath,
      file_type: file.type,
      size: file.size,
      tag: 'None',
      sort_order: boardAssets.length,
    }).select('*').single()
    if (dbError) throw dbError

    const { data: signed } = await supabase.storage
      .from('project-assets')
      .createSignedUrl(filePath, 3600)

    const newItem: AssetItem = {
      ...inserted,
      signedUrl: signed?.signedUrl || null,
    }

    setBoardAssets((prev) => [...prev, newItem])

    router.refresh()
    return newItem
  }

  function handleTriggerRecorderFromAgent() {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const validSequence = sequence
    .map((clip) => ({
      clip,
      asset: boardAssets.find((a) => a.id === clip.assetId),
    }))
    .filter((entry): entry is { clip: SequenceClip; asset: AssetItem } => Boolean(entry.asset))

  return (
    <div className="space-y-6 mt-6">
      {/* Agent Command Bar */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-gray-400">Workspace Assistant Ready</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsIntroOutroOpen(true)}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-gray-200 text-gray-700 hover:border-black rounded-lg transition"
          >
            + Intro / Outro Card
          </button>
          <CommandPaletteAgent
            projectTitle={projectTitle}
            assets={boardAssets}
            //onSaveExtractedFrame={handleSaveProcessedAsset}
            onSaveProcessedAsset={handleSaveProcessedAsset}
            onRunStudioAgentSteps={(asset, steps) => {
              setQueuedAgentSteps(steps)
              setStudioAsset(asset)
            }}
            // onOpenStudio={(asset) => {
            //   const full = boardAssets.find((a) => a.id === asset.id)
            //   if (full) setStudioAsset(full)
            // }}
            // onAddToSequence={(asset) => {
            //   const full = boardAssets.find((a) => a.id === asset.id)
            //   if (full) addToSequence(full)
            // }}
            // onTriggerRecorder={handleTriggerRecorderFromAgent}
            
            //To be checkout just in a bit
            // onOpenStudioWithPreset={(asset, options) => {
            //   setStudioTab(options?.activeTab || 'crop')
            //   setStudioPreset(options?.preset)
            //   setStudioAsset(asset)
            // }}
            onAddToSequence={(asset, durationSec) => {
              const newClip: SequenceClip = {
                uid: `${asset.id}-${Date.now()}`,
                assetId: asset.id,
                durationSec:
                  durationSec ?? (asset.file_type.startsWith('image/') ? 3 : 0),
              }
              persistSequence([...sequence, newClip], false)
            }}
            onOpenIntroOutro={() => setIsIntroOutroOpen(true)}
            onTriggerRecorder={handleTriggerRecorderFromAgent}
          />
          {canvaToast && (
            <div className="flex items-center justify-between gap-3 bg-indigo-50 border border-indigo-200 text-indigo-950 text-xs px-4 py-3 rounded-xl">
              <div className="flex flex-wrap items-center gap-2">
                <span>{canvaToast}</span>
                {canvaEditUrl && (
                  <a
                    href={canvaEditUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold underline text-indigo-700 hover:text-indigo-950"
                  >
                    Open Design in Canva ↗
                  </a>
                )}
              </div>
              {
              <button
                type="button"
                onClick={handlePullFromCanva}
                className="text-indigo-500 hover:text-indigo-900 font-medium shrink-0 cursor-pointer"
              >
                Sync Design ↓
              </button>
              }
              <button
                type="button"
                onClick={() => { setCanvaToast(null); setCanvaEditUrl(null); }}
                className="text-indigo-500 hover:text-indigo-900 font-medium shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 1. ORDERED STRUCTURE VIEW + EXPORT (Also acts as a Drag-and-Drop target) */}
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setIsDraggingOverSequence(true)
        }}
        onDragLeave={() => setIsDraggingOverSequence(false)}
        onDrop={handleDropOnSequenceZone}
        className={`bg-white border rounded-xl p-6 transition ${
          isDraggingOverSequence
            ? 'border-black ring-2 ring-black/10 bg-gray-50/60'
            : 'border-gray-200'
        }`}
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-medium text-gray-800">
              Short Structure ({validSequence.length} clips)
            </h2>
            <p className="text-xs text-gray-400">
              Drag assets here or click <strong>+ Sequence</strong> to arrange your cut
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
            Drag any asset card into this box or click <strong>+ Sequence</strong> below.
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

        <SequenceExporter
          projectTitle={projectTitle}
          sequence={validSequence}
          //onSaveFinalToProject={handleSaveProcessedAsset}
          onSaveFinalToProject={async (file) => {
            await handleSaveProcessedAsset(file)
          }}
        />
      </div>

      {/* 2. ASSET BOARD (Drag-to-Reorder + Inline Rename + Tagging) */}
      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-medium text-gray-700">
            Assets ({boardAssets.length})
          </h2>
          {boardAssets.length > 1 && (
            <span className="text-[11px] text-gray-400">
              Tip: Drag cards to reorder or drop into Short Structure above
            </span>
          )}
        </div>

        {boardAssets.length === 0 ? (
          <div className="text-center py-16 text-gray-400 text-sm">
            No assets yet. Upload your first video or image above.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {boardAssets.map((asset) => {
              const currentTag = (
                TAG_OPTIONS.includes(asset.tag as AssetTag) ? asset.tag : 'None'
              ) as AssetTag
              const isBeingDragged = draggedAssetId === asset.id
              const isDropTarget = dragOverAssetId === asset.id

              return (
                <div
                  key={asset.id}
                  draggable={editingNameId !== asset.id}
                  onDragStart={(e) => handleDragStart(e, asset.id)}
                  onDragOver={(e) => {
                    e.preventDefault()
                    if (draggedAssetId && draggedAssetId !== asset.id) {
                      setDragOverAssetId(asset.id)
                    }
                  }}
                  onDragLeave={() => {
                    if (dragOverAssetId === asset.id) setDragOverAssetId(null)
                  }}
                  onDrop={(e) => handleDropOnAssetCard(e, asset.id)}
                  onDragEnd={handleDragEnd}
                  className={`group border rounded-lg overflow-hidden bg-gray-50 flex flex-col transition ${
                    isBeingDragged
                      ? 'opacity-40 border-dashed border-gray-400'
                      : isDropTarget
                      ? 'border-black ring-2 ring-black/15 scale-[1.01]'
                      : 'border-gray-200'
                  }`}
                >
                  {/* Thumbnail Area */}
                  <div
                    onClick={() => setPreviewAsset(asset)}
                    className="aspect-video bg-gray-100 flex items-center justify-center relative cursor-pointer"
                  >
                    {asset.file_type.startsWith('image/') && asset.signedUrl ? (
                      <img
                        src={asset.signedUrl}
                        alt={asset.name}
                        className="w-full h-full object-cover pointer-events-none"
                      />
                    ) : asset.file_type.startsWith('video/') && asset.signedUrl ? (
                      <video
                        src={asset.signedUrl}
                        className="w-full h-full object-cover pointer-events-none"
                        muted
                      />
                    ) : (
                      <div className="text-xs text-gray-500">Preview unavailable</div>
                    )}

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

                    {/* Top-right Studio Edit Trigger */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        setStudioAsset(asset)
                      }}
                      className="absolute top-2 right-2 bg-black/75 hover:bg-black text-white text-[11px] px-2.5 py-1 rounded-md opacity-95 sm:opacity-0 sm:group-hover:opacity-100 transition"
                    >
                      Edit
                    </button>

                    {/* Drag Handle Badge (bottom-left) */}
                    <span
                      title="Drag to reorder or drop into Short Structure"
                      className="absolute bottom-1.5 left-1.5 bg-black/60 text-white/90 text-[10px] px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition cursor-grab"
                    >
                      ⋮⋮
                    </span>
                  </div>

                  {/* Card Footer: Inline Rename + Tag Selector + Sequence Action */}
                  <div className="p-2.5 space-y-2">
                    {/* Inline Editable Filename */}
                    {editingNameId === asset.id ? (
                      <input
                        type="text"
                        autoFocus
                        value={draftName}
                        onChange={(e) => setDraftName(e.target.value)}
                        onBlur={() => commitRename(asset)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitRename(asset)
                          if (e.key === 'Escape') setEditingNameId(null)
                        }}
                        className="w-full text-xs text-gray-900 bg-white border border-black rounded px-1.5 py-0.5 focus:outline-none"
                      />
                    ) : (
                      <div className="flex items-center justify-between gap-1 group/name">
                        <p
                          onClick={() => startRenaming(asset)}
                          title="Click to rename"
                          className="text-xs truncate text-gray-700 cursor-text hover:text-black flex-1"
                        >
                          {asset.name}
                        </p>
                        <button
                          type="button"
                          onClick={() => startRenaming(asset)}
                          title="Rename asset"
                          className="text-[10px] text-gray-400 hover:text-gray-800 opacity-0 group-hover/name:opacity-100 transition shrink-0"
                        >
                          ✎
                        </button>
                      </div>
                    )}

                    {/* Bottom Row: Tag Pill Dropdown + Add to Sequence */}
                    <div className="flex items-center justify-between gap-1.5">
                      <select
                        value={currentTag}
                        onChange={(e) =>
                          handleTagChange(asset.id, e.target.value as AssetTag)
                        }
                        aria-label="Asset tag"
                        className={`text-[10px] font-medium px-2 py-0.5 rounded-full border cursor-pointer focus:outline-none ${TAG_STYLES[currentTag]}`}
                      >
                        {TAG_OPTIONS.map((tagOption) => (
                          <option key={tagOption} value={tagOption} className="bg-white text-gray-800">
                            {tagOption === 'None' ? '+ Tag' : tagOption}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => addToSequence(asset)}
                        className="shrink-0 text-[11px] font-medium text-gray-700 bg-white border border-gray-200 hover:border-black px-2 py-0.5 rounded transition"
                      >
                        + Sequence
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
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
              <div className="flex items-center gap-2 min-w-0">
                <p className="text-xs font-medium text-gray-800 truncate">
                  {previewAsset.name}
                </p>
                {previewAsset.tag && previewAsset.tag !== 'None' && (
                  <span
                    className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${
                      TAG_STYLES[(previewAsset.tag as AssetTag) || 'None']
                    }`}
                  >
                    {previewAsset.tag}
                  </span>
                )}
              </div>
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
            
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-gray-100">
              {/* Left: Direct Canva Connect API Push */}
              <div className="flex items-center gap-2">
                <select
                  value={canvaAspect}
                  onChange={(e) => setCanvaAspect(e.target.value as CanvaAspect)}
                  aria-label="Canva design aspect ratio"
                  className="text-xs border border-gray-200 rounded-md px-2 py-1.5 bg-gray-50 text-gray-700"
                >
                  <option value="9:16">9:16 Reel / Short</option>
                  <option value="1:1">1:1 Square</option>
                  <option value="16:9">16:9 Landscape</option>
                </select>

                <button
                  type="button"
                  disabled={isSendingToCanva || !previewAsset.signedUrl}
                  onClick={() => handleOpenInCanva(previewAsset)}
                  className="px-3 py-1.5 text-xs font-medium bg-[#00C4CC]/15 text-[#006B70] border border-[#00C4CC]/40 hover:bg-[#00C4CC]/25 rounded-md transition disabled:opacity-50"
                >
                  {isSendingToCanva ? 'Sending to Canva...' : 'Open in Canva ↗'}
                </button>
              </div>
              <div className="flex justify-end gap-2">
                {previewAsset.signedUrl && (
                  <a
                    href={previewAsset.signedUrl}
                    download={previewAsset.name}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 text-xs border border-gray-300 rounded-md hover:bg-gray-50"
                  >
                    Download
                  </a>
                )}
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
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Unified Asset Studio Modal */}
      {studioAsset && (
        <AssetStudioModal
          asset={studioAsset}
          initialTab={studioTab}
          //initialPreset={studioPreset}
          queuedAgentSteps={queuedAgentSteps}
          onClose={() => {
            setStudioAsset(null)
            setQueuedAgentSteps(undefined)
            //setStudioPreset(undefined)
          }}
          //onClose={() => setStudioAsset(null)}
          //onSaveFinal={handleSaveProcessedAsset}
          onSaveFinal={async (file) => {
            await handleSaveProcessedAsset(file)
          }}
          onSaveFinalAndGetAsset={async (file, addToSequenceAfter) => {
            const created = await handleSaveProcessedAsset(file)
            if (created && addToSequenceAfter) {
              const newClip: SequenceClip = {
                uid: `${created.id}-${Date.now()}`,
                assetId: created.id,
                durationSec: created.file_type.startsWith('image/') ? 3 : 0,
              }
              persistSequence([...sequence, newClip], false)
            }
          }}
        />
      )}

      {/* Intro/Outro Card Creator Modal */}
      {isIntroOutroOpen && (
        <IntroOutroModal
          defaultTitle={projectTitle}
          onClose={() => setIsIntroOutroOpen(false)}
          //onSaveCard={handleSaveProcessedAsset}
          onSaveCard={async (file) => {
            await handleSaveProcessedAsset(file)
          }}
        />
      )}
    </div>
  )
}