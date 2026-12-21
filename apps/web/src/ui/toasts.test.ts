import { afterEach, describe, expect, it, vi } from 'vitest';

import { dismissToast, getToasts, pushToast, showToast, subscribeToasts, toggleMobileMenu } from './toasts';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  for (const toast of getToasts()) dismissToast(toast.id);
});

describe('global toast queue', () => {
  it('adds toasts, notifies subscribers and schedules leave/removal', () => {
    vi.useFakeTimers();
    const listener = vi.fn();
    const unsubscribe = subscribeToasts(listener);

    const first = pushToast('Saved');
    expect(first).toMatchObject({ message: 'Saved', leaving: false });
    expect(getToasts()).toHaveLength(1);
    expect(listener).toHaveBeenCalledTimes(1);

    showToast('Second');
    const second = getToasts()[1];
    if (!second) throw new Error('second toast missing');
    expect(getToasts().map((toast) => toast.message)).toEqual(['Saved', 'Second']);
    expect(listener).toHaveBeenCalledTimes(2);

    vi.advanceTimersByTime(3500);
    expect(getToasts().find((toast) => toast.id === first.id)?.leaving).toBe(true);
    expect(getToasts().find((toast) => toast.id === second.id)?.leaving).toBe(true);

    vi.advanceTimersByTime(300);
    expect(getToasts()).toHaveLength(0);
    unsubscribe();
  });

  it('dismisses one toast without touching others', () => {
    vi.useFakeTimers();
    const first = pushToast('One');
    const second = pushToast('Two');

    dismissToast(first.id);

    expect(getToasts().map((toast) => toast.id)).toEqual([second.id]);
  });

  it('coerces non-string messages safely', () => {
    const item = pushToast(123 as unknown as string);
    expect(item.message).toBe('123');
    dismissToast(item.id);
  });
});

describe('legacy mobile menu helper', () => {
  it('toggles the hidden class when the mobile menu exists', () => {
    const target = { classList: { toggle: vi.fn() } };
    const getElementById = vi.fn(() => target);
    vi.stubGlobal('document', { getElementById });

    toggleMobileMenu();

    expect(getElementById).toHaveBeenCalledWith('mobile-menu');
    expect(target.classList.toggle).toHaveBeenCalledWith('hidden');
  });

  it('is a no-op when the menu is absent', () => {
    vi.stubGlobal('document', { getElementById: vi.fn(() => null) });
    expect(() => toggleMobileMenu()).not.toThrow();
  });
});
