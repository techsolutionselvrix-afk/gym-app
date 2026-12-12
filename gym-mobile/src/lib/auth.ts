import { Platform } from 'react-native';
import { router } from 'expo-router';
import { supabase } from './supabase';
import { showConfirm } from '@/components/ConfirmDialog';

async function doSignOut() {
  await supabase.auth.signOut();
  router.replace('/');
}

/** Call from any screen to sign out with themed confirmation. */
export function signOutWithConfirm() {
  showConfirm({
    title: 'Sign out?',
    message: 'You’ll need your email and password to sign back in.',
    confirmText: 'Sign out',
    cancelText: 'Cancel',
    destructive: true,
    onConfirm: () => { void doSignOut(); },
  });
}

/** Where Supabase sends the user after they click a password-reset link. */
export function resetRedirectUrl() {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `${window.location.origin}/reset-password`;
  }
  return undefined;
}

/** Email a password-reset link. Throws with a readable message on failure. */
export async function sendPasswordReset(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: resetRedirectUrl(),
  });
  if (error) {
    throw new Error(
      /rate limit/i.test(error.message)
        ? 'Too many requests. Wait a few minutes and try again.'
        : error.message,
    );
  }
}
