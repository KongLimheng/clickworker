import { afterEach, describe, expect, it, vi } from 'vitest';

import { chatStore, getChatState, setQuery, setTab, stopSearchTimer, subscribeChat } from './store';

afterEach(() => {
  stopSearchTimer();
});

describe('chat Zustand store', () => {
  it('updates state and notifies Zustand and compatibility subscribers', () => {
    const compatibilityListener = vi.fn();
    const zustandListener = vi.fn();
    const unsubscribe = subscribeChat(compatibilityListener);
    const unsubscribeStore = chatStore.subscribe(zustandListener);

    setTab('other');

    expect(chatStore.getState().tab).toBe('other');
    expect(getChatState().tab).toBe('other');
    expect(compatibilityListener).toHaveBeenCalledTimes(1);
    expect(zustandListener).toHaveBeenCalledTimes(1);

    unsubscribe();
    unsubscribeStore();
  });

  it('stores the search query and stops its debounce timer on cleanup', () => {
    setQuery('design');

    expect(chatStore.getState().query).toBe('design');
    stopSearchTimer();
  });
});
