import type { FoodItem } from '../types';
import { round1, safeNum } from '../nutrition/calculator';
import { platformHttpJson } from '../../platform/http';

const OFF_SEARCH_ENDPOINT = 'https://search.openfoodfacts.org/search';
const OFF_BARCODE_ENDPOINT = 'https://world.openfoodfacts.org/api/v2/product';
const CACHE_KEY = 'wahaw-off-cache-v2';
const CACHE_TTL = 7 * 24 * 3600 * 1000;
const MAX_KCAL = 950;

function cleanBrand(v: unknown): string {
  const s = Array.isArray(v) ? v[0] : v;
  if (typeof s !== 'string') return '';
  return s.replace(/^[a-z]{2}:/i, '').replace(/\s+/g, ' ').trim().slice(0, 30);
}

function cleanMacro(v: unknown): number {
  const n = safeNum(v, NaN);
  return Number.isFinite(n) && n >= 0 && n <= 100 ? round1(n) : 0;
}

export function isRelevantOffResult(name: string, query: string): boolean {
  const n = name.toLowerCase();
  const q = query.toLowerCase();
  if (!n || !q) return false;
  const cjk = q.match(/[\u4e00-\u9fff]/g) ?? [];
  const words = q.match(/[a-z]{2,}/g) ?? [];
  if (!cjk.length && !words.length) return false;
  return cjk.every((ch) => n.includes(ch)) && words.every((w) => n.includes(w));
}

function readCache(): Record<string, { at: number; items: FoodItem[] }> {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, { at: number; items: FoodItem[] }>) : {};
  } catch {
    return {};
  }
}

function writeCache(cache: Record<string, { at: number; items: FoodItem[] }>): void {
  try {
    const keys = Object.keys(cache);
    if (keys.length > 150) {
      keys.sort((a, b) => (cache[a].at || 0) - (cache[b].at || 0));
      for (let i = 0; i < keys.length - 150; i++) delete cache[keys[i]];
    }
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // 忽略存储满异常
  }
}

/**
 * 扫描包装食品条形码直查 Open Food Facts v2 API（精准度远高于模糊搜索）
 */
export async function lookupBarcodeOpenFoodFacts(
  barcode: string,
  fetchImpl?: typeof fetch,
): Promise<{ ok: true; food: FoodItem } | { ok: false; error: string }> {
  const code = barcode.replace(/[^0-9]/g, '');
  if (code.length < 8 || code.length > 14) {
    return { ok: false, error: '条形码格式不对，请输入或扫描 8–14 位商品条码。' };
  }

  try {
    const url = `${OFF_BARCODE_ENDPOINT}/${code}.json?fields=code,product_name,product_name_zh,brands,nutriments,serving_quantity`;
    const resp = await platformHttpJson({
      url,
      method: 'GET',
      headers: { 'User-Agent': 'wahaw/2.0 (Android)' },
      timeoutMs: 10_000,
      fetchImpl,
    });
    if (!resp.ok) return { ok: false, error: `条码查询服务返回异常（HTTP ${resp.status}）。` };
    const data = (resp.data ?? {}) as {
      status?: number;
      product?: {
        code?: string;
        product_name?: string;
        product_name_zh?: string;
        brands?: string;
        serving_quantity?: number | string;
        nutriments?: Record<string, unknown>;
      };
    };

    if (data.status !== 1 || !data.product) {
      return { ok: false, error: `暂未在开放食品库找到条码 ${code}，你可以直接拍照识别或手动录入。` };
    }

    const p = data.product;
    const rawName = (p.product_name_zh || p.product_name || '').trim().slice(0, 60);
    const n = p.nutriments ?? {};
    const kcal = safeNum(n['energy-kcal_100g'], NaN);
    if (!rawName || !Number.isFinite(kcal) || kcal < 0 || kcal > MAX_KCAL) {
      return { ok: false, error: `找到商品「${rawName || code}」，但缺少有效的每 100 克热量数据。` };
    }

    const brand = cleanBrand(p.brands);
    const serving = safeNum(p.serving_quantity, 100);
    const food: FoodItem = {
      id: `barcode_${code}`,
      name: brand && !rawName.includes(brand) ? `${brand} ${rawName}` : rawName,
      brand,
      category: '条码商品',
      kcal: round1(kcal),
      p: cleanMacro(n.proteins_100g),
      c: cleanMacro(n.carbohydrates_100g),
      f: cleanMacro(n.fat_100g),
      unit: { name: '份', grams: serving > 0 && serving <= 2000 ? round1(serving) : 100 },
      custom: false,
      online: true,
      barcode: code,
      source: 'barcode',
    };
    return { ok: true, food };
  } catch {
    return { ok: false, error: '条码联网查询失败，请检查网络连接。' };
  }
}

export async function searchOpenFoodFacts(
  query: string,
  fetchImpl?: typeof fetch,
): Promise<{ items: FoodItem[]; cached: boolean; error?: boolean }> {
  const q = query.trim();
  if (q.length < 2) return { items: [], cached: false };

  const cache = readCache();
  const key = q.toLowerCase();
  const hit = cache[key];
  if (hit && Date.now() - hit.at < CACHE_TTL) {
    return { items: hit.items, cached: true };
  }

  try {
    const url = `${OFF_SEARCH_ENDPOINT}?q=${encodeURIComponent(q)}&page_size=20&fields=code,product_name,brands,nutriments`;
    const resp = await platformHttpJson({
      url,
      method: 'GET',
      headers: { 'User-Agent': 'wahaw/2.0 (Android)' },
      timeoutMs: 10_000,
      fetchImpl,
    });
    if (!resp.ok) return { items: [], cached: false, error: true };
    const json = (resp.data ?? {}) as {
      hits?: Array<{
        code?: string;
        product_name?: string;
        brands?: string | string[];
        nutriments?: Record<string, unknown>;
        product?: {
          code?: string;
          product_name?: string;
          brands?: string | string[];
          nutriments?: Record<string, unknown>;
        };
      }>;
    };
    const hits = Array.isArray(json.hits) ? json.hits : [];
    const seen = new Set<string>();
    const items: FoodItem[] = [];

    for (const raw of hits) {
      if (items.length >= 12) break;
      const p = raw.product ?? raw;
      const name = typeof p.product_name === 'string' ? p.product_name.replace(/\s+/g, ' ').trim().slice(0, 60) : '';
      if (!name || !isRelevantOffResult(name, q)) continue;
      const n = p.nutriments ?? {};
      const kcal = safeNum(n['energy-kcal_100g'], NaN);
      if (!Number.isFinite(kcal) || kcal < 0 || kcal > MAX_KCAL) continue;
      const brand = cleanBrand(p.brands);
      const dedup = `${name}|${brand}|${Math.round(kcal)}`.toLowerCase();
      if (seen.has(dedup)) continue;
      seen.add(dedup);
      const code = typeof p.code === 'string' ? p.code.replace(/[^0-9A-Za-z]/g, '').slice(0, 24) : '';
      items.push({
        id: `off_${code || Math.abs(dedup.length * 31 + items.length)}`,
        name,
        brand,
        category: '联网商品',
        kcal: round1(kcal),
        p: cleanMacro(n.proteins_100g),
        c: cleanMacro(n.carbohydrates_100g),
        f: cleanMacro(n.fat_100g),
        unit: { name: '份', grams: 100 },
        custom: false,
        online: true,
        source: 'off',
      });
    }

    cache[key] = { at: Date.now(), items };
    writeCache(cache);
    return { items, cached: false };
  } catch {
    return { items: [], cached: false, error: true };
  }
}
