'use client'

import { useState } from 'react'

interface OnboardingModalProps {
  onClose: () => void
  onCreateFirstProject: () => void
}

const STEPS = [
  {
    step: '01',
    title: 'Your Calm Project Brain for Short Videos',
    description:
      'Every short gets its own dedicated workspace. Record your screen directly in 9:16, drag in images or stock clips, and tag assets as Primary, B-Roll, or Final.',
    tip: 'Tip: Drag any file from your computer straight onto the upload zone.',
  },
  {
    step: '02',
    title: 'Non-Destructive Asset Studio',
    description:
      'Click Edit on any asset to crop to 9:16, zoom in/out with ambient blur fill, mask sensitive info, and toggle Reels/Shorts safe-zone guides—with full Undo/Redo.',
    tip: 'Tip: Your original recordings are never overwritten; edits save as new assets.',
  },
  {
    step: '03',
    title: 'Sequence, Export, or Finish Anywhere',
    description:
      'Drag clips into Short Structure to order your cut, export a stitched video or zipped asset pack for CapCut/Premiere, and track publishing dates on the Calendar.',
    tip: 'Tip: Press Cmd+K / Ctrl+K inside any project to run multi-step edits with AI.',
  },
]

export default function OnboardingModal({
  onClose,
  onCreateFirstProject,
}: OnboardingModalProps) {
  const [stepIndex, setStepIndex] = useState(0)
  const current = STEPS[stepIndex]
  const isLast = stepIndex === STEPS.length - 1

  function handleDismiss() {
    localStorage.setItem('shortbrain-onboarding-v1', 'seen')
    onClose()
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-200 space-y-5">
        {/* Progress Dots */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            {STEPS.map((s, idx) => (
              <button
                key={s.step}
                type="button"
                onClick={() => setStepIndex(idx)}
                className={`h-1.5 rounded-full transition-all ${
                  idx === stepIndex ? 'w-7 bg-black' : 'w-2 bg-gray-200'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={handleDismiss}
            className="text-xs text-gray-400 hover:text-gray-700"
          >
            Skip
          </button>
        </div>

        {/* Step Content */}
        <div className="space-y-2.5 pt-1">
          <span className="inline-block text-[11px] font-semibold tracking-wider text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-full">
            STEP {current.step} OF 03
          </span>
          <h2 className="text-lg font-semibold text-gray-900">{current.title}</h2>
          <p className="text-sm text-gray-600 leading-relaxed">
            {current.description}
          </p>
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 text-xs text-gray-600">
            {current.tip}
          </div>
        </div>

        {/* Navigation Footer */}
        <div className="flex items-center justify-between pt-2 border-t border-gray-100">
          <button
            type="button"
            disabled={stepIndex === 0}
            onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
            className="px-3 py-1.5 text-xs text-gray-600 hover:text-black disabled:opacity-30"
          >
            ← Back
          </button>

          {isLast ? (
            <button
              type="button"
              onClick={() => {
                handleDismiss()
                onCreateFirstProject()
              }}
              className="px-4 py-2 text-xs font-medium bg-black text-white rounded-lg hover:bg-gray-800 transition"
            >
              Create Your First Short →
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStepIndex((i) => i + 1)}
              className="px-4 py-2 text-xs font-medium bg-black text-white rounded-lg hover:bg-gray-800 transition"
            >
              Next →
            </button>
          )}
        </div>
      </div>
    </div>
  )
}