'use client'

import { useState, useEffect } from 'react'

export type PipelineStage = 'Idea' | 'In Progress' | 'Ready' | 'Posted'

const STAGES: { id: PipelineStage; badgeClass: string }[] = [
  { id: 'Idea', badgeClass: 'bg-gray-100 text-gray-700 border-gray-200' },
  { id: 'In Progress', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  { id: 'Ready', badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  { id: 'Posted', badgeClass: 'bg-blue-50 text-blue-800 border-blue-200' },
]

interface ProjectPipelineBarProps {
  projectId: string
}

export default function ProjectPipelineBar({ projectId }: ProjectPipelineBarProps) {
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

  function updatePipeline(nextStage: PipelineStage, nextDate: string) {
    setStage(nextStage)
    setPublishDate(nextDate)
    localStorage.setItem(
      `project-pipeline-${projectId}`,
      JSON.stringify({ stage: nextStage, publishDate: nextDate })
    )
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-gray-200 rounded-xl px-4 py-3 mb-6">
      {/* Stage Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-gray-400 mr-1.5">Pipeline:</span>
        {STAGES.map((item) => {
          const active = stage === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => updatePipeline(item.id, publishDate)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium border transition ${
                active
                  ? `${item.badgeClass} shadow-2xs`
                  : 'border-transparent text-gray-500 hover:bg-gray-50'
              }`}
            >
              {item.id}
            </button>
          )
        })}
      </div>

      {/* Planned Publish Date */}
      <div className="flex items-center gap-2">
        <label htmlFor={`pub-date-${projectId}`} className="text-xs text-gray-400">
          Target Date:
        </label>
        <input
          id={`pub-date-${projectId}`}
          type="date"
          value={publishDate}
          onChange={(e) => updatePipeline(stage, e.target.value)}
          className="text-xs border border-gray-200 rounded-md px-2.5 py-1 text-gray-700 bg-gray-50 focus:bg-white focus:outline-none focus:border-gray-400"
        />
      </div>
    </div>
  )
}