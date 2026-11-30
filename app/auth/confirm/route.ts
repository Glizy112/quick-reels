import { type EmailOtpType } from '@supabase/supabase-js'
import { type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const token_hash = searchParams.get('token_hash')
  const type = searchParams.get('type') as EmailOtpType | null
  const next = searchParams.get('next') ?? '/'

  if (token_hash && type) {
    const cookieStore = await cookies()
    const supabase = createClient(cookieStore)

    // Exchange the temporary token hash for an active user session cookie
    const { error } = await supabase.auth.verifyOtp({ type, token_hash })
    
    if (!error) {
      // Directs the successfully authenticated user to the homepage
      redirect(next)
    }
  }

  // If token validation fails, send them to an error page or login with a message
  redirect('/login?error=Could not verify email link')
}