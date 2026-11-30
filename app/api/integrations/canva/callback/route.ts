// import { NextResponse } from 'next/server'
// import { cookies } from 'next/headers'
// import { createClient } from '@/lib/supabase/server'

// export async function GET(req: Request) {
//   const { searchParams, origin } = new URL(req.url)
//   const code = searchParams.get('code')
//   const returnedState = searchParams.get('state')

//   const cookieStore = await cookies()
//   const verifier = cookieStore.get('canva_pkce_verifier')?.value
//   const stateCookie = cookieStore.get('canva_oauth_state')?.value

//   if (!code || !verifier || !stateCookie) {
//     return NextResponse.redirect(`${origin}?canva_error=missing_oauth_state`)
//   }

//   const { state, returnTo } = JSON.parse(stateCookie)
//   if (state !== returnedState) {
//     return NextResponse.redirect(`${origin}?canva_error=invalid_state`)
//   }

//   const basicAuth = Buffer.from(
//     `${process.env.CANVA_CLIENT_ID}:${process.env.CANVA_CLIENT_SECRET}`
//   ).toString('base64')

//   const tokenRes = await fetch('https://api.canva.com/rest/v1/oauth/token', {
//     method: 'POST',
//     headers: {
//       Authorization: `Basic ${basicAuth}`,
//       'Content-Type': 'application/x-www-form-urlencoded',
//     },
//     body: new URLSearchParams({
//       grant_type: 'authorization_code',
//       code,
//       code_verifier: verifier,
//       redirect_uri: process.env.CANVA_REDIRECT_URI!,
//     }),
//   })

//   if (!tokenRes.ok) {
//     const errText = await tokenRes.text()
//     console.error('Canva token exchange failed:', errText)
//     return NextResponse.redirect(`${origin}${returnTo}?canva_error=token_exchange`)
//   }

//   const tokenData = await tokenRes.json()
//   const expiresAt = new Date(Date.now() + tokenData.expires_in * 1000).toISOString()

//   const supabase = createClient(cookieStore);
//   const {
//     data: { user },
//   } = await supabase.auth.getUser()

//   if (user) {
//     await supabase.from('user_integrations').upsert(
//       {
//         user_id: user.id,
//         provider: 'canva',
//         access_token: tokenData.access_token,
//         refresh_token: tokenData.refresh_token,
//         expires_at: expiresAt,
//       },
//       { onConflict: 'user_id,provider' }
//     )
//   }

//   cookieStore.delete('canva_pkce_verifier')
//   cookieStore.delete('canva_oauth_state')

//   return NextResponse.redirect(`${origin}${returnTo}?canva_connected=1`)
// }


// import { NextResponse } from 'next/server'
// import crypto from 'crypto'
// import { createClient } from '@/lib/supabase/server'
// import { cookies } from 'next/headers'

// function decryptState(
//   token: string,
//   secret: string
// ): { v: string; r: string; t: number } | null {
//   try {
//     const raw = Buffer.from(token, 'base64url')
//     const iv = raw.subarray(0, 12)
//     const tag = raw.subarray(12, 28)
//     const encrypted = raw.subarray(28)

//     const key = crypto.createHash('sha256').update(secret).digest()
//     const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv)
//     decipher.setAuthTag(tag)

//     const decrypted = Buffer.concat([
//       decipher.update(encrypted),
//       decipher.final(),
//     ]).toString('utf8')

//     return JSON.parse(decrypted)
//   } catch {
//     return null
//   }
// }

// export async function GET(req: Request) {
//   const { searchParams, origin } = new URL(req.url)
//   const code = searchParams.get('code')
//   const returnedState = searchParams.get('state')

//   if (!code || !returnedState) {
//     return NextResponse.redirect(`${origin}/?canva_error=missing_oauth_code`)
//   }

//   const parsed = decryptState(returnedState, process.env.CANVA_CLIENT_SECRET!)
//   if (!parsed || !parsed.v) {
//     return NextResponse.redirect(`${origin}/?canva_error=invalid_state`)
//   }

//   const returnTo = parsed.r && parsed.r.startsWith('/') ? parsed.r : '/'

//   const basicAuth = Buffer.from(
//     `${process.env.CANVA_CLIENT_ID}:${process.env.CANVA_CLIENT_SECRET}`
//   ).toString('base64')

