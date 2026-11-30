import { NextResponse } from 'next/server'
import crypto from 'crypto'
import { createClient } from '@/lib/supabase/server'
import { cookies } from 'next/headers'

function decryptState(
  token: string,
  secret: string
): { v: string; r: string; t: number } | null {
  try {
    const raw = Buffer.from(token, 'base64url')
    if (raw.length < 29) return null

    const iv = raw.subarray(0, 12)
    const tag = raw.subarray(12, 28)
    const encrypted = raw.subarray(28)

    const key = crypto.createHash('sha256').update(secret).digest()
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv)
    decipher.setAuthTag(tag)

    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]).toString('utf8')

    return JSON.parse(decrypted)
  } catch {
    return null
  }
}

export async function POST(req: Request) {
  try {
    const { code, state } = await req.json()
    const clientId = process.env.CANVA_CLIENT_ID!
    const clientSecret = process.env.CANVA_CLIENT_SECRET!
    const redirectUri = process.env.CANVA_REDIRECT_URI!

    if (!code || !state) {
      return NextResponse.json({ error: 'Missing OAuth code or state' }, { status: 400 })
    }

    const parsed = decryptState(state, clientSecret)
    if (!parsed || !parsed.v) {
      return NextResponse.json({ error: 'Invalid OAuth state' }, { status: 400 })
    }

    const returnTo = parsed.r && parsed.r.startsWith('/') ? parsed.r : '/'

    // Verify Supabase user via standard cookie-based server client (no service role key!)
    const cookieStore = await cookies()
    const supabase = createClient(cookieStore)
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
    }

    // Exchange code for Canva tokens
    const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64')
    const tokenRes = await fetch('https://api.canva.com/rest/v1/oauth/token', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        code_verifier: parsed.v,
        redirect_uri: redirectUri,
      }),
    })

    if (!tokenRes.ok) {
      const errText = await tokenRes.text()
      console.error('Canva token exchange failed:', errText)
      return NextResponse.json({ error: 'Canva token exchange failed' }, { status: 502 })
    }

    const tokenData = await tokenRes.json()
    const expiresAt = new Date(
      Date.now() + (tokenData.expires_in || 3600) * 1000
    ).toISOString()

    // Normal RLS-protected upsert as the authenticated user
    const { error: dbError } = await supabase.from('user_integrations').upsert(
      {
        user_id: user.id,
        provider: 'canva',
        access_token: tokenData.access_token,
        refresh_token: tokenData.refresh_token,
        expires_at: expiresAt,
      },
      { onConflict: 'user_id,provider' }
    )

    if (dbError) {
      return NextResponse.json({ error: dbError.message }, { status: 500 })
    }

    return NextResponse.json({ returnTo })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}