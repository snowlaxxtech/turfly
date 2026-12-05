import { describe, expect, it } from 'vitest';
import {
  ADMIN_OVERVIEW_PATH,
  buildMfaSetupPath,
  describeMfaError,
  evaluatePlatformAdminMfaGate,
  mapMfaAssurance,
  safeAdminNextPath,
  toMfaQrDataUrl,
  type MfaState,
} from './mfa';

const verifiedTotp = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    factor_type: 'totp',
    status: 'verified',
    friendly_name: 'Turfly platform admin',
    created_at: '2026-01-02T03:04:05.000Z',
  },
];

function stateOf(overrides: Partial<MfaState> = {}): MfaState {
  return {
    status: 'not_enrolled',
    currentLevel: 'aal1',
    nextLevel: 'aal1',
    verifiedTotpFactors: [],
    otherVerifiedFactorCount: 0,
    unverifiedTotpCount: 0,
    error: null,
    ...overrides,
  };
}

describe('mapMfaAssurance', () => {
  it('maps no verified factor to not_enrolled', () => {
    const state = mapMfaAssurance({
      currentLevel: 'aal1',
      nextLevel: 'aal1',
      factors: [],
    });
    expect(state.status).toBe('not_enrolled');
    expect(state.verifiedTotpFactors).toEqual([]);
    expect(state.error).toBeNull();
  });

  it('counts unfinished TOTP factors without treating them as enrolled', () => {
    const state = mapMfaAssurance({
      currentLevel: 'aal1',
      nextLevel: 'aal1',
      factors: [{ id: 'factor-1', factor_type: 'totp', status: 'unverified' }],
    });
    expect(state.status).toBe('not_enrolled');
    expect(state.unverifiedTotpCount).toBe(1);
    expect(state.verifiedTotpFactors).toHaveLength(0);
  });

  it('maps a verified factor on an aal1 session to enrolled_aal1', () => {
    const state = mapMfaAssurance({
      currentLevel: 'aal1',
      nextLevel: 'aal2',
      factors: verifiedTotp,
    });
    expect(state.status).toBe('enrolled_aal1');
    expect(state.verifiedTotpFactors[0]).toMatchObject({
      id: verifiedTotp[0].id,
      friendlyName: 'Turfly platform admin',
    });
  });

  it('maps a verified factor on an aal2 session to verified_aal2', () => {
    const state = mapMfaAssurance({
      currentLevel: 'aal2',
      nextLevel: 'aal2',
      factors: verifiedTotp,
    });
    expect(state.status).toBe('verified_aal2');
  });

  it('treats a verified non-TOTP factor as an enrolled factor', () => {
    const state = mapMfaAssurance({
      currentLevel: 'aal1',
      nextLevel: 'aal2',
      factors: [{ id: 'phone-1', factor_type: 'phone', status: 'verified' }],
    });
    expect(state.status).toBe('enrolled_aal1');
    expect(state.verifiedTotpFactors).toHaveLength(0);
    expect(state.otherVerifiedFactorCount).toBe(1);
  });

  it('returns anonymous when there is no current assurance level', () => {
    const state = mapMfaAssurance({
      currentLevel: null,
      nextLevel: null,
      factors: verifiedTotp,
    });
    expect(state.status).toBe('anonymous');
  });

  it('never claims verified without a verified factor, even at aal2', () => {
    const state = mapMfaAssurance({
      currentLevel: 'aal2',
      nextLevel: 'aal2',
      factors: [],
    });
    expect(state.status).toBe('not_enrolled');
  });

  it('passes through a read failure as unavailable', () => {
    const state = mapMfaAssurance({
      currentLevel: 'aal1',
      nextLevel: null,
      factors: [],
      error: { code: 'mfa_read_failed', message: 'Could not read status.', hint: null },
    });
    expect(state.status).toBe('unavailable');
    expect(state.error?.code).toBe('mfa_read_failed');
  });
});

describe('safeAdminNextPath', () => {
  it('accepts relative platform-admin paths with query and hash', () => {
    expect(safeAdminNextPath('/platform-admin')).toBe('/platform-admin');
    expect(safeAdminNextPath('/platform-admin/overview')).toBe('/platform-admin/overview');
    expect(
      safeAdminNextPath('/platform-admin/venues?status=pending#top')
    ).toBe('/platform-admin/venues?status=pending#top');
    expect(
      safeAdminNextPath('/platform-admin/security?required=1&next=%2Fplatform-admin%2Fvenues')
    ).toBe('/platform-admin/security?required=1&next=%2Fplatform-admin%2Fvenues');
  });

  it('falls back for absolute, protocol-relative and off-scope paths', () => {
    const unsafe = [
      'https://evil.example/platform-admin',
      '//evil.example/platform-admin',
      'http://localhost/platform-admin',
      '/owner/dashboard',
      '/platform-administer',
      'platform-admin/overview',
      '',
      null,
      undefined,
      42,
    ];
    for (const value of unsafe) {
      expect(safeAdminNextPath(value)).toBe(ADMIN_OVERVIEW_PATH);
    }
  });

  it('rejects backslashes, control characters and encoded traversal', () => {
    expect(safeAdminNextPath('/platform-admin\\..\\owner/dashboard')).toBe(ADMIN_OVERVIEW_PATH);
    expect(safeAdminNextPath('/platform-admin/\noverview')).toBe(ADMIN_OVERVIEW_PATH);
    expect(safeAdminNextPath('/platform-admin/%2e%2e/owner')).toBe(ADMIN_OVERVIEW_PATH);
    expect(safeAdminNextPath('/platform-admin/%2F%2Fevil.example')).toBe(ADMIN_OVERVIEW_PATH);
    expect(safeAdminNextPath('/platform-admin//evil.example')).toBe(ADMIN_OVERVIEW_PATH);
  });

  it('uses the documented fallback when the supplied fallback is unsafe', () => {
    expect(safeAdminNextPath('//evil.example', 'https://evil.example')).toBe(ADMIN_OVERVIEW_PATH);
  });
});