//   const tokenRes = await fetch('https://api.canva.com/rest/v1/oauth/token', {
//     method: 'POST',
//     headers: {
//       Authorization: `Basic ${basicAuth}`,
//       'Content-Type': 'application/x-www-form-urlencoded',
//     },
//     body: new URLSearchParams({
//       grant_type: 'authorization_code',
//       code,
//       code_verifier: parsed.v,
//       redirect_uri: process.env.CANVA_REDIRECT_URI!,
//     }),
//   })

//   if (!tokenRes.ok) {
//     const errText = await tokenRes.text()
//     console.error('Canva token exchange failed:', errText)
//     return NextResponse.redirect(`${origin}${returnTo}?canva_error=token_exchange`)
//   }

//   const tokenData = await tokenRes.json()
//   const expiresAt = new Date(
//     Date.now() + tokenData.expires_in * 1000
//   ).toISOString()

//   const cookieStore = await cookies()
//   const supabase = createClient(cookieStore)
//   const {
//     data: { user },
//   } = await supabase.auth.getUser()

//   if (!user) {
//     console.error('Canva callback: no authenticated Supabase user found')
//     return NextResponse.redirect(`${origin}${returnTo}?canva_error=no_user_session`)
//   }

//   const { error: dbError } = await supabase.from('user_integrations').upsert(
//     {
//       user_id: user.id,
//       provider: 'canva',
//       access_token: tokenData.access_token,
//       refresh_token: tokenData.refresh_token,
//       expires_at: expiresAt,
//     },
//     { onConflict: 'user_id,provider' }
//   )

//   if (dbError) {
//     console.error('Canva token DB save failed:', dbError)
//     return NextResponse.redirect(
//       `${origin}${returnTo}?canva_error=${encodeURIComponent(dbError.message)}`
//     )
//   }

//   return NextResponse.redirect(`${origin}${returnTo}?canva_connected=1`)
//   // if (user) {
//   //   await supabase.from('user_integrations').upsert(
//   //     {
//   //       user_id: user.id,
//   //       provider: 'canva',
//   //       access_token: tokenData.access_token,
//   //       refresh_token: tokenData.refresh_token,
//   //       expires_at: expiresAt,
//   //     },
//   //     { onConflict: 'user_id,provider' }
//   //   )
//   // }

//   // return NextResponse.redirect(`${origin}${returnTo}?canva_connected=1`)
// }


// import { NextResponse, type NextRequest } from 'next/server'
// import crypto from 'crypto'
// import { createServerClient } from '@supabase/ssr'

// interface OAuthStatePayload {
//   v: string
//   r: string
//   u?: string
//   o?: string
//   t: number
// }

// function decryptState(token: string, secret: string): OAuthStatePayload | null {
//   try {
//     const raw = Buffer.from(token, 'base64url')
//     const iv = raw.subarray(0, 12)
//     const tag = raw.subarray(12, 28)
//     const encrypted = raw.subarray(28)

//     const key = crypto.createHash('sha256').update(secret).digest()
//     const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv)
//     decipher.setAuthTag(tag)

//     const decrypted = Buffer.concat([
//       decipher.update(encrypted),
//       decipher.final(),
//     ]).toString('utf8')

//     return JSON.parse(decrypted)
//   } catch {
//     return null
//   }
// }

// export async function GET(req: NextRequest) {
//   const { searchParams, origin } = req.nextUrl
//   const oauthError = searchParams.get('error')
//   const oauthErrorDesc = searchParams.get('error_description')
//   const code = searchParams.get('code')
//   const returnedState = searchParams.get('state')

//   if (oauthError) {
//     const msg = oauthErrorDesc ? `${oauthError}: ${oauthErrorDesc}` : oauthError
//     return NextResponse.redirect(
//       `${origin}/?canva_error=${encodeURIComponent(msg)}`
//     )
//   }

//   if (!code || !returnedState) {
//     return NextResponse.redirect(`${origin}/?canva_error=missing_oauth_code`)
//   }

//   const parsed = decryptState(returnedState, process.env.CANVA_CLIENT_SECRET!)
//   if (!parsed || !parsed.v) {
//     return NextResponse.redirect(`${origin}/?canva_error=invalid_state`)
//   }

//   const returnTo = parsed.r && parsed.r.startsWith('/') ? parsed.r : '/'

//   // Exchange authorization code for Canva access & refresh tokens
//   const basicAuth = Buffer.from(
//     `${process.env.CANVA_CLIENT_ID}:${process.env.CANVA_CLIENT_SECRET}`
//   ).toString('base64')

