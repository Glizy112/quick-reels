'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import ContentCalendar, { type CalendarProject } from './ContentCalendar'
import OnboardingModal from './OnboardingModal'

interface DashboardShellProps {
  userEmail?: string
  projects: CalendarProject[]
}

export default function DashboardShell({
  userEmail,
  projects,
}: DashboardShellProps) {
  const [activeView, setActiveView] = useState<'board' | 'calendar'>('board')
  const [showOnboarding, setShowOnboarding] = useState(false)

  // New project creation state
  const [isCreating, setIsCreating] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newScheduledDate, setNewScheduledDate] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)

  const supabase = createClient()
  const router = useRouter()

  // Show onboarding automatically on first visit (or when user has 0 projects)
  useEffect(() => {
    const seen = localStorage.getItem('shortbrain-onboarding-v1')
    if (!seen) {
      setShowOnboarding(true)
    }
  }, [])

  async function handleLogout() {
    try {
      setLoggingOut(true)
      await supabase.auth.signOut()
      router.push('/login')
      router.refresh()
    } catch (err) {
      console.error('Logout failed:', err)
      setLoggingOut(false)
    }
  }

  async function handleCreateProject(e: React.FormEvent) {
    e.preventDefault()
    if (!newTitle.trim() || submitting) return

    try {
      setSubmitting(true)
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error('Not authenticated')

      const { data: created, error } = await supabase
        .from('projects')
        .insert({
          user_id: user.id,
          title: newTitle.trim(),
          scheduled_date: newScheduledDate || null,
          status: newScheduledDate ? 'Scheduled' : 'In Progress',
        })
        .select('id')
        .single()

      if (error) throw error

      setNewTitle('')
      setNewScheduledDate('')
      setIsCreating(false)
      router.refresh()

      if (created?.id) {
        router.push(`/projects/${created.id}`)
      }
    } catch (err) {
      console.error('Project creation failed:', err)
    } finally {
      setSubmitting(false)
    }
  }

  function handleQuickCreateForDate(isoDate: string) {
    setNewScheduledDate(isoDate)
    setIsCreating(true)
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-gray-900">
      {/* Top Workspace Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <span className="font-semibold text-sm tracking-tight text-gray-900">
              ShortBrain
            </span>

            {/* Board / Calendar Switcher */}
            <nav className="flex items-center bg-gray-100 p-0.5 rounded-lg">
              <button
                type="button"
                onClick={() => setActiveView('board')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition ${
                  activeView === 'board'
                    ? 'bg-white text-gray-900 shadow-xs'
                    : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                Projects ({projects.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveView('calendar')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition ${
                  activeView === 'calendar'
                    ? 'bg-white text-gray-900 shadow-xs'
                    : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                Calendar
              </button>
            </nav>
          </div>

          {/* Right Controls: Quick Guide + User Email + Logout */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowOnboarding(true)}
              className="text-xs text-gray-500 hover:text-gray-900 px-2 py-1 rounded-md hover:bg-gray-100 transition"
            >
              ? Quick Guide
            </button>

            {userEmail && (
              <span className="hidden sm:inline text-xs text-gray-400 truncate max-w-45">
                {userEmail}
              </span>
            )}

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="px-3 py-1.5 text-xs font-medium border border-gray-200 rounded-lg text-gray-700 hover:border-gray-400 hover:bg-gray-50 transition disabled:opacity-50"
            >
              {loggingOut ? 'Signing out...' : 'Log out'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-6xl mx-auto px-6 py-8 space-y-6">
        {/* Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-gray-900">
              {activeView === 'board' ? 'Your Short Projects' : 'Content Calendar'}
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              {activeView === 'board'
                ? 'Select a project workspace to record, stage assets, and export'
                : 'Plan, schedule, and reschedule your short-form releases'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setNewScheduledDate('')
              setIsCreating((prev) => !prev)
            }}
            className="px-4 py-2 text-xs font-medium bg-black text-white rounded-lg hover:bg-gray-800 transition"
          >
            + New Short Project
          </button>
        </div>

        {/* Inline New Project Form */}
        {isCreating && (
          <form
            onSubmit={handleCreateProject}
            className="bg-white border border-gray-200 rounded-xl p-4 flex flex-wrap items-end gap-3 shadow-xs"
          >
            <div className="flex-1 min-w-55">
              <label className="block text-[11px] font-medium text-gray-600 mb-1">
                Short Title / Hook Idea
              </label>
              <input
                type="text"
                autoFocus
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g., 3 AI Tricks for Faster Editing"
                className="w-full text-sm border border-gray-300 rounded-lg px-3 py-1.5 focus:outline-none focus:border-black"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-gray-600 mb-1">
                Target Publish Date (Optional)
              </label>
              <input
                type="date"
                value={newScheduledDate}
                onChange={(e) => setNewScheduledDate(e.target.value)}
                className="text-xs border border-gray-300 rounded-lg px-3 py-2 bg-white"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="px-3 py-2 text-xs border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !newTitle.trim()}
                className="px-4 py-2 text-xs font-medium bg-black text-white rounded-lg hover:bg-gray-800 disabled:opacity-50"
              >
                {submitting ? 'Creating...' : 'Create Workspace'}
              </button>
            </div>
          </form>
        )}

        {/* View 1: Project Cards Grid */}
        {activeView === 'board' ? (
          projects.length === 0 ? (
            <div className="bg-white border border-dashed border-gray-300 rounded-2xl py-16 px-6 text-center space-y-3">
              <p className="text-sm font-medium text-gray-800">
                No short projects yet
              </p>
              <p className="text-xs text-gray-500 max-w-sm mx-auto">
                Create your first project workspace to record your screen, upload clips, and organize your cut.
              </p>
              <button
                type="button"
                onClick={() => setIsCreating(true)}
                className="px-4 py-2 text-xs font-medium bg-black text-white rounded-lg hover:bg-gray-800"
              >
                + Create First Project
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {projects.map((proj) => (
                <Link
                  key={proj.id}
                  href={`/projects/${proj.id}`}
                  className="bg-white border border-gray-200 hover:border-black rounded-xl p-5 flex flex-col justify-between gap-4 transition group"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
                        {proj.status || 'In Progress'}
                      </span>
                      {proj.scheduled_date && (
                        <span className="text-[11px] text-indigo-600 font-medium">
                          📅 {proj.scheduled_date}
                        </span>
                      )}
                    </div>
                    <h2 className="text-sm font-semibold text-gray-900 group-hover:underline">
                      {proj.title}
                    </h2>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-gray-400 pt-2 border-t border-gray-100">
                    <span>
                      {proj.created_at
                        ? new Date(proj.created_at).toLocaleDateString()
                        : 'Workspace'}
                    </span>
                    <span className="text-gray-700 font-medium group-hover:translate-x-0.5 transition-transform">
                      Open →
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )
        ) : (
          /* View 2: Full-Visual Calendar Grid */
          <ContentCalendar
            projects={projects}
            onQuickCreateForDate={handleQuickCreateForDate}
          />
        )}
      </main>

      {/* Beginner Onboarding Walkthrough */}
      {showOnboarding && (
        <OnboardingModal
          onClose={() => setShowOnboarding(false)}
          onCreateFirstProject={() => setIsCreating(true)}
        />
      )}
    </div>
  )
}