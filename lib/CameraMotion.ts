export type OutputAspectPreset = 'original' | '9:16' | '1:1' | '16:9'

export interface CameraKeyframe {
  id: string
  timeSec: number
  zoom: number // 0.5 to 3.0
  panX: number // -100 to +100
  panY: number // -100 to +100
}

/**
 * Smooth ease-in-out cubic curve so camera pans & zooms feel cinematic, never robotic
 */
function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

/**
 * Resolves interpolated { zoom, panX, panY } at any video timestamp `currentTime`
 */
export function evaluateCameraAtTime(
  keyframes: CameraKeyframe[],
  currentTime: number,
  fallback: { zoom: number; panX: number; panY: number }
): { zoom: number; panX: number; panY: number } {
  if (!keyframes || keyframes.length === 0) {
    return fallback
  }

  const sorted = [...keyframes].sort((a, b) => a.timeSec - b.timeSec)

  if (currentTime <= sorted[0].timeSec) {
    return {
      zoom: sorted[0].zoom,
      panX: sorted[0].panX,
      panY: sorted[0].panY,
    }
  }

  const last = sorted[sorted.length - 1]
  if (currentTime >= last.timeSec) {
    return {
      zoom: last.zoom,
      panX: last.panX,
      panY: last.panY,
    }
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const k1 = sorted[i]
    const k2 = sorted[i + 1]
    if (currentTime >= k1.timeSec && currentTime <= k2.timeSec) {
      const span = k2.timeSec - k1.timeSec
      if (span <= 0.0001) {
        return { zoom: k2.zoom, panX: k2.panX, panY: k2.panY }
      }
      const rawT = (currentTime - k1.timeSec) / span
      const easedT = easeInOutCubic(rawT)

      return {
        zoom: k1.zoom + (k2.zoom - k1.zoom) * easedT,
        panX: k1.panX + (k2.panX - k1.panX) * easedT,
        panY: k1.panY + (k2.panY - k1.panY) * easedT,
      }
    }
  }

  return fallback
}

/**
 * Computes output canvas dimensions when reframing a 16:9 source into 9:16 (or 1:1 / 16:9)
 */
export function resolveOutputDimensions(
  croppedW: number,
  croppedH: number,
  outputAspect: OutputAspectPreset
): { outW: number; outH: number } {
  if (outputAspect === 'original') {
    return { outW: croppedW, outH: croppedH }
  }
  if (outputAspect === '9:16') {
    return { outW: 1080, outH: 1920 }
  }
  if (outputAspect === '1:1') {
    return { outW: 1080, outH: 1080 }
  }
  return { outW: 1920, outH: 1080 }
}

/**
 * Computes destination draw rectangle so a 16:9 video fills a 9:16 (or any) canvas cleanly
 * and allows full horizontal/vertical panning across the wider source frame.
 */
export function computeCameraDrawRect(params: {
  srcW: number
  srcH: number
  outW: number
  outH: number
  zoom: number
  panX: number
  panY: number
}) {
  const { srcW, srcH, outW, outH, zoom, panX, panY } = params
  const srcRatio = srcW / srcH
  const outRatio = outW / outH

  // Base cover scale: at zoom = 1.0, height matches 9:16 height so full width is pannable
  let baseW: number
  let baseH: number
  if (srcRatio > outRatio) {
    // Source is wider than target (e.g. 16:9 recording inside 9:16 Reel frame)
    baseH = outH
    baseW = outH * srcRatio
  } else {
    baseW = outW
    baseH = outW / srcRatio
  }

  const destW = baseW * zoom
  const destH = baseH * zoom

  const maxOffsetX = Math.max(0, (destW - outW) / 2)
  const maxOffsetY = Math.max(0, (destH - outH) / 2)

  // Note: panX = -100 shows left edge of recording; panX = +100 shows right edge
  const offsetX = (outW - destW) / 2 - (panX / 100) * maxOffsetX
  const offsetY = (outH - destH) / 2 - (panY / 100) * maxOffsetY

  return { destW, destH, offsetX, offsetY }
}