describe('buildMfaSetupPath', () => {
  it('encodes the next path and marks the requirement', () => {
    expect(buildMfaSetupPath('/platform-admin/venues?status=pending')).toBe(
      '/platform-admin/security?required=1&next=%2Fplatform-admin%2Fvenues%3Fstatus%3Dpending'
    );
  });

  it('does not reflect an unsafe next target', () => {
    expect(buildMfaSetupPath('//evil.example/platform-admin')).toBe(
      `/platform-admin/security?required=1&next=${encodeURIComponent(ADMIN_OVERVIEW_PATH)}`
    );
  });
});

describe('evaluatePlatformAdminMfaGate', () => {
  it('redirects an enrolled aal1 session away from a protected admin page', () => {
    const decision = evaluatePlatformAdminMfaGate(
      stateOf({ status: 'enrolled_aal1', currentLevel: 'aal1' }),
      '/platform-admin/venues?status=pending'
    );
    expect(decision).toEqual({
      action: 'redirect',
      warning: 'none',
      redirectTo:
        '/platform-admin/security?required=1&next=%2Fplatform-admin%2Fvenues%3Fstatus%3Dpending',
    });
  });

  it('exempts the security route, including children, to avoid redirect loops', () => {
    const state = stateOf({ status: 'enrolled_aal1', currentLevel: 'aal1' });
    expect(evaluatePlatformAdminMfaGate(state, '/platform-admin/security')).toEqual({
      action: 'allow',
      warning: 'none',
    });
    expect(
      evaluatePlatformAdminMfaGate(state, '/platform-admin/security?required=1&next=%2Fx')
    ).toEqual({ action: 'allow', warning: 'none' });
    expect(evaluatePlatformAdminMfaGate(state, '/platform-admin/security/activity')).toEqual({
      action: 'allow',
      warning: 'none',
    });
  });

  it('treats a prefix lookalike as a different protected route', () => {
    const decision = evaluatePlatformAdminMfaGate(
      stateOf({ status: 'enrolled_aal1', currentLevel: 'aal1' }),
      '/platform-admin/security-notes'
    );
    expect(decision.action).toBe('redirect');
  });

  it('redirects an admin with no factor to security enrolment', () => {
    expect(evaluatePlatformAdminMfaGate(stateOf(), '/platform-admin/overview')).toMatchObject({
      action: 'redirect',
      warning: 'setup_required',
    });
  });

  it('fails closed when the MFA read is unavailable', () => {
    const state = mapMfaAssurance({
      currentLevel: null,
      factors: [],
      error: { code: 'mfa_read_failed', message: 'Unavailable', hint: null },
    });
    expect(evaluatePlatformAdminMfaGate(state, '/platform-admin/overview')).toMatchObject({
      action: 'redirect',
      warning: 'status_unavailable',
    });
  });

  it('allows a verified aal2 session', () => {
    expect(
      evaluatePlatformAdminMfaGate(
        stateOf({ status: 'verified_aal2', currentLevel: 'aal2' }),
        '/platform-admin/overview'
      )
    ).toEqual({ action: 'allow', warning: 'none' });
  });
});

describe('toMfaQrDataUrl', () => {
  it('wraps Supabase SVG output as an encoded image data URL', () => {
    const dataUrl = toMfaQrDataUrl('<svg><path d="M0 0"/></svg>');
    expect(dataUrl.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true);
    expect(dataUrl).toContain('%3Csvg%3E');
    expect(dataUrl).not.toContain('<svg>');
  });

  it('does not double-prefix an existing image data URL', () => {
    const existing = 'data:image/png;base64,abc123';
    expect(toMfaQrDataUrl(existing)).toBe(existing);
  });

  it('returns an empty string for an empty payload', () => {
    expect(toMfaQrDataUrl('   ')).toBe('');
  });
});

describe('describeMfaError', () => {
  it('maps disabled MFA to an actionable configuration message', () => {
    const info = describeMfaError(
      { code: 'mfa_enroll_not_enabled', message: 'MFA is not enabled for this project' },
      'enroll'
    );
    expect(info.code).toBe('mfa_enroll_not_enabled');
    expect(info.message).toMatch(/not enabled/i);
    expect(info.hint).toMatch(/Authentication/);
  });

  it('maps failed verification without echoing provider text or secrets', () => {
    const info = describeMfaError(
      {
        code: 'mfa_verification_failed',
        message: 'token=super-secret-value was rejected',
      },
      'verify'
    );
    expect(info.message).toMatch(/code was not accepted/i);
    expect(JSON.stringify(info)).not.toContain('super-secret-value');
  });

  it('maps HTTP 429 to a retry message', () => {
    const info = describeMfaError({ status: 429, message: 'Too many requests' }, 'verify');
    expect(info.code).toBe('rate_limited');
    expect(info.message).toMatch(/too many attempts/i);
  });

  it('prioritises an expired session over a misleading code error', () => {
    const info = describeMfaError(
      { code: 'session_expired', message: 'Invalid session' },
      'verify'
    );
    expect(info.code).toBe('session_expired');
    expect(info.message).toMatch(/session/i);
    expect(info.message).not.toMatch(/code was not accepted/i);
  });
});
