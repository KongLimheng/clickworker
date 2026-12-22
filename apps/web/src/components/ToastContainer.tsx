import { useEffect, useState, useSyncExternalStore } from 'react';

import { getToasts, subscribeToasts, type ToastItem } from '../ui/toasts';

/** One animated toast matching the legacy visual style, rendered safely as React text. */
function ToastView({ toast }: { toast: ToastItem }) {
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const hidden = !entered || toast.leaving;
  return (
    <div
      className={`pointer-events-auto flex items-center gap-3 bg-cwNavy text-white px-4 py-3 rounded-2xl shadow-xl border border-slate-700 text-xs sm:text-sm font-semibold transform transition-all duration-300 ${
        hidden ? 'translate-y-2 opacity-0' : ''
      }`}
    >
      <span className="w-2.5 h-2.5 rounded-full bg-cwRed shrink-0" />
      <span>{toast.message}</span>
    </div>
  );
}

/** React toast viewport subscribed to the typed global toast queue. */
export default function ToastContainer() {
  const toasts = useSyncExternalStore(subscribeToasts, getToasts, getToasts);
  return (
    <div
      id="toast-container"
      aria-live="polite"
      aria-atomic="false"
      className="fixed bottom-40 right-5 z-50 flex flex-col gap-2 pointer-events-none max-w-sm"
    >
      {toasts.map((toast) => (
        <ToastView key={toast.id} toast={toast} />
      ))}
    </div>
  );
}
