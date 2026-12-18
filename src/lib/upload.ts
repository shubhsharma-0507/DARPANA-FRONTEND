import { api } from './api';

/** Compress an image file client-side (longest side 2000px, quality 0.8) so phone photos upload reliably. */
export async function compressImage(file: File, maxDim = 2000, quality = 0.8): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') return file;
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width <= maxDim && height <= maxDim && file.size < 1_500_000) {
        return resolve(file);
      }
      if (width > height && width > maxDim) {
        height = Math.round((height * maxDim) / width);
        width = maxDim;
      } else if (height > maxDim) {
        width = Math.round((width * maxDim) / height);
        height = maxDim;
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(file);
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) return resolve(file);
          const ext = file.type === 'image/png' ? 'png' : 'jpg';
          const outType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
          resolve(new File([blob], file.name.replace(/\.[^.]+$/, `.${ext}`), { type: outType }));
        },
        file.type === 'image/png' ? 'image/png' : 'image/jpeg',
        quality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

/** Signed direct-to-Cloudinary upload. The API secret never reaches the browser.
 *  When Cloudinary is not configured, the backend returns { mock: true } and we
 *  skip the actual upload and confirm immediately with the mock publicId. */
export async function uploadImage(
  file: File,
  kind: 'product' | 'shop' | 'kyc' | 'review' | 'avatar',
  onProgress?: (pct: number) => void
) {
  onProgress?.(10);
  const processed = await compressImage(file);
  onProgress?.(30);
  const sig = await api('/uploads/signature', { body: { kind } });
  if (processed.size > sig.maxBytes) {
    throw new Error(`File is too large (max ${Math.round(sig.maxBytes / 1e6)} MB)`);
  }
  onProgress?.(50);

  // Demo / no-Cloudinary mode — skip real upload
  if (sig.mock) {
    const c = await api('/uploads/confirm', { body: { publicId: sig.publicId, kind } });
    onProgress?.(100);
    return c as { publicId: string; url?: string };
  }

  const fd = new FormData();
  fd.append('file', processed);
  fd.append('api_key', sig.apiKey);
  fd.append('signature', sig.signature);
  Object.entries(sig.params).forEach(([k, v]) => fd.append(k, String(v)));
  const res = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloudName}/${sig.resourceType}/upload`, {
    method: 'POST',
    body: fd,
  });
  onProgress?.(85);
  const j = await res.json();
  if (!res.ok) throw new Error(j?.error?.message ?? 'Upload failed');
  const c = await api('/uploads/confirm', { body: { publicId: j.public_id, kind } });
  onProgress?.(100);
  return c as { publicId: string; url?: string };
}