//   const tokenRes = await fetch('https://api.canva.com/rest/v1/oauth/token', {
//     method: 'POST',
//     headers: {
//       Authorization: `Basic ${basicAuth}`,
//       'Content-Type': 'application/x-www-form-urlencoded',
//     },
//     body: new URLSearchParams({
//       grant_type: 'authorization_code',
//       code,
//       code_verifier: parsed.v,
//       redirect_uri: process.env.CANVA_REDIRECT_URI!,
//     }),
//   })

//   if (!tokenRes.ok) {
//     const errText = await tokenRes.text()
//     console.error('Canva token exchange failed:', errText)
//     return NextResponse.redirect(
//       `${origin}${returnTo}?canva_error=token_exchange`
//     )
//   }

//   const tokenData = await tokenRes.json()
//   const expiresAt = new Date(
//     Date.now() + tokenData.expires_in * 1000
//   ).toISOString()

//   // Build redirect response first so Supabase can attach refreshed cookies to it
//   const redirectResponse = NextResponse.redirect(
//     `${origin}${returnTo}?canva_connected=1`
//   )

//   const supabase = createServerClient(
//     process.env.NEXT_PUBLIC_SUPABASE_URL!,
//     process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
//     {
//       cookieOptions: {
//         path: '/',
//         sameSite: 'lax',
//         secure: process.env.NODE_ENV === 'production',
//       },
//       cookies: {
//         getAll() {
//           return req.cookies.getAll()
//         },
//         setAll(cookiesToSet) {
//           cookiesToSet.forEach(({ name, value, options }) =>
//             redirectResponse.cookies.set(name, value, options)
//           )
//         },
//       },
//     }
//   )

//   const {
//     data: { user },
//   } = await supabase.auth.getUser()

//   if (!user) {
//     console.error(
//       'Canva callback: req.cookies names =',
//       req.cookies.getAll().map((c) => c.name)
//     )
//     return NextResponse.redirect(
//       `${origin}${returnTo}?canva_error=no_user_session`
//     )
//   }

//   const { error: dbError } = await supabase.from('user_integrations').upsert(
//     {
//       user_id: user.id,
//       provider: 'canva',
//       access_token: tokenData.access_token,
//       refresh_token: tokenData.refresh_token,
//       expires_at: expiresAt,
//     },
//     { onConflict: 'user_id,provider' }
//   )

//   if (dbError) {
//     console.error('Canva token DB save failed:', dbError)
//     return NextResponse.redirect(
//       `${origin}${returnTo}?canva_error=${encodeURIComponent(dbError.message)}`
//     )
//   }

//   return redirectResponse
// }


// import { NextResponse, type NextRequest } from 'next/server'
// import crypto from 'crypto'
// import { createServerClient } from '@supabase/ssr'

// interface OAuthStatePayload {
//   v: string
//   r: string
//   u?: string
//   o?: string
//   t: number
// }

// function decryptState(token: string, secret: string): OAuthStatePayload | null {
//   try {
//     const raw = Buffer.from(token, 'base64url')
//     if (raw.length < 29) return null

//     const iv = raw.subarray(0, 12)
//     const tag = raw.subarray(12, 28)
//     const encrypted = raw.subarray(28)

//     const key = crypto.createHash('sha256').update(secret).digest()
//     const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv)
//     decipher.setAuthTag(tag)

//     const decrypted = Buffer.concat([
//       decipher.update(encrypted),
//       decipher.final(),
//     ]).toString('utf8')

//     return JSON.parse(decrypted)
//   } catch {
//     return null
//   }
// }

// export async function GET(req: NextRequest) {
//   const { searchParams, origin } = req.nextUrl

//   try {
//     const clientId = process.env.CANVA_CLIENT_ID
//     const clientSecret = process.env.CANVA_CLIENT_SECRET
//     const redirectUri = process.env.CANVA_REDIRECT_URI
//     const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
//     const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

//     if (!clientId || !clientSecret || !redirectUri) {
//       console.error('Missing Canva env vars:', {
//         hasClientId: Boolean(clientId),
//         hasClientSecret: Boolean(clientSecret),
//         hasRedirectUri: Boolean(redirectUri),
//       })
//       return NextResponse.redirect(
//         `${origin}/?canva_error=${encodeURIComponent('Missing Canva env variables')}`
//       )
//     }

