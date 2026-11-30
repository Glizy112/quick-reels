import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const createClient = async(request: NextRequest) => {
  if (
    process.env.NODE_ENV === 'development' &&
    request.nextUrl.hostname === 'localhost'
  ) {
    const redirectUrl = request.nextUrl.clone()
    redirectUrl.hostname = '127.0.0.1'
    return NextResponse.redirect(redirectUrl)
  }
  // Create an unmodified response
  let supabaseResponse = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabase = createServerClient(
    supabaseUrl!,
    supabaseKey!,
    {
      // cookieOptions: {
      //   // path: '/',
      //   // sameSite: 'lax',
      //   // secure: process.env.NODE_ENV === 'production',
      //   path: '/',
      //   httpOnly: true,
      //   sameSite: 'lax',
      //   //secure: process.env.NODE_ENV === 'development',
      //   secure: false,
      // },
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    },
  );
  await supabase.auth.getUser()
  return supabaseResponse
};