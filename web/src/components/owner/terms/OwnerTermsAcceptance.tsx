'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { acceptOwnerTermsAction } from '@/app/owner/auth-actions';
import { OwnerTermsGate } from '@/components/owner/terms/OwnerTermsGate';
import { OWNER_TERMS_VERSION } from '@/lib/legal/owner-terms';

export function OwnerTermsAcceptance({ next }: { next: string }) {
  const formRef = React.useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(
    async (_: unknown, formData: FormData) => acceptOwnerTermsAction(null, formData),
    null as { error?: string } | null
  );

  return (
    <form ref={formRef} action={action}>
      <input type="hidden" name="terms_version" value={OWNER_TERMS_VERSION} />
      <input type="hidden" name="next" value={next} />
      <OwnerTermsGate
        onAccept={() => formRef.current?.requestSubmit()}
        busy={pending}
        error={state?.error ?? null}
      />
    </form>
  );
}
