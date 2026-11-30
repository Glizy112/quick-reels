// import { NextResponse } from 'next/server'
// import crypto from 'crypto'
// import { cookies } from 'next/headers'

// export async function GET(req: Request) {
//   const { searchParams } = new URL(req.url)
//   const returnTo = searchParams.get('returnTo') || '/dashboard'

//   const clientId = process.env.CANVA_CLIENT_ID!
//   const redirectUri = process.env.CANVA_REDIRECT_URI!

//   // Generate PKCE verifier & challenge
//   const codeVerifier = crypto.randomBytes(64).toString('base64url')
//   const codeChallenge = crypto
//     .createHash('sha256')
//     .update(codeVerifier)
//     .digest('base64url')

//   const state = crypto.randomBytes(16).toString('hex')

//   const cookieStore = await cookies()
//   cookieStore.set('canva_pkce_verifier', codeVerifier, {
//     httpOnly: true,
//     secure: process.env.NODE_ENV === 'production',
//     maxAge: 600,
//     path: '/',
//   })
//   cookieStore.set('canva_oauth_state', JSON.stringify({ state, returnTo }), {
//     httpOnly: true,
//     secure: process.env.NODE_ENV === 'production',
//     maxAge: 600,
//     path: '/',
//   })

//   const scopes = [
//     'asset:write',
//     'asset:read',
//     'design:content:write',
//     'design:meta:read',
//   ].join(' ')

//   const authUrl = new URL('https://www.canva.com/api/oauth/authorize')
//   authUrl.searchParams.set('code_challenge_method', 's256')
//   authUrl.searchParams.set('response_type', 'code')
//   authUrl.searchParams.set('client_id', clientId)
//   authUrl.searchParams.set('redirect_uri', redirectUri)
//   authUrl.searchParams.set('scope', scopes)
//   authUrl.searchParams.set('code_challenge', codeChallenge)
//   authUrl.searchParams.set('state', state)

//   return NextResponse.redirect(authUrl.toString())
// }


import { NextResponse } from 'next/server'
import crypto from 'crypto'

function encryptState(payload: object, secret: string): string {
  const key = crypto.createHash('sha256').update(secret).digest()
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(payload), 'utf8'),
    cipher.final(),
  ])
  const tag = cipher.getAuthTag()
  return Buffer.concat([iv, tag, encrypted]).toString('base64url')
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const returnTo = searchParams.get('returnTo') || '/'

  const clientId = process.env.CANVA_CLIENT_ID!
  const clientSecret = process.env.CANVA_CLIENT_SECRET!
  const redirectUri = process.env.CANVA_REDIRECT_URI!

  // Generate PKCE verifier & S256 challenge
  const codeVerifier = crypto.randomBytes(64).toString('base64url')
  const codeChallenge = crypto
    .createHash('sha256')
    .update(codeVerifier)
    .digest('base64url')

  // Self-contained encrypted state (survives cross-site OAuth redirects reliably)
  const state = encryptState(
    {
      v: codeVerifier,
      r: returnTo,
      t: Date.now(),
    },
    clientSecret
  )

  const scopes = [
    'asset:write',
    'asset:read',
    'design:content:write',
    'design:content:read',
    'design:meta:read',
  ].join(' ')

  const authUrl = new URL('https://www.canva.com/api/oauth/authorize')
  authUrl.searchParams.set('code_challenge_method', 's256')
  authUrl.searchParams.set('response_type', 'code')
  authUrl.searchParams.set('client_id', clientId)
  authUrl.searchParams.set('redirect_uri', redirectUri)
  authUrl.searchParams.set('scope', scopes)
  authUrl.searchParams.set('code_challenge', codeChallenge)
  authUrl.searchParams.set('state', state)

  return NextResponse.redirect(authUrl.toString())
}