import type { SyntheticEvent } from 'react';

const cache = new Map<string, Function>();

/** Runs an original inline handler such as "openModal(3)" against the legacy globals. */
export function inline(code: string) {
  return (event: SyntheticEvent) => {
    let fn = cache.get(code);
    if (!fn) {
      fn = new Function('event', code);
      cache.set(code, fn);
    }
    if (fn.call(event.currentTarget, event) === false) event.preventDefault();
  };
}
