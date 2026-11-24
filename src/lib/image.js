// Image helpers: resize large screenshots before upload (keeps text crisp, saves bandwidth),
// and create small thumbnails for history.
function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read this image.')); };
    img.src = url;
  });
}

function draw(img, maxSide) {
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * scale);
  c.height = Math.round(img.height * scale);
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

export async function prepareImage(file) {
  const img = await loadImage(file);
  const canvas = draw(img, 2400);
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.92));
  const thumb = draw(img, 360).toDataURL('image/jpeg', 0.7);
  return {
    id: crypto.randomUUID?.() || String(Date.now() + Math.random()),
    file: new File([blob], (file.name || 'chart').replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }),
    preview: URL.createObjectURL(blob),
    thumb,
    name: file.name || 'Pasted chart',
  };
}
