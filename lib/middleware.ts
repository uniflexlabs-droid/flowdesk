import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

import { publicEnv } from '@/lib/env'

export async function updateSession(request: NextRequest) {
  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY } = publicEnv()
  let supabaseResponse = NextResponse.next({
    request,
  })

  // With Fluid compute, don't put this client in a global environment
  // variable. Always create a new one on each request.
  const supabase = createServerClient(
    NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Do not run code between createServerClient and
  // supabase.auth.getClaims(). A simple mistake could make it very hard to debug
  // issues with users being randomly logged out.

  // IMPORTANT: If you remove getClaims() and you use server-side rendering
  // with the Supabase client, your users may be randomly logged out.
  const { data } = await supabase.auth.getClaims()
  const user = data?.claims

  const { pathname, search } = request.nextUrl

  // Signed-in users have no reason to see these; send them to the app.
  if (user && GUEST_ONLY_PATHS.has(pathname)) {
    return redirectKeepingCookies(new URL('/dashboard', request.url), supabaseResponse)
  }

  if (!user && !isPublicPath(pathname)) {
    const url = new URL('/auth/login', request.url)
    url.searchParams.set('next', `${pathname}${search}`)
    // An auth cookie that no longer yields valid claims means the session ended,
    // rather than the visitor never having signed in.
    if (hasSupabaseAuthCookie(request)) {
      url.searchParams.set('reason', 'session-expired')
    }
    return redirectKeepingCookies(url, supabaseResponse)
  }

  // IMPORTANT: You *must* return the supabaseResponse object as it is.
  // If you're creating a new response object with NextResponse.next() make sure to:
  // 1. Pass the request in it, like so:
  //    const myNewResponse = NextResponse.next({ request })
  // 2. Copy over the cookies, like so:
  //    myNewResponse.cookies.setAll(supabaseResponse.cookies.getAll())
  // 3. Change the myNewResponse object to fit your needs, but avoid changing
  //    the cookies!
  // 4. Finally:
  //    return myNewResponse
  // If this is not done, you may be causing the browser and server to go out
  // of sync and terminate the user's session prematurely!

  return supabaseResponse
}

// Auth screens a signed-in user is redirected away from.
const GUEST_ONLY_PATHS = new Set([
  '/auth/login',
  '/auth/sign-up',
  '/auth/forgot-password',
  '/auth/verify',
])

// Everything under /auth is public, including the always-reachable
// /auth/confirm, /auth/callback, /auth/update-password, /auth/error and
// /auth/check-email (those pages check the session themselves where needed).
function isPublicPath(pathname: string) {
  return (
    pathname === '/auth' ||
    pathname.startsWith('/auth/') ||
    pathname.startsWith('/login') ||
    // Member and client invite links (PG-02 §5.3): the page shows its own
    // signed-out screen and checks the session itself.
    pathname.startsWith('/invite/') ||
    // Dev-only component gallery: no data, and a 404 in production (lib/styleguide.ts).
    pathname === '/styleguide' ||
    // the OAuth consent route sends unauthenticated visitors to the login page
    // itself, so that it can preserve the authorization in the `next` parameter
    pathname === '/oauth/consent'
  )
}

function hasSupabaseAuthCookie(request: NextRequest) {
  return request.cookies
    .getAll()
    .some(({ name }) => name.startsWith('sb-') && name.includes('-auth-token'))
}

// A new response must carry the cookies the Supabase client set on
// supabaseResponse, or the browser and server sessions drift apart.
function redirectKeepingCookies(url: URL, supabaseResponse: NextResponse) {
  const response = NextResponse.redirect(url)
  for (const cookie of supabaseResponse.cookies.getAll()) {
    response.cookies.set(cookie)
  }
  return response
}