//     if (!supabaseUrl || !supabaseAnonKey) {
//       console.error('Missing Supabase public env vars')
//       return NextResponse.redirect(
//         `${origin}/?canva_error=${encodeURIComponent('Missing Supabase env variables')}`
//       )
//     }

//     const oauthError = searchParams.get('error')
//     const oauthErrorDesc = searchParams.get('error_description')
//     const code = searchParams.get('code')
//     const returnedState = searchParams.get('state')

//     if (oauthError) {
//       const msg = oauthErrorDesc ? `${oauthError}: ${oauthErrorDesc}` : oauthError
//       return NextResponse.redirect(
//         `${origin}/?canva_error=${encodeURIComponent(msg)}`
//       )
//     }

//     if (!code || !returnedState) {
//       return NextResponse.redirect(`${origin}/?canva_error=missing_oauth_code`)
//     }

//     const parsed = decryptState(returnedState, clientSecret)
//     if (!parsed || !parsed.v) {
//       return NextResponse.redirect(`${origin}/?canva_error=invalid_state`)
//     }

//     const returnTo = parsed.r && parsed.r.startsWith('/') ? parsed.r : '/'

//     const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString(
//       'base64'
//     )

//     const tokenRes = await fetch('https://api.canva.com/rest/v1/oauth/token', {
//       method: 'POST',
//       headers: {
//         Authorization: `Basic ${basicAuth}`,
//         'Content-Type': 'application/x-www-form-urlencoded',
//       },
//       body: new URLSearchParams({
//         grant_type: 'authorization_code',
//         code,
//         code_verifier: parsed.v,
//         redirect_uri: redirectUri,
//       }),
//     })

//     if (!tokenRes.ok) {
//       const errText = await tokenRes.text()
//       console.error('Canva token exchange failed:', errText)
//       return NextResponse.redirect(
//         `${origin}${returnTo}?canva_error=token_exchange`
//       )
//     }

//     const tokenData = await tokenRes.json()
//     const expiresAt = new Date(
//       Date.now() + (tokenData.expires_in || 3600) * 1000
//     ).toISOString()

//     const redirectResponse = NextResponse.redirect(
//       `${origin}${returnTo}?canva_connected=1`
//     )

//     const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
//       cookieOptions: {
//         path: '/',
//         httpOnly: true,
//         sameSite: 'lax',
//         //secure: process.env.NODE_ENV === 'development',
//         secure: false,
//       },
//       cookies: {
//         getAll() {
//           return req.cookies.getAll()
//         },
//         setAll(cookiesToSet) {
//           cookiesToSet.forEach(({ name, value, options }) =>
//             redirectResponse.cookies.set(name, value, options)
//           )
//         },
//       },
//     })

//     const {
//       data: { user },
//       error: authError,
//     } = await supabase.auth.getUser()

//     if (authError || !user) {
//       console.error('Canva callback auth check:', {
//         authError: authError?.message,
//         cookieNames: req.cookies.getAll().map((c) => c.name),
//       })
//       return NextResponse.redirect(
//         `${origin}${returnTo}?canva_error=no_user_session`
//       )
//     }

//     const { error: dbError } = await supabase.from('user_integrations').upsert(
//       {
//         user_id: user.id,
//         provider: 'canva',
//         access_token: tokenData.access_token,
//         refresh_token: tokenData.refresh_token,
//         expires_at: expiresAt,
//       },
//       { onConflict: 'user_id,provider' }
//     )

//     if (dbError) {
//       console.error('Canva token DB save failed:', dbError)
//       return NextResponse.redirect(
//         `${origin}${returnTo}?canva_error=${encodeURIComponent(dbError.message)}`
//       )
//     }

//     return redirectResponse
//   } catch (err: unknown) {
//     console.error('Unhandled error in /api/integrations/canva/callback:', err)
//     const message = err instanceof Error ? err.message : 'Callback server error'
//     return NextResponse.redirect(
//       `${origin}/?canva_error=${encodeURIComponent(message)}`
//     )
//   }
// }


import { NextResponse, type NextRequest } from 'next/server'

export async function GET(req: NextRequest) {
  const { searchParams, origin } = req.nextUrl
  const target = new URL('/integrations/canva/callback', origin)

  searchParams.forEach((value, key) => {
    target.searchParams.set(key, value)
  })

  return NextResponse.redirect(target.toString())
}