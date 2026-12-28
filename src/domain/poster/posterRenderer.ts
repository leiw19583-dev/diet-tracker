import { MEALS, type MealEntry, type NutrientSum } from '../types';
import { formatDateCN, weekdayCN } from '../nutrition/dateUtils';

export type PosterTemplateId = 'sketch' | 'cream' | 'minimal';

export interface PosterMoodPreset {
  id: string;
  label: string;
  defaultQuote: string;
}

export const POSTER_MOODS: readonly PosterMoodPreset[] = [
  { id: 'happy', label: '✨ 元气满满', defaultQuote: '今天也是认真爱自己的漂亮宝贝～' },
  { id: 'steady', label: '🥗 稳稳控卡', defaultQuote: '慢慢来，轻盈和好状态都在路上。' },
  { id: 'cycle', label: '🌸 生理期佛系', defaultQuote: '特殊时期善待自己，吃饱喝暖不焦虑。' },
  { id: 'workout', label: '🏃‍♀️ 运动暴汗', defaultQuote: '多巴胺到位，卡路里悄悄蒸发中！' },
  { id: 'sleep', label: '🌙 早睡自律', defaultQuote: '吃好睡好喝足水，明天轻盈醒来。' },
] as const;

export interface CheckinPosterData {
  template: PosterTemplateId;
  date: string;
  streakDays: number;
  totals: NutrientSum;
  calorieGoal: number;
  burned: number;
  waterMl: number;
  waterGoalMl: number;
  weightKg?: number | null;
  hideWeight: boolean;
  cycleBadge?: string;
  hideCycle: boolean;
  moodLabel: string;
  quote: string;
  meals: readonly MealEntry[];
  mealPhotos: readonly { src: string; caption: string }[];
  companionName: string;
  companionLevel: number;
  companionArtSrc?: string;
}

interface Palette {
  bg: string;
  dotColor: string;
  cardBg: string;
  cardBorder: string;
  cardBorderWidth: number;
  shadowColor: string;
  ink: string;
  muted: string;
  primary: string;
  primarySoft: string;
  accent: string;
  accentSoft: string;
  tapeA: string;
  tapeB: string;
  macroP: string;
  macroC: string;
  macroF: string;
}

const PALETTES: Record<PosterTemplateId, Palette> = {
  sketch: {
    bg: '#FAF7FC',
    dotColor: 'rgba(124, 92, 191, 0.14)',
    cardBg: '#FFFFFF',
    cardBorder: '#493E5C',
    cardBorderWidth: 3.5,
    shadowColor: 'rgba(124, 92, 191, 0.16)',
    ink: '#2D2638',
    muted: '#786D8A',
    primary: '#7C5CBF',
    primarySoft: '#EDE5FA',
    accent: '#D47198',
    accentSoft: '#F9E8F1',
    tapeA: 'rgba(183, 156, 237, 0.55)',
    tapeB: 'rgba(244, 168, 199, 0.55)',
    macroP: '#7C5CBF',
    macroC: '#D98468',
    macroF: '#D47198',
  },
  cream: {
    bg: '#FAF5EB',
    dotColor: 'rgba(47, 133, 90, 0.10)',
    cardBg: '#FFFDF8',
    cardBorder: '#E5DCCB',
    cardBorderWidth: 2.5,
    shadowColor: 'rgba(120, 95, 60, 0.10)',
    ink: '#1E2722',
    muted: '#6D766F',
    primary: '#2F855A',
    primarySoft: '#E6F4EC',
    accent: '#E68A1E',
    accentSoft: '#FEF3C7',
    tapeA: 'rgba(245, 190, 95, 0.52)',
    tapeB: 'rgba(110, 200, 155, 0.45)',
    macroP: '#10B981',
    macroC: '#F59E0B',
    macroF: '#F43F5E',
  },
  minimal: {
    bg: '#F6F6F4',
    dotColor: 'rgba(24, 24, 27, 0.06)',
    cardBg: '#FFFFFF',
    cardBorder: '#18181B',
    cardBorderWidth: 2.5,
    shadowColor: 'rgba(0, 0, 0, 0.08)',
    ink: '#18181B',
    muted: '#6B7280',
    primary: '#18181B',
    primarySoft: '#F3F4F6',
    accent: '#D9468F',
    accentSoft: '#FCE7F3',
    tapeA: 'rgba(24, 24, 27, 0.10)',
    tapeB: 'rgba(217, 70, 143, 0.20)',
    macroP: '#059669',
    macroC: '#D97706',
    macroF: '#E11D48',
  },
};

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCard(
  ctx: CanvasRenderingContext2D,
  p: Palette,
  x: number,
  y: number,
  w: number,
  h: number,
  r = 34,
) {
  ctx.save();
  drawRoundedRect(ctx, x + 7, y + 9, w, h, r);
  ctx.fillStyle = p.shadowColor;
  ctx.fill();

  drawRoundedRect(ctx, x, y, w, h, r);
  ctx.fillStyle = p.cardBg;
  ctx.fill();
  ctx.lineWidth = p.cardBorderWidth;
  ctx.strokeStyle = p.cardBorder;
  ctx.stroke();
  ctx.restore();
}

