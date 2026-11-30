'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

export interface CalendarProject {
  id: string
  title: string
  scheduled_date?: string | null
  status?: string | null
  created_at?: string
}

interface ContentCalendarProps {
  projects: CalendarProject[]
  onQuickCreateForDate: (isoDate: string) => void
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const STATUS_BADGE: Record<string, string> = {
  Idea: 'bg-gray-100 text-gray-700 border-gray-200',
  'In Progress': 'bg-amber-50 text-amber-800 border-amber-200',
  Scheduled: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Published: 'bg-emerald-50 text-emerald-700 border-emerald-200',
}

function formatISODate(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, '0')
  const d = String(day).padStart(2, '0')
  return `${year}-${m}-${d}`
}

export default function ContentCalendar({
  projects,
  onQuickCreateForDate,
}: ContentCalendarProps) {
  const today = new Date()
  const todayISO = formatISODate(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  )

  const [currentYear, setCurrentYear] = useState(today.getFullYear())
  const [currentMonth, setCurrentMonth] = useState(today.getMonth())
  const [localProjects, setLocalProjects] = useState<CalendarProject[]>(projects)
  const [draggedProjectId, setDraggedProjectId] = useState<string | null>(null)
  const [dragOverDate, setDragOverDate] = useState<string | null>(null)

  const supabase = createClient()
  const router = useRouter()

  // Keep synced when server refreshes
  useMemo(() => {
    setLocalProjects(projects)
  }, [projects])

  const monthLabel = new Date(currentYear, currentMonth, 1).toLocaleDateString(
    'en-US',
    { month: 'long', year: 'numeric' }
  )

  // Build 35 or 42 calendar cells for the active month
  const calendarDays = useMemo(() => {
    const firstDayOfWeek = new Date(currentYear, currentMonth, 1).getDay()
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate()

    const cells: Array<{ isoDate: string | null; dayNumber: number | null }> = []

    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ isoDate: null, dayNumber: null })
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        isoDate: formatISODate(currentYear, currentMonth, d),
        dayNumber: d,
      })
    }
    while (cells.length % 7 !== 0) {
      cells.push({ isoDate: null, dayNumber: null })
    }
    return cells
  }, [currentYear, currentMonth])

  const unscheduledProjects = localProjects.filter((p) => !p.scheduled_date)

  function prevMonth() {
    if (currentMonth === 0) {
      setCurrentMonth(11)
      setCurrentYear((y) => y - 1)
    } else {
      setCurrentMonth((m) => m - 1)
    }
  }

  function nextMonth() {
    if (currentMonth === 11) {
      setCurrentMonth(0)
      setCurrentYear((y) => y + 1)
    } else {
      setCurrentMonth((m) => m + 1)
    }
  }

  function jumpToToday() {
    const now = new Date()
    setCurrentYear(now.getFullYear())
    setCurrentMonth(now.getMonth())
  }

  async function assignProjectDate(projectId: string, newDate: string | null) {
    setLocalProjects((prev) =>
      prev.map((p) =>
        p.id === projectId
          ? {
              ...p,
              scheduled_date: newDate,
              status: newDate && p.status === 'Idea' ? 'Scheduled' : p.status,
            }
          : p
      )
    )

    const updatePayload: Record<string, any> = { scheduled_date: newDate }
    const target = localProjects.find((p) => p.id === projectId)
    if (newDate && target?.status === 'Idea') {
      updatePayload.status = 'Scheduled'
    }

    const { error } = await supabase
      .from('projects')
      .update(updatePayload)
      .eq('id', projectId)

    if (error) {
      console.error('Failed to reschedule project:', error)
      setLocalProjects(projects)
    } else {
      router.refresh()
    }
  }

  return (
    <div className="space-y-5">
      {/* Unscheduled Shorts Tray */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          const pid = draggedProjectId || e.dataTransfer.getData('text/plain')
          setDraggedProjectId(null)
          if (pid) assignProjectDate(pid, null)
        }}
        className="bg-white border border-gray-200 rounded-xl p-4"
      >
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-xs font-medium text-gray-700">
            Unscheduled Shorts ({unscheduledProjects.length})
          </span>
          <span className="text-[11px] text-gray-400">
            Drag any short onto a calendar day to schedule it
          </span>
        </div>

        {unscheduledProjects.length === 0 ? (
          <p className="text-xs text-gray-400">
            All projects are scheduled on the calendar.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {unscheduledProjects.map((proj) => (
              <div
                key={proj.id}
                draggable
                onDragStart={(e) => {
                  setDraggedProjectId(proj.id)
                  e.dataTransfer.setData('text/plain', proj.id)
                }}
                onDragEnd={() => setDraggedProjectId(null)}
                className="flex items-center gap-2 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg px-3 py-1.5 text-xs cursor-grab active:cursor-grabbing"
              >
                <span className="text-gray-400">⋮⋮</span>
                <Link
                  href={`/projects/${proj.id}`}
                  className="font-medium text-gray-800 hover:underline"
                >
                  {proj.title}
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Monthly Calendar Grid */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        {/* Calendar Header Controls */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h2 className="text-base font-semibold text-gray-900">{monthLabel}</h2>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={prevMonth}
              className="px-2.5 py-1 text-xs border border-gray-200 rounded-md hover:bg-gray-50 text-gray-700"
            >
              ← Prev
            </button>
            <button
              type="button"
              onClick={jumpToToday}
              className="px-2.5 py-1 text-xs border border-gray-200 rounded-md hover:bg-gray-50 text-gray-700"
            >
              Today
            </button>
            <button
              type="button"
              onClick={nextMonth}
              className="px-2.5 py-1 text-xs border border-gray-200 rounded-md hover:bg-gray-50 text-gray-700"
            >
              Next →
            </button>
          </div>
        </div>

        {/* Day-of-Week Header */}
        <div className="grid grid-cols-7 bg-gray-50 border-b border-gray-200">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="py-2 text-center text-[11px] font-medium text-gray-500 uppercase tracking-wider"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Date Cells */}
        <div className="grid grid-cols-7 divide-x divide-y divide-gray-100">
          {calendarDays.map((cell, idx) => {
            if (!cell.isoDate || !cell.dayNumber) {
              return (
                <div
                  key={`empty-${idx}`}
                  className="min-h-28.75 bg-gray-50/40"
                />
              )
            }

            const isoDate = cell.isoDate
            const isToday = isoDate === todayISO
            const isDropHover = dragOverDate === isoDate
            const dayProjects = localProjects.filter(
              (p) => p.scheduled_date === isoDate
            )

            return (
              <div
                key={isoDate}
                onDragOver={(e) => {
                  e.preventDefault()
                  setDragOverDate(isoDate)
                }}
                onDragLeave={() => {
                  if (dragOverDate === isoDate) setDragOverDate(null)
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  const pid =
                    draggedProjectId || e.dataTransfer.getData('text/plain')
                  setDragOverDate(null)
                  setDraggedProjectId(null)
                  if (pid) assignProjectDate(pid, isoDate)
                }}
                className={`min-h-28.75 p-2 flex flex-col justify-between transition group ${
                  isDropHover
                    ? 'bg-indigo-50/70 ring-2 ring-inset ring-indigo-400'
                    : 'bg-white hover:bg-gray-50/40'
                }`}
              >
                {/* Date Number + Quick Add */}
                <div className="flex items-center justify-between mb-1.5">
                  <span
                    className={`text-xs font-medium w-6 h-6 flex items-center justify-center rounded-full ${
                      isToday
                        ? 'bg-black text-white'
                        : 'text-gray-600'
                    }`}
                  >
                    {cell.dayNumber}
                  </span>

                  <button
                    type="button"
                    onClick={() => onQuickCreateForDate(isoDate)}
                    title={`Schedule new short on ${isoDate}`}
                    className="opacity-0 group-hover:opacity-100 text-xs text-gray-400 hover:text-black px-1.5 py-0.5 rounded hover:bg-gray-100 transition"
                  >
                    +
                  </button>
                </div>

                {/* Scheduled Project Pills */}
                <div className="space-y-1 flex-1">
                  {dayProjects.map((proj) => {
                    const statusStyle =
                      STATUS_BADGE[proj.status || 'In Progress'] ||
                      STATUS_BADGE['In Progress']

                    return (
                      <div
                        key={proj.id}
                        draggable
                        onDragStart={(e) => {
                          setDraggedProjectId(proj.id)
                          e.dataTransfer.setData('text/plain', proj.id)
                        }}
                        onDragEnd={() => setDraggedProjectId(null)}
                        className={`text-[11px] px-2 py-1 rounded border truncate cursor-grab active:cursor-grabbing ${statusStyle}`}
                      >
                        <Link
                          href={`/projects/${proj.id}`}
                          className="font-medium hover:underline block truncate"
                        >
                          {proj.title}
                        </Link>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}