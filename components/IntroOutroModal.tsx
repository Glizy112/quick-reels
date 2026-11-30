'use client'

import { useState, useRef, useEffect, useCallback } from 'react'

type CardRole = 'Intro' | 'Outro'
type CardAspect = '9:16' | '1:1' | '16:9'
type CardTheme = 'minimal-dark' | 'clean-light' | 'editorial-gradient'

interface IntroOutroModalProps {
  defaultTitle: string
  onClose: () => void
  onSaveCard: (file: File) => Promise<void>
}

const DIMENSIONS: Record<CardAspect, { w: number; h: number }> = {
  '9:16': { w: 1080, h: 1920 },
  '1:1': { w: 1080, h: 1080 },
  '16:9': { w: 1920, h: 1080 },
}

export default function IntroOutroModal({
  defaultTitle,
  onClose,
  onSaveCard,
}: IntroOutroModalProps) {
  const [role, setRole] = useState<CardRole>('Intro')
  const [aspect, setAspect] = useState<CardAspect>('9:16')
  const [theme, setTheme] = useState<CardTheme>('minimal-dark')
  const [eyebrow, setEyebrow] = useState<string>('QUICK WALKTHROUGH')
  const [headline, setHeadline] = useState<string>(defaultTitle || 'How We Built This')
  const [subtitle, setSubtitle] = useState<string>('@yourhandle • Follow for more')
  const [accentColor, setAccentColor] = useState<string>('#6366f1')
  const [isSaving, setIsSaving] = useState(false)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  function handleRoleSwitch(nextRole: CardRole) {
    setRole(nextRole)
    if (nextRole === 'Intro') {
      setEyebrow('QUICK WALKTHROUGH')
      setHeadline(defaultTitle || 'How We Built This')
      setSubtitle('Watch till the end →')
    } else {
      setEyebrow('THANKS FOR WATCHING')
      setHeadline('Save & Follow for More')
      setSubtitle('@yourhandle')
    }
  }

  function wrapText(
    ctx: CanvasRenderingContext2D,
    text: string,
    maxWidth: number
  ): string[] {
    const words = text.split(/\s+/)
    const lines: string[] = []
    let currentLine = ''

    for (const word of words) {
      const testLine = currentLine ? `${currentLine} ${word}` : word
      if (ctx.measureText(testLine).width > maxWidth && currentLine) {
        lines.push(currentLine)
        currentLine = word
      } else {
        currentLine = testLine
      }
    }
    if (currentLine) lines.push(currentLine)
    return lines
  }

  const drawCard = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { w, h } = DIMENSIONS[aspect]
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')!

    // 1. Background
    if (theme === 'minimal-dark') {
      ctx.fillStyle = '#0B0D12'
      ctx.fillRect(0, 0, w, h)

      // Subtle radial glow
      const glow = ctx.createRadialGradient(w / 2, h * 0.45, 20, w / 2, h * 0.45, w * 0.75)
      glow.addColorStop(0, `${accentColor}33`)
      glow.addColorStop(1, 'rgba(11,13,18,0)')
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, w, h)
    } else if (theme === 'clean-light') {
      ctx.fillStyle = '#FAFAFA'
      ctx.fillRect(0, 0, w, h)

      // Subtle border frame inside action-safe area
      const pad = Math.round(w * 0.06)
      ctx.strokeStyle = '#E5E7EB'
      ctx.lineWidth = 3
      ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2)
    } else {
      const grad = ctx.createLinearGradient(0, 0, w, h)
      grad.addColorStop(0, '#111827')
      grad.addColorStop(0.55, '#1E1B4B')
      grad.addColorStop(1, accentColor)
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, w, h)
    }

    const isLight = theme === 'clean-light'
    const primaryText = isLight ? '#111827' : '#FFFFFF'
    const secondaryText = isLight ? '#4B5563' : 'rgba(255,255,255,0.75)'
    const maxTextWidth = w * 0.76
    const centerX = w / 2

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    // 2. Headline (wrapped cleanly)
    const headlineSize = aspect === '16:9' ? 76 : 82
    ctx.font = `700 ${headlineSize}px system-ui, -apple-system, sans-serif`
    const headlineLines = wrapText(ctx, headline.trim() || 'Untitled', maxTextWidth)
    const lineHeight = headlineSize * 1.18
    const totalHeadlineH = headlineLines.length * lineHeight
    const startY = h * 0.48 - totalHeadlineH / 2

    // 3. Eyebrow Pill above headline
    if (eyebrow.trim()) {
      const eyebrowSize = 26
      ctx.font = `700 ${eyebrowSize}px system-ui, -apple-system, sans-serif`
      const pillText = eyebrow.trim().toUpperCase()
      const textW = ctx.measureText(pillText).width
      const pillW = textW + 48
      const pillH = 52
      const pillY = startY - 82

      ctx.fillStyle = isLight ? `${accentColor}18` : `${accentColor}40`
      ctx.beginPath()
      ctx.roundRect(centerX - pillW / 2, pillY - pillH / 2, pillW, pillH, 999)
      ctx.fill()

      ctx.fillStyle = isLight ? accentColor : '#FFFFFF'
      ctx.fillText(pillText, centerX, pillY + 1)
    }

    // Draw Headline lines
    ctx.font = `700 ${headlineSize}px system-ui, -apple-system, sans-serif`
    ctx.fillStyle = primaryText
    headlineLines.forEach((line, i) => {
      ctx.fillText(line, centerX, startY + i * lineHeight + lineHeight / 2)
    })

    // 4. Accent Divider + Subtitle / Handle
    const bottomBlockY = startY + totalHeadlineH + 44
    ctx.fillStyle = accentColor
    ctx.beginPath()
    ctx.roundRect(centerX - 44, bottomBlockY, 88, 6, 3)
    ctx.fill()

    if (subtitle.trim()) {
      ctx.font = `500 34px system-ui, -apple-system, sans-serif`
      ctx.fillStyle = secondaryText
      ctx.fillText(subtitle.trim(), centerX, bottomBlockY + 56)
    }
  }, [aspect, theme, eyebrow, headline, subtitle, accentColor])

  useEffect(() => {
    drawCard()
  }, [drawCard])

  async function handleSave() {
    if (!canvasRef.current || isSaving) return
    try {
      setIsSaving(true)
      drawCard()
      const blob = await new Promise<Blob | null>((resolve) =>
        canvasRef.current!.toBlob(resolve, 'image/png')
      )
      if (!blob) throw new Error('Failed to generate card image')

      const slug = role.toLowerCase()
      const file = new File([blob], `${slug}-card-${Date.now()}.png`, {
        type: 'image/png',
      })
      await onSaveCard(file)
      onClose()
    } catch (err) {
      console.error(err)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/65 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl border border-gray-200 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-gray-100">
          <div>
            <h2 className="text-base font-semibold text-gray-900">
              Branded Intro / Outro Card
            </h2>
            <p className="text-xs text-gray-500">
              Generate a clean hook or end-screen card directly into your Asset Board
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-sm text-gray-400 hover:text-gray-800 px-2 py-1"
          >
            ✕
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 mt-5">
          {/* Live Card Preview */}
          <div className="md:col-span-6 bg-gray-950 rounded-xl p-4 flex items-center justify-center min-h-80">
            <canvas
              ref={canvasRef}
              className="max-h-100 w-auto max-w-full rounded-lg shadow-lg border border-white/10"
            />
          </div>

          {/* Controls */}
          <div className="md:col-span-6 flex flex-col justify-between space-y-4">
            <div className="space-y-3.5">
              {/* Role & Aspect Row */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-gray-600 mb-1">
                    Card Type
                  </label>
                  <div className="grid grid-cols-2 bg-gray-100 p-1 rounded-lg">
                    {(['Intro', 'Outro'] as CardRole[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => handleRoleSwitch(r)}
                        className={`py-1 text-xs rounded-md font-medium transition ${
                          role === r
                            ? 'bg-white text-gray-900 shadow-xs'
                            : 'text-gray-500'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-gray-600 mb-1">
                    Aspect Ratio
                  </label>
                  <select
                    value={aspect}
                    onChange={(e) => setAspect(e.target.value as CardAspect)}
                    className="w-full text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 bg-white"
                  >
                    <option value="9:16">9:16 Vertical</option>
                    <option value="1:1">1:1 Square</option>
                    <option value="16:9">16:9 Landscape</option>
                  </select>
                </div>
              </div>

              {/* Theme & Accent */}
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'minimal-dark', label: 'Dark' },
                    { id: 'clean-light', label: 'Light' },
                    { id: 'editorial-gradient', label: 'Gradient' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTheme(t.id)}
                    className={`py-1.5 text-xs rounded-md border ${
                      theme === t.id
                        ? 'border-black bg-black text-white'
                        : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-[11px] font-medium text-gray-600 mb-1">
                  Eyebrow Badge
                </label>
                <input
                  type="text"
                  value={eyebrow}
                  onChange={(e) => setEyebrow(e.target.value)}
                  className="w-full text-xs border border-gray-300 rounded-lg px-3 py-1.5"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-gray-600 mb-1">
                  Main Headline
                </label>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  className="w-full text-xs border border-gray-300 rounded-lg px-3 py-1.5"
                />
              </div>

              <div className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-9">
                  <label className="block text-[11px] font-medium text-gray-600 mb-1">
                    Subtitle / Social Handle
                  </label>
                  <input
                    type="text"
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    className="w-full text-xs border border-gray-300 rounded-lg px-3 py-1.5"
                  />
                </div>
                <div className="col-span-3">
                  <label className="block text-[11px] font-medium text-gray-600 mb-1">
                    Accent
                  </label>
                  <input
                    type="color"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="w-full h-8 rounded cursor-pointer border border-gray-200"
                  />
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-3 border-t border-gray-100">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2 text-xs border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving}
                className="flex-1 py-2 text-xs bg-black text-white rounded-lg hover:bg-gray-800 font-medium disabled:opacity-50"
              >
                {isSaving ? 'Saving...' : `Add ${role} Card to Board`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}