import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { cookies } from 'next/headers'

async function getValidCanvaToken(supabase: any, userId: string): Promise<string | null> {
  const { data: row } = await supabase
    .from('user_integrations')
    .select('*')
    .eq('user_id', userId)
    .eq('provider', 'canva')
    .maybeSingle()

  if (!row) return null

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
    const {
      designId,
      projectId,
      designTitle = 'Canva Export',
      format = 'mp4', // 'mp4' for video designs, 'png' or 'jpg' for static designs
    } = await req.json()

    if (!designId || !projectId) {
      return NextResponse.json(
        { error: 'designId and projectId are required' },
        { status: 400 }
      )
    }
    const cookieStore = await cookies()
    const supabase = createClient(cookieStore)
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

    // 1. Start Canva Design Export Job
    const exportStartRes = await fetch('https://api.canva.com/rest/v1/exports', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${canvaToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        design_id: designId,
        format:
          format === 'mp4'
            ? { type: 'mp4', quality: 'vertical_1080p' }
            : { type: format },
      }),
    })

    if (!exportStartRes.ok) {
      const errText = await exportStartRes.text()
      throw new Error(`Canva export start failed: ${errText}`)
    }

    const exportStart = await exportStartRes.json()
    const exportId = exportStart.job?.id
    if (!exportId) throw new Error('Missing Canva export job ID')

    // 2. Poll Export Job until Canva finishes rendering
    let downloadUrls: string[] = []
    for (let attempt = 0; attempt < 30; attempt++) {
      await new Promise((r) => setTimeout(r, 2000))
      const pollRes = await fetch(
        `https://api.canva.com/rest/v1/exports/${exportId}`,
        {
          headers: { Authorization: `Bearer ${canvaToken}` },
        }
      )
      const pollData = await pollRes.json()

      if (pollData.job?.status === 'success') {
        downloadUrls = pollData.job.urls || []
        break
      }
      if (pollData.job?.status === 'failed') {
        throw new Error(
          pollData.job?.error?.message || 'Canva export rendering failed'
        )
      }
    }

    if (downloadUrls.length === 0) {
      throw new Error('Canva export timed out or returned no files')
    }

    // 3. Download exported media from Canva & upload to Supabase Storage
    const fileRes = await fetch(downloadUrls[0])
    if (!fileRes.ok) throw new Error('Failed to download exported Canva file')
    const fileBuffer = await fileRes.arrayBuffer()

    const ext = format === 'mp4' ? 'mp4' : format === 'jpg' ? 'jpg' : 'png'
    const mimeType =
      ext === 'mp4' ? 'video/mp4' : ext === 'jpg' ? 'image/jpeg' : 'image/png'
    const safeName = `${designTitle.replace(/[^a-zA-Z0-9-_]/g, '_')}_canva.${ext}`
    const storagePath = `${user.id}/${projectId}/${Date.now()}_${safeName}`

    const { error: uploadError } = await supabase.storage
      .from('project-assets')
      .upload(storagePath, fileBuffer, {
        contentType: mimeType,
        upsert: false,
      })

    if (uploadError) {
      throw new Error(`Storage upload failed: ${uploadError.message}`)
    }

    // 4. Insert into your project's assets table
    const { data: assetRow, error: dbError } = await supabase
      .from('assets')
      .insert({
        project_id: projectId,
        user_id: user.id,
        name: safeName,
        file_path: storagePath,
        //type: ext === 'mp4' ? 'video' : 'image',
        file_type: mimeType,
        size: fileBuffer.byteLength,
      })
      .select()
      .single()

    if (dbError) {
      throw new Error(`Asset DB insert failed: ${dbError.message}`)
    }

    return NextResponse.json({ asset: assetRow })
  } catch (err: any) {
    console.error('Canva pull error:', err)
    return NextResponse.json(
      { error: err.message || 'Failed to pull design from Canva' },
      { status: 500 }
    )
  }
}