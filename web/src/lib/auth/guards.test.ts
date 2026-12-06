import { describe, expect, it } from 'vitest';
import { resolveAuthenticatedHome } from './guards';

describe('resolveAuthenticatedHome role & redirect routing', () => {
  it('routes players to /account/upcoming or their safe requested venue/page', () => {
    expect(
      resolveAuthenticatedHome({
        isPlatformAdmin: false,
        membershipsCount: 0,
        surface: 'player',
      })
    ).toBe('/account/upcoming');

    expect(
      resolveAuthenticatedHome({
        isPlatformAdmin: false,
        membershipsCount: 0,
        surface: 'player',
        requestedNext: '/t/greenlane-turf#book',
      })
    ).toBe('/t/greenlane-turf#book');
  });

  it('routes owners with venues to /owner/dashboard and new owners to /owner/onboarding', () => {
    expect(
      resolveAuthenticatedHome({
        isPlatformAdmin: false,
        membershipsCount: 2,
        surface: 'owner',
      })
    ).toBe('/owner/dashboard');

    expect(
      resolveAuthenticatedHome({
        isPlatformAdmin: false,
        membershipsCount: 0,
        surface: 'owner',
      })
    ).toBe('/owner/onboarding');

    expect(
      resolveAuthenticatedHome({
        isPlatformAdmin: false,
        membershipsCount: 1,
        surface: 'owner',
        requestedNext: '/owner/subscription?plan=annual',
      })
    ).toBe('/owner/subscription?plan=annual');
  });

  it('routes platform admins (without venues) directly to /platform-admin/overview', () => {
    expect(
      resolveAuthenticatedHome({
        isPlatformAdmin: true,
        membershipsCount: 0,
        surface: 'owner',
      })
    ).toBe('/platform-admin/overview');
  });

  it('blocks open redirects and auth-page redirect loops', () => {
    expect(
      resolveAuthenticatedHome({
        isPlatformAdmin: false,
        membershipsCount: 1,
        surface: 'owner',
        requestedNext: 'https://evil.example/steal',
      })
    ).toBe('/owner/dashboard');

    expect(
      resolveAuthenticatedHome({
        isPlatformAdmin: false,
        membershipsCount: 1,
        surface: 'owner',
        requestedNext: '/owner/login',
      })
    ).toBe('/owner/dashboard');

    expect(
      resolveAuthenticatedHome({
        isPlatformAdmin: false,
        membershipsCount: 0,
        surface: 'player',
        requestedNext: '/login?next=/account',
      })
    ).toBe('/account/upcoming');
  });
});