function drawTape(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  angleRad: number,
  color: string,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angleRad);
  ctx.fillStyle = color;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.restore();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  r = 16,
) {
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, r);
  ctx.clip();
  const imgRatio = img.width / Math.max(1, img.height);
  const boxRatio = w / Math.max(1, h);
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;
  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / boxRatio;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  ctx.restore();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxW) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

/**
 * 纯前端离线渲染小红书标准 3:4 高清打卡海报（1080 × 1440）
 */
export async function renderCheckinPoster(
  canvas: HTMLCanvasElement,
  data: CheckinPosterData,
): Promise<void> {
  const W = 1080;
  const H = 1440;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const p = PALETTES[data.template];
  const fontSans =
    '"HarmonyOS Sans SC", "PingFang SC", "Microsoft YaHei", system-ui, -apple-system, sans-serif';
  const fontNum =
    '"DIN Alternate", "Bahnschrift", "SF Pro Rounded", system-ui, sans-serif';

  // 1. 背景纸张 + 手账细点阵
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = p.dotColor;
  for (let gx = 36; gx < W; gx += 36) {
    for (let gy = 36; gy < H; gy += 36) {
      ctx.beginPath();
      ctx.arc(gx, gy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 2. 顶部手账刊头
  const padX = 58;
  ctx.fillStyle = p.muted;
  ctx.font = `700 24px ${fontSans}`;
  ctx.fillText(
    data.template === 'minimal'
      ? `WAHAW DIARY · ${data.date}`
      : `WAHAW 轻盈食光手账 · ${data.date}`,
    padX,
    88,
  );

  ctx.fillStyle = p.ink;
  ctx.font = `900 54px ${fontSans}`;
  ctx.fillText(`${formatDateCN(data.date)}  星期${weekdayCN(data.date)}`, padX, 152);

  // 右上角坚持打卡徽章
  const badgeText = data.streakDays > 0 ? `坚持打卡第 ${data.streakDays} 天` : '轻盈打卡日记';
  ctx.font = `800 24px ${fontSans}`;
  const badgeW = Math.max(210, ctx.measureText(badgeText).width + 44);
  drawRoundedRect(ctx, W - padX - badgeW, 102, badgeW, 54, 27);
  ctx.fillStyle = p.accentSoft;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = p.accent;
  ctx.stroke();
  ctx.fillStyle = p.accent;
  ctx.textAlign = 'center';
  ctx.fillText(badgeText, W - padX - badgeW / 2, 138);
  ctx.textAlign = 'left';

  // 心情 + 可选周期贴纸条
  let pillX = padX;
  const pillY = 178;
  const drawPill = (label: string, bg: string, fg: string) => {
    ctx.font = `700 24px ${fontSans}`;
    const pw = ctx.measureText(label).width + 38;
    drawRoundedRect(ctx, pillX, pillY, pw, 44, 22);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.fillText(label, pillX + 19, pillY + 30);
    pillX += pw + 14;
  };

  drawPill(data.moodLabel, p.primarySoft, p.primary);
  if (!data.hideCycle && data.cycleBadge) {
    drawPill(`🌸 ${data.cycleBadge}`, '#FFE4EA', '#BE123C');
  }
  if (!data.hideWeight && typeof data.weightKg === 'number' && data.weightKg > 0) {
    drawPill(`⚖️ ${data.weightKg.toFixed(1)} kg`, p.accentSoft, p.accent);
  }

  // 3. 核心热量环 + 三大营养素 Bento 主卡片
  const mainY = 252;
  const mainH = 384;
  drawCard(ctx, p, padX, mainY, W - padX * 2, mainH, 40);
  if (data.template !== 'minimal') {
    drawTape(ctx, padX + 120, mainY - 4, 128, 30, -0.09, p.tapeA);
    drawTape(ctx, W - padX - 110, mainY + 2, 118, 28, 0.08, p.tapeB);
  }

  // 左侧热量进度环
  const cx = padX + 178;
  const cy = mainY + 194;
  const radius = 118;
  const ratio = Math.min(1.15, data.totals.kcal / Math.max(1, data.calorieGoal));
  const remaining = Math.round(data.calorieGoal - data.totals.kcal + data.burned);

  ctx.lineWidth = 24;
  ctx.lineCap = 'round';
  ctx.strokeStyle = p.primarySoft;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = remaining >= 0 ? p.primary : p.accent;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, -Math.PI / 2, -Math.PI / 2 + Math.min(1, ratio) * Math.PI * 2);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = p.muted;
  ctx.font = `700 22px ${fontSans}`;
  ctx.fillText('今日总摄入', cx, cy - 30);
  ctx.fillStyle = p.ink;
  ctx.font = `900 60px ${fontNum}`;
  ctx.fillText(String(Math.round(data.totals.kcal)), cx, cy + 28);
  ctx.fillStyle = p.muted;
  ctx.font = `700 22px ${fontSans}`;
  ctx.fillText(`目标 ${Math.round(data.calorieGoal)} kcal`, cx, cy + 64);
  ctx.textAlign = 'left';

  // 右侧数据与三大营养素条
  const rightX = padX + 344;
  const rightW = W - padX * 2 - 386;

  ctx.fillStyle = remaining >= 0 ? p.primary : p.accent;
  ctx.font = `800 30px ${fontSans}`;
  ctx.fillText(
    remaining >= 0 ? `今日稳稳结余 ${remaining} 大卡` : `今日略超 ${Math.abs(remaining)} 大卡`,
    rightX,
    mainY + 84,
  );

  ctx.fillStyle = p.muted;
  ctx.font = `600 23px ${fontSans}`;
  ctx.fillText(
    `饮水 ${data.waterMl}/${data.waterGoalMl} ml  ·  运动消耗 ${Math.round(data.burned)} 大卡`,
    rightX,
    mainY + 126,
  );

  const macroRows = [
    { label: '蛋白质', grams: data.totals.p, color: p.macroP, ref: Math.max(60, (data.calorieGoal * 0.25) / 4) },
    { label: '碳水', grams: data.totals.c, color: p.macroC, ref: Math.max(120, (data.calorieGoal * 0.5) / 4) },
    { label: '脂肪', grams: data.totals.f, color: p.macroF, ref: Math.max(40, (data.calorieGoal * 0.25) / 9) },
  ];

  macroRows.forEach((row, idx) => {
    const ry = mainY + 178 + idx * 62;
    ctx.fillStyle = p.ink;
    ctx.font = `700 23px ${fontSans}`;
    ctx.fillText(row.label, rightX, ry);

    ctx.textAlign = 'right';
    ctx.fillStyle = row.color;
    ctx.font = `800 24px ${fontNum}`;
    ctx.fillText(`${row.grams.toFixed(1)} g`, rightX + rightW, ry);
    ctx.textAlign = 'left';

    const barY = ry + 14;
    const barH = 16;
    drawRoundedRect(ctx, rightX, barY, rightW, barH, 8);
    ctx.fillStyle = p.primarySoft;
    ctx.fill();

    const pct = Math.max(0.06, Math.min(1, row.grams / row.ref));
    drawRoundedRect(ctx, rightX, barY, rightW * pct, barH, 8);
    ctx.fillStyle = row.color;
    ctx.fill();
  });

  // 4. 中部：今日三餐手账明细卡 + 伴侣或餐食拍立得照片
  const midY = 666;
  const midH = 512;
  drawCard(ctx, p, padX, midY, W - padX * 2, midH, 40);

  ctx.fillStyle = p.ink;
  ctx.font = `800 30px ${fontSans}`;
  ctx.fillText('今日食光记录', padX + 38, midY + 58);

  const loadedPhotos = (
    await Promise.all(
      data.mealPhotos.slice(0, 2).map(async (item) => ({
        img: await loadImage(item.src),
        caption: item.caption,
      })),
    )
  ).filter((x): x is { img: HTMLImageElement; caption: string } => Boolean(x.img));

  const companionImg = data.companionArtSrc ? await loadImage(data.companionArtSrc) : null;

  // 左侧餐次清单
  const mealListW = loadedPhotos.length > 0 || companionImg ? 520 : W - padX * 2 - 76;
  let lineY = midY + 114;

  for (const m of MEALS) {
    const entries = data.meals.filter((e) => e.meal === m.key);
    const mealKcal = Math.round(entries.reduce((s, it) => s + it.kcal, 0));
    const names = entries.map((e) => e.name).join('、') || '轻断食 / 未记录';

    drawRoundedRect(ctx, padX + 36, lineY - 30, 76, 38, 19);
    ctx.fillStyle = entries.length ? p.primarySoft : p.bg;
    ctx.fill();
    ctx.fillStyle = entries.length ? p.primary : p.muted;
    ctx.font = `800 22px ${fontSans}`;
    ctx.textAlign = 'center';
    ctx.fillText(m.name, padX + 74, lineY - 3);
    ctx.textAlign = 'left';

    ctx.fillStyle = entries.length ? p.ink : p.muted;
    ctx.font = `700 25px ${fontSans}`;
    ctx.fillText(fitText(ctx, names, mealListW - 185), padX + 126, lineY - 2);

    ctx.textAlign = 'right';
    ctx.fillStyle = entries.length ? p.ink : p.muted;
    ctx.font = `800 24px ${fontNum}`;
    ctx.fillText(entries.length ? `${mealKcal} kcal` : '—', padX + 36 + mealListW, lineY - 2);
    ctx.textAlign = 'left';

    // 细虚线分隔
    ctx.save();
    ctx.strokeStyle = p.dotColor;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(padX + 36, lineY + 24);
    ctx.lineTo(padX + 36 + mealListW, lineY + 24);
    ctx.stroke();
    ctx.restore();

    lineY += 96;
  }

  // 右侧拍立得照片墙（若有餐照则拼拍立得，否则展示元气伴侣成长卡片！）
  const rightAreaX = padX + 586;
  const rightAreaW = W - padX - rightAreaX - 30;
  if (loadedPhotos.length > 0) {
    loadedPhotos.slice(0, 2).forEach((ph, idx) => {
      const cardW = rightAreaW;
      const cardH = loadedPhotos.length === 1 ? 360 : 196;
      const cardY = loadedPhotos.length === 1 ? midY + 94 : midY + 80 + idx * 214;
      ctx.save();
      ctx.translate(rightAreaX + cardW / 2, cardY + cardH / 2);
      ctx.rotate(idx === 0 ? 0.025 : -0.028);
      drawRoundedRect(ctx, -cardW / 2, -cardH / 2, cardW, cardH, 22);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = p.cardBorder;
      ctx.stroke();
      drawCoverImage(ctx, ph.img, -cardW / 2 + 12, -cardH / 2 + 12, cardW - 24, cardH - 54, 14);
      ctx.fillStyle = p.muted;
      ctx.font = `700 20px ${fontSans}`;
      ctx.textAlign = 'center';
      ctx.fillText(fitText(ctx, ph.caption, cardW - 28), 0, cardH / 2 - 14);
      ctx.restore();
    });
  } else if (companionImg) {
    const boxY = midY + 86;
    const boxH = 382;
    drawRoundedRect(ctx, rightAreaX, boxY, rightAreaW, boxH, 30);
    ctx.fillStyle = p.primarySoft;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = p.cardBorder;
    ctx.stroke();

    const artSize = Math.min(rightAreaW - 36, 250);
    ctx.drawImage(
      companionImg,
      rightAreaX + (rightAreaW - artSize) / 2,
      boxY + 28,
      artSize,
      artSize,
    );
    ctx.textAlign = 'center';
    ctx.fillStyle = p.ink;
    ctx.font = `800 26px ${fontSans}`;
    ctx.fillText(
      `${data.companionName} · Lv.${data.companionLevel}`,
      rightAreaX + rightAreaW / 2,
      boxY + 318,
    );
    ctx.fillStyle = p.primary;
    ctx.font = `700 21px ${fontSans}`;
    ctx.fillText('陪你一起轻盈变美 ✨', rightAreaX + rightAreaW / 2, boxY + 354);
    ctx.textAlign = 'left';
  }

  // 5. 底部手账心情寄语条 + 品牌角标
  const footY = 1208;
  const footH = 128;
  drawCard(ctx, p, padX, footY, W - padX * 2, footH, 32);

  if (companionImg && loadedPhotos.length > 0) {
    ctx.drawImage(companionImg, padX + 22, footY + 18, 92, 92);
  }
  const quoteX = companionImg && loadedPhotos.length > 0 ? padX + 130 : padX + 38;
  ctx.fillStyle = p.muted;
  ctx.font = `700 22px ${fontSans}`;
  ctx.fillText('今日自律小记', quoteX, footY + 48);
  ctx.fillStyle = p.ink;
  ctx.font = `800 28px ${fontSans}`;
  ctx.fillText(
    fitText(ctx, `“${data.quote.trim() || '今天也在好好照顾自己～'}”`, W - padX * 2 - (quoteX - padX) - 34),
    quoteX,
    footY + 94,
  );

  // 底部极简水印
  ctx.fillStyle = p.muted;
  ctx.font = `700 22px ${fontSans}`;
  ctx.textAlign = 'center';
  ctx.fillText('wahaw 轻盈食光 · 免费本地隐私减脂手账', W / 2, 1396);
  ctx.textAlign = 'left';
}

export function canvasToPngBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          reject(new Error('海报图片生成失败'));
          return;
        }
        const buf = await blob.arrayBuffer();
        resolve(new Uint8Array(buf));
      },
      'image/png',
      1,
    );
  });
}
