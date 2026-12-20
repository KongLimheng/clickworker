import { useRef, useState } from 'react';

const MAX_COVER_BYTES = 30 * 1024 * 1024;
const COVER_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export interface CoverImageFieldProps {
  coverUrl: string | null;
  onChange: (coverUrl: string | null) => void;
}

/** Resume cover image upload/remove using the uploads API. */
export default function CoverImageField({ coverUrl, onChange }: CoverImageFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!COVER_TYPES.includes(file.type)) {
      setError('Choose an image file (JPG, PNG or WebP).');
      return;
    }
    if (file.size > MAX_COVER_BYTES) {
      setError('That image is over 30 MB. Choose a smaller cover image.');
      return;
    }
    const bridge = window.cwResumeBridge;
    if (!bridge) {
      setError('Cover upload is unavailable right now. Refresh the page and try again.');
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const uploaded = await bridge.uploadCover(file);
      onChange(uploaded.url);
      window.showToast?.('Cover image uploaded');
    } catch (uploadError) {
      const message = bridge.errorMessage(uploadError);
      setError(message);
      window.showToast?.(message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-bold text-slate-700">
            Cover image <span className="font-normal text-slate-400">(optional)</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            A wide banner shown at the top of your resume profile. JPG, PNG or WebP up to 30 MB.
          </p>
        </div>
        {coverUrl ? (
          <button
            type="button"
            id="rs-cover-remove"
            onClick={() => {
              setError(null);
              onChange(null);
              if (inputRef.current) inputRef.current.value = '';
            }}
            disabled={uploading}
            className="rounded-xl px-3 py-2 text-xs font-bold text-cwRed hover:bg-cwRedLight disabled:opacity-50"
          >
            <i className="fa-solid fa-trash-can mr-1" aria-hidden="true" />
            Remove
          </button>
        ) : null}
      </div>

      {coverUrl ? (
        <div
          id="rs-cover-preview"
          className="mt-3 h-32 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 sm:h-36"
        >
          <img src={coverUrl} alt="Resume cover preview" className="h-full w-full object-cover" />
        </div>
      ) : (
        <div className="mt-3 flex items-center gap-3">
          <button
            type="button"
            id="rs-cover-upload"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="inline-flex items-center gap-2 rounded-xl bg-cwBlueLight px-3 py-2 text-xs font-bold text-cwBlue hover:bg-blue-100 disabled:opacity-60"
          >
            <i className={`fa-solid ${uploading ? 'fa-spinner fa-spin' : 'fa-image'}`} aria-hidden="true" />
            {uploading ? 'Uploading cover...' : 'Upload cover'}
          </button>
          <span className="text-[11px] text-slate-400">No cover image yet</span>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        id="rs-cover-input"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          void handleFile(file);
        }}
      />
      {error ? (
        <p role="alert" className="mt-2 text-[11px] font-semibold text-cwRed">
          {error}
        </p>
      ) : null}
      {coverUrl && uploading ? (
        <p role="status" className="mt-2 text-[11px] text-slate-500">
          Uploading a new cover...
        </p>
      ) : null}
    </div>
  );
}
