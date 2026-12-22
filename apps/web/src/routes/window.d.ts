/** Legacy globals used by the React route pages. */
export {};

declare global {
  interface Window {
    DASH?: {
      open(): void;
      close(): void;
    };
    openApplicationsDrawer?: () => void;
    closeApplicationsDrawer?: () => void;
  }
}
