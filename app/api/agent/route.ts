// import { NextResponse } from 'next/server'

// export interface AgentActionResponse {
//   action:
//     | 'extract_frame'
//     | 'open_studio'
//     | 'trigger_recorder'
//     | 'add_to_sequence'
//     | 'message'
//   assetId?: string
//   timestampSec?: number
//   preset?: '9:16' | '1:1' | '16:9'
//   studioTab?: 'blur' | 'adjust'
//   blurMode?: 'region' | 'full'
//   reply: string
// }

// export async function POST(req: Request) {
//   try {
//     const { prompt, projectTitle, assets } = await req.json()

//     if (!prompt || typeof prompt !== 'string') {
//       return NextResponse.json({ error: 'Prompt is required' }, { status: 400 })
//     }

//     const apiKey = process.env.GEMINI_API_KEY

//     // 1. LLM-POWERED INTENT ROUTING (if OPENAI_API_KEY is configured)
//     if (apiKey) {
//       const systemPrompt = `You are a calm, project-aware video workflow assistant inside the project "${projectTitle}".
// Available project assets:
// ${JSON.stringify(
//   (assets || []).map((a: any) => ({ id: a.id, name: a.name, type: a.file_type })),
//   null,
//   2
// )}

// Analyze the user's request and respond with ONE valid JSON object matching this exact schema:
// {
//   "action": "extract_frame" | "open_studio" | "trigger_recorder" | "add_to_sequence" | "message",
//   "assetId": "exact matching asset id from the list above (if applicable)",
//   "timestampSec": number (seconds, default 0),
//   "preset": "9:16" | "1:1" | "16:9",
//   "studioTab": "blur" | "adjust",
//   "blurMode": "region" | "full",
//   "reply": "Helpful, calm response (1-3 concise sentences)"
// }

// Decision Rules:
// - "extract_frame": When user wants to grab/capture/extract a frame, still, or screenshot from a video. Pick the matching video's assetId (or the first video if not named) and convert any timestamp ("1:05" -> 65, "4s" -> 4) to seconds.
// - "open_studio": When user wants to blur, hide sensitive info, create a blurred background, or adjust brightness/contrast/vignette/audio volume on an asset. Set studioTab ("blur" or "adjust") and blurMode ("region" or "full").
// - "trigger_recorder": When user wants to start or open the screen recorder. Pick preset ("9:16", "1:1", or "16:9", default "9:16").
// - "add_to_sequence": When user wants to add an asset to their short structure / sequence / cut.
// - "message": When user asks for creative help (hooks, captions, script ideas, structure advice, or what to do next based on their current assets). Give a concise, actionable answer in "reply".`

//       const res = await fetch(
//         `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
//         {
//           method: 'POST',
//           headers: { 'Content-Type': 'application/json' },
//           body: JSON.stringify({
//             systemInstruction: {
//               parts: [{ text: systemPrompt }],
//             },
//             contents: [
//               {
//                 role: 'user',
//                 parts: [{ text: prompt }],
//               },
//             ],
//             generationConfig: {
//               responseMimeType: 'application/json',
//               temperature: 0.2,
//             },
//           }),
//         }
//       )

//       if (res.ok) {
//         const data = await res.json()
//         const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text
//         if (rawText) {
//           const parsed = JSON.parse(rawText) as AgentActionResponse
//           return NextResponse.json(parsed)
//         }
//       } else {
//         const errBody = await res.text()
//         console.error('Gemini API error:', errBody)
//       }
//     }

//     // 2. SMART BUILT-IN FALLBACK PARSER (works instantly even without an API key)
//     // const lower = prompt.toLowerCase()
//     // const matchedAsset =
//     //   (assets || []).find((a: any) => lower.includes(a.name.toLowerCase())) ||
//     //   (lower.includes('video') || lower.includes('recording') || lower.includes('frame')
//     //     ? (assets || []).find((a: any) => a.file_type.startsWith('video/'))
//     //     : (assets || [])[0])

//     // Parse timestamp like "0:12", "1:05", or "5s" / "5 sec"
//     // let timestampSec = 0
//     // const colonMatch = lower.match(/(\d+):(\d{1,2})/)
//     // const secMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:s|sec|second)/)
//     // if (colonMatch) {
//     //   timestampSec = parseInt(colonMatch[1], 10) * 60 + parseInt(colonMatch[2], 10)
//     // } else if (secMatch) {
//     //   timestampSec = parseFloat(secMatch[1])
//     // }

