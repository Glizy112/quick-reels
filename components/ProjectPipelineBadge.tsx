'use client'

import { useState, useEffect } from 'react'
import type { PipelineStage } from './ProjectPipelineBar'

const STAGE_STYLES: Record<PipelineStage, string> = {
  Idea: 'bg-gray-100 text-gray-700',
  'In Progress': 'bg-amber-50 text-amber-800',
  Ready: 'bg-emerald-50 text-emerald-800',
  Posted: 'bg-blue-50 text-blue-800',
}

export default function ProjectPipelineBadge({ projectId }: { projectId: string }) {
  const [stage, setStage] = useState<PipelineStage>('In Progress')
  const [publishDate, setPublishDate] = useState<string>('')

  useEffect(() => {
    const saved = localStorage.getItem(`project-pipeline-${projectId}`)
    if (saved) {
      try {
        const parsed = JSON.parse(saved)
        if (parsed.stage) setStage(parsed.stage)
        if (parsed.publishDate) setPublishDate(parsed.publishDate)
      } catch {}
    }
  }, [projectId])

  return (
    <div className="flex flex-col items-end gap-2">
      <span
        className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${STAGE_STYLES[stage]}`}
      >
        {stage}
      </span>
      {publishDate && (
        <span className="text-[11px] text-gray-400">Due {publishDate}</span>
      )}
    </div>
  )
}