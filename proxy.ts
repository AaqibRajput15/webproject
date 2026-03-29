import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// Routes that require authentication
const PROTECTED_ROUTES = ['/feed', '/events', '/mosques', '/prayer-times', '/profile']
// Routes that require specific roles
const ADMIN_ROUTES = ['/admin']
const SHURA_ROUTES = ['/shura']
const IMAM_ROUTES = ['/imam']
// Auth routes (redirect to /feed if already logged in)
const AUTH_ROUTES = ['/sign-in', '/sign-up', '/forgot-password']

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet: Array<{ name: string; value: string; options?: any }>) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Refresh session — IMPORTANT: don't remove
  const { data: { user } } = await supabase.auth.getUser()
  const pathname = request.nextUrl.pathname

  // Redirect logged-in users away from auth pages
  if (user && AUTH_ROUTES.some(r => pathname.startsWith(r))) {
    return NextResponse.redirect(new URL('/feed', request.url))
  }

  // Redirect unauthenticated users away from protected pages
  const isProtected =
    PROTECTED_ROUTES.some(r => pathname.startsWith(r)) ||
    ADMIN_ROUTES.some(r => pathname.startsWith(r)) ||
    SHURA_ROUTES.some(r => pathname.startsWith(r)) ||
    IMAM_ROUTES.some(r => pathname.startsWith(r))

  if (!user && isProtected) {
    const url = new URL('/sign-in', request.url)
    url.searchParams.set('redirect', pathname)
    return NextResponse.redirect(url)
  }

  // Role-based protection — fetch profile role
  if (user && (
    ADMIN_ROUTES.some(r => pathname.startsWith(r)) ||
    SHURA_ROUTES.some(r => pathname.startsWith(r)) ||
    IMAM_ROUTES.some(r => pathname.startsWith(r))
  )) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    const role = profile?.role

    if (ADMIN_ROUTES.some(r => pathname.startsWith(r))) {
      if (!['admin', 'super_admin'].includes(role ?? '')) {
        return NextResponse.redirect(new URL('/unauthorized', request.url))
      }
    }

    if (SHURA_ROUTES.some(r => pathname.startsWith(r))) {
      if (!['shura', 'super_admin'].includes(role ?? '')) {
        return NextResponse.redirect(new URL('/unauthorized', request.url))
      }
    }

    if (IMAM_ROUTES.some(r => pathname.startsWith(r))) {
      if (!['imam', 'super_admin'].includes(role ?? '')) {
        return NextResponse.redirect(new URL('/unauthorized', request.url))
      }
    }
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