//     // if (lower.includes('frame') || lower.includes('still') || lower.includes('screenshot')) {
//     //   const videoAsset = (assets || []).find((a: any) =>
//     //     matchedAsset?.file_type.startsWith('video/')
//     //       ? a.id === matchedAsset.id
//     //       : a.file_type.startsWith('video/')
//     //   )
//     //   if (!videoAsset) {
//     //     return NextResponse.json({
//     //       action: 'message',
//     //       reply: 'No video asset found in this project to extract a frame from.',
//     //     })
//     //   }
//     //   return NextResponse.json({
//     //     action: 'extract_frame',
//     //     assetId: videoAsset.id,
//     //     timestampSec,
//     //     reply: `Extracting frame at ${timestampSec}s from ${videoAsset.name}...`,
//     //   })
//     // }

//     // if (lower.includes('record')) {
//     //   const preset = lower.includes('16:9')
//     //     ? '16:9'
//     //     : lower.includes('1:1')
//     //     ? '1:1'
//     //     : '9:16'
//     //   return NextResponse.json({
//     //     action: 'trigger_recorder',
//     //     preset,
//     //     reply: `Opening ${preset} screen recorder...`,
//     //   })
//     // }

//     // if (lower.includes('blur') || lower.includes('adjust') || lower.includes('edit') || lower.includes('background')) {
//     //   if (!matchedAsset) {
//     //     return NextResponse.json({
//     //       action: 'message',
//     //       reply: 'Upload or record an asset first so I can open it in the studio.',
//     //     })
//     //   }
//     //   const isAdjust = lower.includes('adjust') || lower.includes('bright') || lower.includes('audio') || lower.includes('volume')
//     //   const blurMode = lower.includes('background') || lower.includes('full') ? 'full' : 'region'
//     //   return NextResponse.json({
//     //     action: 'open_studio',
//     //     assetId: matchedAsset.id,
//     //     studioTab: isAdjust ? 'adjust' : 'blur',
//     //     blurMode,
//     //     reply: `Opening ${matchedAsset.name} in Asset Studio...`,
//     //   })
//     // }

//     // if (lower.includes('sequence') || lower.includes('structure') || lower.includes('add')) {
//     //   if (!matchedAsset) {
//     //     return NextResponse.json({
//     //       action: 'message',
//     //       reply: 'No matching asset found to add to your sequence.',
//     //     })
//     //   }
//     //   return NextResponse.json({
//     //     action: 'add_to_sequence',
//     //     assetId: matchedAsset.id,
//     //     reply: `Added ${matchedAsset.name} to your Short Structure.`,
//     //   })
//     // }

//     // return NextResponse.json({
//     //   action: 'message',
//     //   reply:
//     //     'Try commands like: "Extract frame at 0:03", "Blur background on [asset]", "Record 9:16 screen", or "Add [asset] to sequence".',
//     // })
//   } catch (err: any) {
//     return NextResponse.json(
//       { error: err.message || 'Agent request failed' },
//       { status: 500 }
//     )
//   }
// }


// import { NextResponse } from 'next/server'

// export type AgentActionStep =
//   | {
//       type: 'extract_frame'
//       assetId: string
//       assetName?: string
//       mediaType?: 'video' | 'image'
//       timestampSec: number
//     }
//   | {
//       type: 'stage_studio_edits'
//       assetId: string
//       assetName?: string
//       mediaType?: 'video' | 'image'
//       activeTab?: 'crop' | 'zoom' | 'blur' | 'adjust'
//       mode: 'execute' | 'preview'
//       preset: {
//         cropAspect?: 'free' | '9:16' | '1:1' | '16:9'
//         zoomScale?: number
//         panX?: number
//         panY?: number
//         zoomOutBackdrop?: 'blur' | 'black'
//         blurMode?: 'region' | 'full'
//         blurIntensity?: number
//         blurRect?: { x: number; y: number; w: number; h: number }
//         brightness?: number
//         contrast?: number
//         vignette?: number
//         volumeGain?: number
//       }
//     }
//   | {
//       type: 'add_to_sequence'
//       assetId: string
//       assetName?: string
//       mediaType?: 'video' | 'image'
//       durationSec?: number
//     }
//   | {
//       type: 'generate_intro_outro'
//       role: 'Intro' | 'Outro'
//       headline?: string
//       subtitle?: string
//     }
//   | {
//       type: 'open_recorder'
//     }

// export interface AgentPlanResponse {
//   summary: string
//   steps: AgentActionStep[]
// }

// export async function POST(req: Request) {
//   try {
//     const { prompt, projectTitle, assets } = await req.json()

