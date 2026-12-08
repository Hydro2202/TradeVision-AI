import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, UploadCloud, X, Clipboard } from 'lucide-react';
import { prepareImage } from '../lib/image.js';

export default function UploadZone({ images, setImages, onError, active = true, max: MAX = 3, title = 'Drop your chart screenshot here' }) {
  const fileRef = useRef(null);
  const camRef = useRef(null);
  const [drag, setDrag] = useState(false);

  const addFiles = useCallback(async (files) => {
    const list = [...files].filter((f) => f.type.startsWith('image/'));
    if (!list.length) return;
    const room = MAX - images.length;
    if (room <= 0) return onError?.(`You can upload up to ${MAX} chart${MAX > 1 ? 's (e.g. 4H + 1H + 15m)' : ''}.`);
    try {
      const prepared = await Promise.all(list.slice(0, room).map(prepareImage));
      setImages((prev) => [...prev, ...prepared].slice(0, MAX));
    } catch (e) { onError?.(e.message); }
  }, [images.length, setImages, onError, MAX]);

  // Ctrl+V / Cmd+V paste a screenshot anywhere on the page
  useEffect(() => {
    if (!active) return undefined;
    const onPaste = (e) => {
      const files = [...(e.clipboardData?.items || [])].filter((i) => i.type.startsWith('image/')).map((i) => i.getAsFile()).filter(Boolean);
      if (files.length) { e.preventDefault(); addFiles(files); }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [addFiles, active]);

  const remove = (id) => setImages((prev) => prev.filter((i) => i.id !== id));

  return (
    <div>
      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files); }}
        onClick={() => fileRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileRef.current?.click()}
        className={`group relative cursor-pointer overflow-hidden rounded-2xl border-2 border-dashed p-6 text-center transition md:p-8 ${
          drag ? 'border-brand bg-brand/5' : 'border-line hover:border-brand/60 hover:bg-brand/[0.03]'
        }`}
      >
        <div className="mx-auto mb-3 grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-brand/15 to-brand-2/15 text-brand transition group-hover:scale-105">
          <UploadCloud size={26} />
        </div>
        <p className="font-semibold">{title}</p>
        <p className="mt-1 text-sm text-muted">
          or tap to browse · <span className="hidden md:inline">paste with <kbd className="rounded border border-line px-1 text-xs">Ctrl</kbd>+<kbd className="rounded border border-line px-1 text-xs">V</kbd> · </span>{MAX > 1 ? `up to ${MAX} timeframes` : 'one chart'}
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2" onClick={(e) => e.stopPropagation()}>
          <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-medium hover:border-brand/50">
            <ImagePlus size={16} /> Gallery
          </button>
          <button type="button" onClick={() => camRef.current?.click()} className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-medium hover:border-brand/50 md:hidden">
            <Camera size={16} /> Camera
          </button>
          <button
            type="button"
            onClick={async () => {
              try {
                const items = await navigator.clipboard.read();
                const files = [];
                for (const it of items) {
                  const t = it.types.find((x) => x.startsWith('image/'));
                  if (t) files.push(new File([await it.getType(t)], 'pasted.png', { type: t }));
                }
                files.length ? addFiles(files) : onError?.('No image found in your clipboard.');
              } catch { onError?.('Clipboard access was blocked. Use Ctrl+V instead.'); }
            }}
            className="hidden items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-medium hover:border-brand/50 md:inline-flex"
          >
            <Clipboard size={16} /> Paste
          </button>
        </div>
        <input ref={fileRef} type="file" accept="image/*" multiple={MAX > 1} hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
        <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
      </div>

      {images.length > 0 && (
        <div className="mt-3 grid grid-cols-3 gap-3">
          {images.map((img, i) => (
            <div key={img.id} className="fade-up group relative aspect-[4/3] overflow-hidden rounded-xl border border-line bg-surface-2">
              <img src={img.preview} alt={img.name} className="size-full object-cover" />
              <span className="absolute left-1.5 top-1.5 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold text-white">#{i + 1}</span>
              <button type="button" onClick={() => remove(img.id)} aria-label="Remove image"
                className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-black/60 text-white opacity-90 hover:bg-sell">
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
