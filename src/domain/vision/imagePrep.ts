export interface PreparedPhoto {
  dataUrl: string;
  thumbDataUrl: string;
  width: number;
  height: number;
  hash: string;
  approxBytes: number;
}

export async function sha256Hex(text: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 24);
  }
  // 极简环境兜底哈希
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片无法读取，请换一张常见格式的照片'));
    img.src = src;
  });
}

function renderScaledJpeg(
  img: HTMLImageElement,
  maxSide: number,
  initialQuality: number,
  maxBytes: number,
): { dataUrl: string; width: number; height: number } {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) throw new Error('图片尺寸无效');

  const scale = Math.min(1, maxSide / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * scale));
  const ch = Math.max(1, Math.round(h * scale));

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法初始化图像画布');
  ctx.drawImage(img, 0, 0, cw, ch);

  let quality = initialQuality;
  let dataUrl = canvas.toDataURL('image/jpeg', quality);
  for (let i = 0; i < 3 && Math.floor(dataUrl.length * 0.75) > maxBytes && quality > 0.42; i++) {
    quality = Math.max(0.42, quality - 0.14);
    dataUrl = canvas.toDataURL('image/jpeg', quality);
  }
  return { dataUrl, width: cw, height: ch };
}

/**
 * 图像预处理：
 * - 主图压至最长边 1024px、约 <= 220KB（兼顾识别细节与 2-4 秒极速上传）
 * - 缩略图压至最长边 240px、约 <= 22KB（首页时间轴毫秒级流畅渲染）
 * - 计算 SHA-256 指纹用于同图去重缓存
 */
export async function preparePhotoFromSource(source: File | Blob | string): Promise<PreparedPhoto> {
  const objectUrl = typeof source === 'string' ? source : URL.createObjectURL(source);
  try {
    const img = await loadImage(objectUrl);
    const main = renderScaledJpeg(img, 1024, 0.82, 220 * 1024);
    const thumb = renderScaledJpeg(img, 240, 0.72, 24 * 1024);
    const hash = await sha256Hex(main.dataUrl);
    return {
      dataUrl: main.dataUrl,
      thumbDataUrl: thumb.dataUrl,
      width: main.width,
      height: main.height,
      hash,
      approxBytes: Math.floor(main.dataUrl.length * 0.75),
    };
  } finally {
    if (typeof source !== 'string') URL.revokeObjectURL(objectUrl);
  }
}