//     if (!prompt || typeof prompt !== 'string') {
//       return NextResponse.json({ error: 'Prompt is required' }, { status: 400 })
//     }

//     const apiKey = process.env.GEMINI_API_KEY
//     if (!apiKey) {
//       return NextResponse.json(
//         { error: 'Missing GEMINI_API_KEY in environment variables' },
//         { status: 500 }
//       )
//     }

//     const safeAssets: Array<{
//       id: string
//       name: string
//       file_type: string
//       tag?: string
//     }> = Array.isArray(assets) ? assets : []

//     const assetListText = safeAssets.length > 0
//       //Array.isArray(assets) && assets.length > 0
//         ? safeAssets
//             .map(
//               (a, idx) =>
//                 `#${idx + 1} | name: "${a.name}" | type: "${a.file_type}" | tag: "${a.tag || 'None'}"`
//                 //`- id: "${a.id}", name: "${a.name}", type: "${a.file_type}", tag: "${a.tag || 'None'}"`
//             )
//             .join('\n')
//         : 'No assets in project yet.'

//     const systemInstruction = `
// You are a calm, deterministic workspace assistant for a short-form video creator app.
// Current Project: "${projectTitle || 'Untitled Project'}"
// Project Assets:
// ${assetListText}

// Convert the user's request into a JSON execution plan with this EXACT shape:
// {
//   "summary": "Short 1-sentence confirmation of what you are executing",
//   "steps": [ ...ordered array of action objects... ]
// }

// Allowed step objects (chain multiple steps in order when requested):
// 1. Extract a still frame from a video asset:
//    { "type": "extract_frame", "assetId": "<matching video asset id>", "timestampSec": <number, default 1> }

// 2. Stage micro-edits in Asset Studio (combine crop, zoom, blur, brightness/contrast/vignette/audio into ONE step if targeting the same asset):
//    {
//      "type": "stage_studio_edits",
//      "mode": "execute" | "preview",
//      "assetIndex": <1-based integer from list above>,
//      "activeTab": "crop" | "zoom" | "blur" | "adjust",
//      "preset": {
//        "cropAspect": "free" | "9:16" | "1:1" | "16:9",
//        "zoomScale": <number 0.5 to 3.0>,
//        "panX": <number -100 to 100>,
//        "panY": <number -100 to 100>,
//        "zoomOutBackdrop": "blur" | "black",
//        "blurMode": "region" | "full",
//        "blurIntensity": <number 0 to 45, default 20>,
//        "blurRect": { "x": <0..1>, "y": <0..1>, "w": <0..1>, "h": <0..1> },
//        "brightness": <number 50 to 150>,
//        "contrast": <number 50 to 150>,
//        "vignette": <number 0 to 100>,
//        "volumeGain": <number 0 to 2>
//      }
//    }
//    - Common blurRect presets:
//      * Top header/URL bar: { "x": 0.05, "y": 0.02, "w": 0.9, "h": 0.12 }
//      * Center sensitive info: { "x": 0.2, "y": 0.35, "w": 0.6, "h": 0.2 }
//      * Bottom bar/subtitles: { "x": 0.05, "y": 0.82, "w": 0.9, "h": 0.14 }
//    - Default "mode" to "execute" so the agent actually renders and saves the edited asset automatically. Only use "preview" if the user explicitly asks for it such as "open in studio", "preview first", "I will edit", etc.

// 3. Add an asset to the Short Structure sequence:
//    { "type": "add_to_sequence", "assetId": "<matching asset id>", "durationSec": <optional number for images, default 3> }

// 4. Open the Intro/Outro Card generator pre-filled:
//    { "type": "generate_intro_outro", "role": "Intro" | "Outro", "headline": "<optional text>", "subtitle": "<optional text>" }

// 5. Scroll up to the Screen Recorder:
//    { "type": "open_recorder" }

// Rules:
// - ALWAYS reference assets by their 1-based "assetIndex" (e.g. 1 for #1, 2 for #2).
// - Match assets flexibly by name, partial filename, tag (e.g., "primary", "final", "b-roll", "secondary"), or media type ("recording", "video", "image"). If only one video exists and user says "the video" or "my recording", use that asset's id.
// - Output ONLY valid JSON. No markdown fences or extra commentary.
// `

