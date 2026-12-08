import { describe, expect, it } from 'vitest';
import { resolveSupabaseCookieOptions } from './cookie-options';

describe('resolveSupabaseCookieOptions', () => {
  it('sets .bookturfly.in domain on root and venue subdomains in production', () => {
    const env = {
      NODE_ENV: 'production',
      NEXT_PUBLIC_APP_URL: 'https://bookturfly.in',
    };

    expect(
      resolveSupabaseCookieOptions({ hostname: 'bookturfly.in', env })
    ).toEqual({
      path: '/',
      sameSite: 'lax',
      secure: true,
      httpOnly: true,
      domain: '.bookturfly.in',
    });

    expect(
      resolveSupabaseCookieOptions({ hostname: 'greenlaneturf.bookturfly.in', env })
    ).toEqual({
      path: '/',
      sameSite: 'lax',
      secure: true,
      httpOnly: true,
      domain: '.bookturfly.in',
    });

    expect(
      resolveSupabaseCookieOptions({ hostname: 'www.bookturfly.in:443', env })
    ).toEqual({
      path: '/',
      sameSite: 'lax',
      secure: true,
      httpOnly: true,
      domain: '.bookturfly.in',
    });
  });

  it('omits shared domain on Vercel preview URLs and custom venue domains', () => {
    const env = {
      NODE_ENV: 'production',
      NEXT_PUBLIC_APP_URL: 'https://bookturfly.in',
    };

    expect(
      resolveSupabaseCookieOptions({ hostname: 'turfly-git-main-snowlaxx.vercel.app', env })
    ).toEqual({
      path: '/',
      sameSite: 'lax',
      secure: true,
      httpOnly: true,
    });

    expect(
      resolveSupabaseCookieOptions({ hostname: 'greenlaneturf.com', env })
    ).toEqual({
      path: '/',
      sameSite: 'lax',
      secure: true,
      httpOnly: true,
    });
  });

  it('uses non-secure host-only cookies in local development', () => {
    const env = {
      NODE_ENV: 'development',
      NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
    };

    expect(
      resolveSupabaseCookieOptions({ hostname: 'localhost:3000', env })
    ).toEqual({
      path: '/',
      sameSite: 'lax',
      secure: false,
      httpOnly: true,
    });
  });

  it('never sets a shared cookie domain on vercel.app even if configured as app URL', () => {
    const env = {
      NODE_ENV: 'production',
      NEXT_PUBLIC_APP_URL: 'https://turfly.vercel.app',
    };

    expect(
      resolveSupabaseCookieOptions({ hostname: 'turfly.vercel.app', env })
    ).toEqual({
      path: '/',
      sameSite: 'lax',
      secure: true,
      httpOnly: true,
    });
  });
});
