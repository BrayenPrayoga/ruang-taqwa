import { NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';

/**
 * Next.js 16 Proxy (pengganti middleware):
 * 1. Refresh session Supabase di setiap request supaya cookie tetap valid.
 * 2. Lindungi /admin: hanya superadmin.
 */
export async function proxy(request) {
  let response = NextResponse.next({ request });
  const refreshedCookies = new Map();
  const refreshHeaders = new Map();
  const applySessionUpdates = (target) => {
    refreshedCookies.forEach(({ name, value, options }) => target.cookies.set(name, value, options));
    refreshHeaders.forEach((value, name) => target.headers.set(name, value));
    return target;
  };

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return response;

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers = {}) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        cookiesToSet.forEach((cookie) => refreshedCookies.set(cookie.name, cookie));
        Object.entries(headers).forEach(([name, value]) => refreshHeaders.set(name, value));
        response = applySessionUpdates(NextResponse.next({ request }));
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  if (pathname.startsWith('/admin')) {
    if (!user) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = '/auth/login';
      loginUrl.searchParams.set('next', pathname);
      return applySessionUpdates(NextResponse.redirect(loginUrl));
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    if (profile?.role !== 'superadmin') {
      const homeUrl = request.nextUrl.clone();
      homeUrl.pathname = '/';
      homeUrl.search = '';
      return applySessionUpdates(NextResponse.redirect(homeUrl));
    }
  }

  return response;
}

export const config = {
  matcher: [
    // Lewati asset statis, gambar, service worker, dan file PWA
    '/((?!_next/static|_next/image|favicon.*|manifest.json|sw.js|workbox-.*|swe-worker-.*|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|js|css|txt)$).*)',
  ],
};
