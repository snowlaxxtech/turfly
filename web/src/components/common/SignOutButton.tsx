'use client';

import { signOut } from '@/app/auth/auth-actions';

export function SignOutButton() {
  return (
    <form action={signOut}>
      <button type="submit" className="text-xs font-bold text-slate-500 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors">
        Sign out →
      </button>
    </form>
  );
}
