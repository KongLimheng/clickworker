/**
 * Global toast queue and legacy UI helper bridge. Replaces legacy
 * public/legacy/core/ui-helpers.js while keeping window.showToast and
 * window.toggleMobileMenu available to classic scripts and inline handlers.
 */
export interface ToastItem {
  id: string;
  message: string;
  leaving: boolean;
}

let toasts: ToastItem[] = [];
const listeners = new Set<() => void>();
let sequence = 0;

function emit(): void {
  for (const listener of listeners) listener();
}

/** Current immutable toast list for React's useSyncExternalStore. */
export function getToasts(): ToastItem[] {
  return toasts;
}

/** Subscribes to toast queue changes; returns an unsubscribe function. */
export function subscribeToasts(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Removes one toast from the queue. */
export function dismissToast(id: string): void {
  const next = toasts.filter((toast) => toast.id !== id);
  if (next.length === toasts.length) return;
  toasts = next;
  emit();
}

/** Adds a toast and schedules its leave animation/removal. */
export function pushToast(message: string): ToastItem {
  sequence += 1;
  const item: ToastItem = {
    id: `toast-${sequence}`,
    message: String(message ?? ''),
    leaving: false,
  };
  toasts = [...toasts, item];
  emit();
  setTimeout(() => {
    toasts = toasts.map((toast) => (toast.id === item.id ? { ...toast, leaving: true } : toast));
    emit();
  }, 3500);
  setTimeout(() => {
    dismissToast(item.id);
  }, 3800);
  return item;
}

/** Legacy-compatible toast entry point (`window.showToast`). */
export function showToast(message: string): void {
  pushToast(message);
}

/** Toggles the legacy mobile menu panel. */
export function toggleMobileMenu(): void {
  if (typeof document === 'undefined') return;
  document.getElementById('mobile-menu')?.classList.toggle('hidden');
}

/** Installs the legacy globals before classic scripts load. */
export function installLegacyUiHelpers(): void {
  if (typeof window === 'undefined') return;
  window.showToast = showToast;
  window.toggleMobileMenu = toggleMobileMenu;
}
