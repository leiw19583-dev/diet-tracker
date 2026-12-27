import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import type { PhotoRecord, V2BackupPayload } from '../types';
import { PHOTO_ID_RE, V2BackupSchema } from '../schemas';
import { parseV1Backup } from './v1Migration';

function dataUrlToBytes(dataUrl: string): Uint8Array | null {
  const comma = dataUrl.indexOf(',');
  if (comma === -1) return null;
  const b64 = dataUrl.slice(comma + 1);
  try {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

function bytesToDataUrl(bytes: Uint8Array, mime = 'image/jpeg'): string {
  let bin = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return `data:${mime};base64,${btoa(bin)}`;
}

/**
 * 打包完整备份（.wahaw.zip）：包含 data.json + photos/<id>.jpg + photos/<id>.thumb.jpg
 */
export function buildZipBackup(payload: V2BackupPayload, photos: PhotoRecord[]): Uint8Array {
  const files: Record<string, Uint8Array> = {};
  const validPhotoIds: string[] = [];

  for (const photo of photos) {
    if (!PHOTO_ID_RE.test(photo.id)) continue;
    const imgBytes = dataUrlToBytes(photo.dataUrl);
    if (imgBytes) {
      files[`photos/${photo.id}.jpg`] = imgBytes;
      validPhotoIds.push(photo.id);
    }
    const thumbBytes = dataUrlToBytes(photo.thumbDataUrl);
    if (thumbBytes) {
      files[`photos/${photo.id}.thumb.jpg`] = thumbBytes;
    }
  }

  const manifest: V2BackupPayload = {
    ...payload,
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    photoIds: validPhotoIds,
  };
  files['data.json'] = strToU8(JSON.stringify(manifest, null, 2));

  return zipSync(files, { level: 6 });
}

export interface ParsedBackupBundle {
  ok: true;
  sourceFormat: 'v2-zip' | 'v2-json' | 'v1-json';
  payload: V2BackupPayload;
  photos: PhotoRecord[];
}

export interface BackupParseError {
  ok: false;
  error: string;
}

export function parseJsonBackupText(text: string): ParsedBackupBundle | BackupParseError {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: '文件不是合法的 JSON 格式。' };
  }

  if (parsed && typeof parsed === 'object' && 'schemaVersion' in parsed) {
    const res = V2BackupSchema.safeParse(parsed);
    if (!res.success) {
      const issue = res.error.issues[0];
      return { ok: false, error: `v2 备份校验失败：${issue?.path.join('.') || ''} ${issue?.message || ''}`.trim() };
    }
    return {
      ok: true,
      sourceFormat: 'v2-json',
      payload: res.data,
      photos: [],
    };
  }

  const v1 = parseV1Backup(parsed);
  if (!v1.ok) return v1;
  return {
    ok: true,
    sourceFormat: 'v1-json',
    payload: v1.payload,
    photos: [],
  };
}

export function parseZipBackupBytes(bytes: Uint8Array): ParsedBackupBundle | BackupParseError {
  let unzipped: Record<string, Uint8Array>;
  try {
    unzipped = unzipSync(bytes);
  } catch {
    return { ok: false, error: '无法解压该文件，请确认是有效的 .wahaw.zip 备份包。' };
  }

  const dataEntry = unzipped['data.json'];
  if (!dataEntry) {
    return { ok: false, error: '压缩包中缺少核心数据文件 data.json。' };
  }

  const jsonRes = parseJsonBackupText(strFromU8(dataEntry));
  if (!jsonRes.ok) return jsonRes;

  const photos: PhotoRecord[] = [];
  const seen = new Set<string>();

  for (const [entryPath, data] of Object.entries(unzipped)) {
    const m = /^photos\/([a-z0-9]{1,40})\.jpg$/.exec(entryPath);
    if (!m) continue;
    const id = m[1];
    if (seen.has(id)) continue;
    seen.add(id);
    const fullUrl = bytesToDataUrl(data, 'image/jpeg');
    const thumbEntry = unzipped[`photos/${id}.thumb.jpg`];
    const thumbUrl = thumbEntry ? bytesToDataUrl(thumbEntry, 'image/jpeg') : fullUrl;
    photos.push({
      id,
      dataUrl: fullUrl,
      thumbDataUrl: thumbUrl,
      width: 0,
      height: 0,
      createdAt: Date.now(),
    });
  }

  return {
    ok: true,
    sourceFormat: 'v2-zip',
    payload: jsonRes.payload,
    photos,
  };
}