//     const response = await fetch(
//       `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
//       {
//         method: 'POST',
//         headers: { 'Content-Type': 'application/json' },
//         body: JSON.stringify({
//           systemInstruction: { parts: [{ text: systemInstruction }] },
//           contents: [{ role: 'user', parts: [{ text: prompt }] }],
//           generationConfig: {
//             responseMimeType: 'application/json',
//             temperature: 0.1,
//           },
//         }),
//       }
//     )

//     if (!response.ok) {
//       const errBody = await response.text()
//       throw new Error(`Gemini API error (${response.status}): ${errBody}`)
//     }

//     const data = await response.json()
//     const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}'
//     const rawPlan: AgentPlanResponse = JSON.parse(rawText)
//     const rawSteps = Array.isArray(rawPlan.steps) ? rawPlan.steps : []

//     // Resolve assetIndex back to the exact real assetId + assetName
//     const resolvedSteps: AgentActionStep[] = rawSteps.map((step: any) => {
//       if (
//         step.type === 'extract_frame' ||
//         step.type === 'stage_studio_edits' ||
//         step.type === 'add_to_sequence'
//       ) {
//         const idx = Number(step.assetIndex) - 1
//         const matched =
//           (idx >= 0 && idx < safeAssets.length ? safeAssets[idx] : null) ||
//           (step.mediaType === 'video'
//             ? safeAssets.find((a) => a.file_type.startsWith('video/'))
//             : step.mediaType === 'image'
//             ? safeAssets.find((a) => a.file_type.startsWith('image/'))
//             : safeAssets[0])

//         return {
//           ...step,
//           assetId: matched?.id || '',
//           assetName: matched?.name || '',
//         }
//       }
//       return step
//     })

//     return NextResponse.json({
//       summary: rawPlan.summary || 'Executing workflow...',
//       //steps: Array.isArray(rawPlan.steps) ? rawPlan.steps : [],
//       steps: resolvedSteps,
//     })
//   } catch (err: any) {
//     console.error('Agent route error:', err)
//     return NextResponse.json(
//       { error: err.message || 'Failed to parse agent command' },
//       { status: 500 }
//     )
//   }
// }


import { NextResponse } from 'next/server'

export type StudioAtomicStep =
  | {
      fn: 'applyCrop'
      args: {
        aspect: 'free' | '9:16' | '1:1' | '16:9'
        rect?: { x: number; y: number; w: number; h: number }
      }
    }
  | {
      fn: 'applyZoom'
      args: {
        scale: number
        panX?: number
        panY?: number
        backdrop?: 'blur' | 'black'
      }
    }
  | {
      fn: 'applyBlur'
      args: {
        mode: 'region' | 'full'
        intensity: number
        rect?: { x: number; y: number; w: number; h: number }
      }
    }
  | {
      fn: 'applyAdjust'
      args: {
        brightness?: number
        contrast?: number
        vignette?: number
        volumeGain?: number
      }
    }
  | {
      fn: 'saveAsNewAsset'
      args: {
        addToSequenceAfter?: boolean
      }
    }

export type WorkspaceAtomicStep =
  | StudioAtomicStep
  | {
      fn: 'extractFrame'
      args: { timestampSec: number }
    }
  | {
      fn: 'addToSequence'
      args: { durationSec?: number }
    }
  | {
      fn: 'generateIntroOutro'
      args: {
        role: 'Intro' | 'Outro'
        headline?: string
        subtitle?: string
      }
    }
  | {
      fn: 'openRecorder'
      args?: Record<string, never>
    }

export interface SkippedFeature {
  requestedFeature: string
  reason: string
}

export interface AgentPlanResponse {
  summary: string
  targetAssetId: string
  targetAssetName: string
  mediaType?: 'video' | 'image'
  skipped: SkippedFeature[]
  steps: WorkspaceAtomicStep[]
}

