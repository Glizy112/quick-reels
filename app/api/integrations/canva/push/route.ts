import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { cookies } from 'next/headers'

const ASPECT_DIMENSIONS = {
  '9:16': { width: 1080, height: 1920 },
  '1:1': { width: 1080, height: 1080 },
  '16:9': { width: 1920, height: 1080 },
} as const

async function getValidCanvaToken(supabase: any, userId: string): Promise<string | null> {
  const { data: row, error } = await supabase
    .from('user_integrations')
    .select('*')
    .eq('user_id', userId)
    .eq('provider', 'canva')
    .maybeSingle()

  if (error) {
    console.error('Error reading user_integrations:', error)
    return null
  }
  if (!row) return null

  // Refresh if expiring within 2 minutes
  if (new Date(row.expires_at).getTime() - Date.now() < 120_000 && row.refresh_token) {
    const basicAuth = Buffer.from(
      `${process.env.CANVA_CLIENT_ID}:${process.env.CANVA_CLIENT_SECRET}`
    ).toString('base64')

    const refreshRes = await fetch('https://api.canva.com/rest/v1/oauth/token', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: row.refresh_token,
      }),
    })

    if (refreshRes.ok) {
      const refreshed = await refreshRes.json()
      const newExpiry = new Date(Date.now() + refreshed.expires_in * 1000).toISOString()

      await supabase
        .from('user_integrations')
        .update({
          access_token: refreshed.access_token,
          refresh_token: refreshed.refresh_token || row.refresh_token,
          expires_at: newExpiry,
        })
        .eq('id', row.id)

      return refreshed.access_token
    }
  }

  return row.access_token
}

export async function POST(req: Request) {
  try {
    const { assetName, signedUrl, aspect = '9:16' } = await req.json()
    const cookieStore = await cookies()
    const supabase = createClient(cookieStore);
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const canvaToken = await getValidCanvaToken(supabase, user.id)
    if (!canvaToken) {
      return NextResponse.json({ needsAuth: true }, { status: 401 })
    }

    // 1. Download binary from Supabase signedUrl
    const mediaRes = await fetch(signedUrl)
    if (!mediaRes.ok) throw new Error('Could not fetch asset from storage')
    const mediaBuffer = await mediaRes.arrayBuffer()

    // 2. Start Canva Asset Upload Job
    const nameBase64 = Buffer.from(assetName || 'shortbrain-asset').toString('base64')
    const uploadJobRes = await fetch('https://api.canva.com/rest/v1/asset-uploads', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${canvaToken}`,
        'Content-Type': 'application/octet-stream',
        'Asset-Upload-Metadata': JSON.stringify({ name_base64: nameBase64 }),
      },
      body: mediaBuffer,
    })

    if (!uploadJobRes.ok) {
      const errText = await uploadJobRes.text()
      throw new Error(`Canva asset upload failed: ${errText}`)
    }

    const uploadJob = await uploadJobRes.json()
    const jobId = uploadJob.job?.id
    if (!jobId) throw new Error('Missing Canva upload job ID')

    // 3. Poll upload job until Canva finishes ingesting the video/image
    let canvaAssetId: string | null = null
    for (let attempt = 0; attempt < 20; attempt++) {
      await new Promise((r) => setTimeout(r, 1500))
      const statusRes = await fetch(
        `https://api.canva.com/rest/v1/asset-uploads/${jobId}`,
        {
          headers: { Authorization: `Bearer ${canvaToken}` },
        }
      )
      const statusData = await statusRes.json()
      if (statusData.job?.status === 'success') {
        canvaAssetId = statusData.job.asset?.id
        break
      }
      if (statusData.job?.status === 'failed') {
        throw new Error(statusData.job?.error?.message || 'Canva rejected asset upload')
      }
    }

    if (!canvaAssetId) {
      throw new Error('Canva asset processing timed out')
    }

    // 4. Create a new Canva Design pre-populated with that Asset ID
    const dims =
      ASPECT_DIMENSIONS[aspect as keyof typeof ASPECT_DIMENSIONS] ||
      ASPECT_DIMENSIONS['9:16']

    const designRes = await fetch('https://api.canva.com/rest/v1/designs', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${canvaToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        design_type: {
          type: 'custom',
          width: dims.width,
          height: dims.height,
        },
        asset_id: canvaAssetId,
        title: assetName.replace(/\.[^/.]+$/, ''),
      }),
    })

    if (!designRes.ok) {
      const errText = await designRes.text()
      throw new Error(`Canva design creation failed: ${errText}`)
    }

    const designData = await designRes.json()
    const editUrl = designData.design?.urls?.edit_url

    return NextResponse.json({
      editUrl,
      designId: designData.design?.id,
    })
  } catch (err: any) {
    console.error('Canva push error:', err)
    return NextResponse.json(
      { error: err.message || 'Failed to push asset to Canva' },
      { status: 500 }
    )
  }
}