import { beforeEach, describe, expect, it } from 'vitest';
import { parseV1Backup } from '../backup/v1Migration';
import { buildZipBackup, parseJsonBackupText, parseZipBackupBytes } from '../backup/zipBackup';
import {
  addMealEntry,
  clearAllData,
  db,
  exportV2Payload,
  logWeight,
  restoreFromBackup,
  savePhoto,
  saveProfile,
} from '../../storage/db';

describe('旧版 wahaw v1.x 无损迁移与 ZIP 含图完整备份', () => {
  beforeEach(async () => {
    await clearAllData();
  });

  it('100% 无损解析导入 wahaw v1.1.0 备份 JSON', () => {
    const v1Json = {
      profile: {
        sex: 'female',
        age: 26,
        height: 163,
        weight: 54.6,
        targetWeight: 50,
        goalType: 'lose',
        calorieGoal: 1400,
        macroGoals: { p: 0, c: 0, f: 0 },
        setupDone: true,
      },
      days: {
        '2026-12-22': {
          burned: 180,
          meals: {
            breakfast: [
              {
                id: 'e1',
                foodId: 'egg',
                name: '鸡蛋',
                grams: 100,
                kcal: 144,
                p: 13.3,
                c: 2.8,
                f: 8.8,
                photo: 'p12345abc',
              },
            ],
            lunch: [],
            dinner: [],
            snack: [],
          },
        },
      },
      weights: [{ date: '2026-12-22', kg: 54.6 }],
      foods: [
        {
          id: 'c1',
          name: '自制鸡肉丸',
          kcal: 150,
          p: 20,
          c: 5,
          f: 5,
          unit: { name: '颗', grams: 25 },
        },
      ],
      foodUsage: { egg: 5 },
      foodEdits: {
        rice: { kcal: 120, p: 2.8, c: 26, f: 0.4, unitName: '小碗', unitGrams: 130 },
      },
    };

    const res = parseV1Backup(v1Json);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.summary.mealCount).toBe(1);
      expect(res.summary.weightCount).toBe(1);
      expect(res.summary.customFoodCount).toBe(1);
      expect(res.summary.editedFoodCount).toBe(1);
      expect(res.payload.meals[0].photoId).toBe('p12345abc');
      expect(res.payload.dayExtras[0].burned).toBe(180);
    }

    // 经统一 JSON 入口也能自动识别为 v1-json
    const auto = parseJsonBackupText(JSON.stringify(v1Json));
    expect(auto.ok).toBe(true);
    if (auto.ok) expect(auto.sourceFormat).toBe('v1-json');
  });

  it('拒绝非法越界的旧版备份数值', () => {
    const bad = parseV1Backup({
      profile: {},
      days: {},
      weights: [{ date: '2026-12-22', kg: 999 }],
      foods: [],
      foodUsage: {},
    });
    expect(bad.ok).toBe(false);
  });

  it('Dexie 写入 -> 打包 .wahaw.zip（含照片）-> 清库 -> 完整无损还原', async () => {
    await saveProfile({ height: 170, targetWeight: 58, setupDone: true });
    await logWeight('2026-12-27', 61.2);
    const fakePhotoUrl = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/';
    await savePhoto({
      id: 'p999abc',
      dataUrl: fakePhotoUrl,
      thumbDataUrl: fakePhotoUrl,
      width: 640,
      height: 480,
      createdAt: Date.now(),
    });
    await addMealEntry({
      id: 'm100',
      date: '2026-12-27',
      meal: 'lunch',
      foodId: null,
      name: '黄焖鸡米饭',
      grams: 450,
      kcal: 640,
      p: 35,
      c: 75,
      f: 21,
      photoId: 'p999abc',
      entrySource: 'ai-photo',
      createdAt: Date.now(),
    });

    const { payload, photos } = await exportV2Payload();
    const zipBytes = buildZipBackup(payload, photos);
    expect(zipBytes.byteLength).toBeGreaterThan(100);

    await clearAllData();
    expect(await db.meals.count()).toBe(0);
    expect(await db.photos.count()).toBe(0);

    const parsed = parseZipBackupBytes(zipBytes);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.sourceFormat).toBe('v2-zip');
    expect(parsed.photos.length).toBe(1);
    expect(parsed.photos[0].id).toBe('p999abc');

    await restoreFromBackup(parsed.payload, parsed.photos);
    expect(await db.meals.count()).toBe(1);
    expect(await db.weights.count()).toBe(1);
    expect(await db.photos.count()).toBe(1);
    expect((await db.photos.get('p999abc'))?.dataUrl).toBe(fakePhotoUrl);
  });
});
