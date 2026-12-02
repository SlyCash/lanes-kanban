import { useCallback, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { errorMessage } from '../lib/errors';
import { getClient } from '../lib/supabase';

type SessionState =
  | { status: 'loading' }
  | { status: 'ready'; user: User }
  | { status: 'error'; error: string };

// Shared across StrictMode double-mounts so a first visit creates exactly one guest.
let bootPromise: Promise<User> | null = null;

async function ensureGuest(): Promise<User> {
  const auth = getClient().auth;
  const { data, error } = await auth.getSession();
  if (error) throw error;
  if (data.session?.user) return data.session.user;

  // First launch on this browser: create an anonymous (guest) account.
  const res = await auth.signInAnonymously();
  if (res.error) throw res.error;
  if (!res.data.user) throw new Error('Supabase did not return a guest user.');
  return res.data.user;
}

function friendlyError(e: unknown): string {
  const message = errorMessage(e);
  if (/anonymous sign-ins are disabled/i.test(message)) {
    return 'Guest sign-in is turned off for this Supabase project. Turn on "Allow anonymous sign-ins" under Authentication → Sign In / Providers, then try again.';
  }
  if (/failed to fetch|network/i.test(message)) {
    return 'Could not reach the server. Check your connection and try again.';
  }
  return message;
}

export function useGuestSession() {
  const [state, setState] = useState<SessionState>({ status: 'loading' });

  const start = useCallback(() => {
    setState({ status: 'loading' });
    bootPromise ??= ensureGuest();
    bootPromise.then(
      (user) => setState({ status: 'ready', user }),
      (e) => {
        bootPromise = null;
        setState({ status: 'error', error: friendlyError(e) });
      },
    );
  }, []);

  useEffect(() => {
    start();
    // If the session is ever lost (expired refresh token, signed out in another tab),
    // quietly start a new guest session.
    const { data } = getClient().auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        bootPromise = null;
        start();
      }
    });
    return () => data.subscription.unsubscribe();
  }, [start]);

  /** Signs out and creates a brand-new, empty guest board. */
  const startNewGuest = useCallback(async () => {
    bootPromise = null;
    await getClient().auth.signOut();
    // onAuthStateChange('SIGNED_OUT') restarts the session.
  }, []);

  return { ...state, retry: start, startNewGuest };
}