export async function POST(req: Request) {
  try {
    const { prompt, projectTitle, assets } = await req.json()

    if (!prompt || typeof prompt !== 'string') {
      return NextResponse.json({ error: 'Prompt is required' }, { status: 400 })
    }

    const apiKey = process.env.GEMINI_API_KEY
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Missing GEMINI_API_KEY in environment variables' },
        { status: 500 }
      )
    }

    const safeAssets: Array<{
      id: string
      name: string
      file_type: string
      tag?: string
    }> = Array.isArray(assets) ? assets : []

    const assetListText =
      safeAssets.length > 0
        ? safeAssets
            .map(
              (a, idx) =>
                `#${idx + 1} | name: "${a.name}" | type: "${a.file_type}" | tag: "${a.tag || 'None'}"`
            )
            .join('\n')
        : 'No assets in project yet.'

    const systemInstruction = `
You are a deterministic intent-to-action compiler for a browser-based short-form video studio (Beta).
Current Project: "${projectTitle || 'Untitled Project'}"
Project Assets:
${assetListText}

Analyze the user's request and output ONLY valid JSON with this EXACT structure:
{
  "summary": "Short 1-sentence summary of supported steps to run",
  "targetAssetIndex": <1-based integer from Project Assets above, or 1 if none>,
  "mediaType": "video" | "image",
  "skipped": [
    { "requestedFeature": "<feature name>", "reason": "Not yet supported in Beta." }
  ],
  "steps": [
    { "fn": "<function_name>", "args": { ... } }
  ]
}

SUPPORTED FUNCTIONS (emit discrete steps in the exact order requested):
1. "applyCrop":
   args: { "aspect": "free" | "9:16" | "1:1" | "16:9", "rect"?: { "x": 0..1, "y": 0..1, "w": 0..1, "h": 0..1 } }
2. "applyZoom":
   args: { "scale": <0.5 to 3.0>, "panX"?: <-100 to 100>, "panY"?: <-100 to 100>, "backdrop"?: "blur" | "black" }
3. "applyBlur":
   args: { "mode": "region" | "full", "intensity": <0 to 45, default 20>, "rect"?: { "x": 0..1, "y": 0..1, "w": 0..1, "h": 0..1 } }
   - Presets for "region" rect:
     * Top header/URL bar: { "x": 0.05, "y": 0.02, "w": 0.9, "h": 0.12 }
     * Center sensitive info: { "x": 0.2, "y": 0.35, "w": 0.6, "h": 0.2 }
     * Bottom caption/bar: { "x": 0.05, "y": 0.82, "w": 0.9, "h": 0.14 }
4. "applyAdjust":
   args: { "brightness"?: <50..150>, "contrast"?: <50..150>, "vignette"?: <0..100>, "volumeGain"?: <0..2> }
5. "saveAsNewAsset":
   args: { "addToSequenceAfter"?: <boolean> }
   - Include "saveAsNewAsset" at the end whenever the user asks to apply/edit/render/export changes (unless they explicitly say "preview only" or "open in studio to tweak").
   - If they ALSO ask to "add to sequence" after editing, set "addToSequenceAfter": true on "saveAsNewAsset" instead of emitting a separate "addToSequence" step.
6. "extractFrame":
   args: { "timestampSec": <number, default 1> }
7. "addToSequence":
   args: { "durationSec"?: <number> }
   - Use ONLY when adding an existing asset directly without prior Studio edits.
8. "generateIntroOutro":
   args: { "role": "Intro" | "Outro", "headline"?: "<text>", "subtitle"?: "<text>" }
9. "openRecorder":
   args: {}

UNSUPPORTED FEATURES (put in "skipped" and DO NOT invent functions for them):
- Auto-captions / subtitles, speed ramping / slow-mo, background removal, AI voiceover, transitions, stickers, trim/cut by timestamp, or external social posting.
- If the user mixes supported and unsupported features (e.g. "Crop to 9:16, add auto-captions, and blur top header"), put "auto-captions" in "skipped" and still emit the supported steps in "steps"!

Output ONLY raw JSON. No markdown fences.
`

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.1,
          },
        }),
      }
    )

    if (!response.ok) {
      const errBody = await response.text()
      throw new Error(`Gemini API error (${response.status}): ${errBody}`)
    }

    const data = await response.json()
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}'
    const parsed = JSON.parse(rawText)

    const idx = Number(parsed.targetAssetIndex) - 1
    const matched =
      (idx >= 0 && idx < safeAssets.length ? safeAssets[idx] : null) ||
      (parsed.mediaType === 'video'
        ? safeAssets.find((a) => a.file_type.startsWith('video/'))
        : parsed.mediaType === 'image'
        ? safeAssets.find((a) => a.file_type.startsWith('image/'))
        : safeAssets[0])

    return NextResponse.json({
      summary: parsed.summary || 'Ready to execute workflow.',
      targetAssetId: matched?.id || '',
      targetAssetName: matched?.name || '',
      mediaType: parsed.mediaType,
      skipped: Array.isArray(parsed.skipped) ? parsed.skipped : [],
      steps: Array.isArray(parsed.steps) ? parsed.steps : [],
    } satisfies AgentPlanResponse)
  } catch (err: any) {
    console.error('Agent route error:', err)
    return NextResponse.json(
      { error: err.message || 'Failed to parse agent command' },
      { status: 500 }
    )
  }
}