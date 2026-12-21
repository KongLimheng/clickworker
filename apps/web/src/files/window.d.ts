import type { FilesBridge } from './bridge';

declare global {
  interface Window {
    /** Authenticated blob downloads for private API files used by legacy screens. */
    cwFilesBridge?: FilesBridge;
  }
}

export {};
