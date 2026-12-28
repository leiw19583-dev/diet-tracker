import { Capacitor } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Share } from '@capacitor/share';

export const isNativePlatform = (): boolean => Capacitor.isNativePlatform();

export async function hapticLight(): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    // 忽略不支持震动的设备
  }
}

export async function hapticMedium(): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    await Haptics.impact({ style: ImpactStyle.Medium });
  } catch {
    // 忽略
  }
}

/**
 * 跨端拍照/选图：
 * - Android 原生走 Capacitor Camera（支持直接调系统相机与相册）
 * - Web 端由页面内的 <input type="file" accept="image/*" capture="environment"> 接管，返回 null 表示交由文件选择器处理
 */
export async function captureNativePhoto(mode: 'camera' | 'gallery'): Promise<string | null> {
  if (!isNativePlatform()) return null;
  const photo = await Camera.getPhoto({
    quality: 85,
    allowEditing: false,
    resultType: CameraResultType.DataUrl,
    source: mode === 'camera' ? CameraSource.Camera : CameraSource.Photos,
  });
  return photo.dataUrl ?? null;
}

function uint8ToBase64(bytes: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

/**
 * 跨端导出文件（支持 JSON、.wahaw.zip 与 PNG 打卡海报）
 */
export async function exportBinaryFile(
  bytes: Uint8Array,
  filename: string,
  mimeType: string,
  dialogTitle = '保存或分享 wahaw 文件',
): Promise<void> {
  if (isNativePlatform()) {
    const base64 = uint8ToBase64(bytes);
    const saved = await Filesystem.writeFile({
      path: filename,
      data: base64,
      directory: Directory.Cache,
    });
    await Share.share({
      title: filename,
      url: saved.uri,
      dialogTitle,
    });
    return;
  }

  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
