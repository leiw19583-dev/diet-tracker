import type { BodyMeasurementLog, Sex } from '../types';
import { round1 } from '../nutrition/calculator';

export type MeasurementMetricKey = 'waistCm' | 'hipCm' | 'thighCm' | 'armCm';

export interface MeasurementMetricMeta {
  key: MeasurementMetricKey;
  label: string;
  shortLabel: string;
  hint: string;
  min: number;
  max: number;
  placeholder: string;
}

export const MEASUREMENT_METRICS: readonly MeasurementMetricMeta[] = [
  {
    key: 'waistCm',
    label: '腰围',
    shortLabel: '腰围',
    hint: '肚脐上方约 2cm 处自然呼气测量',
    min: 45,
    max: 160,
    placeholder: '68.5',
  },
  {
    key: 'hipCm',
    label: '臀围',
    shortLabel: '臀围',
    hint: '双脚并拢，臀部最丰满处水平环绕',
    min: 60,
    max: 170,
    placeholder: '92.0',
  },
  {
    key: 'thighCm',
    label: '大腿围',
    shortLabel: '大腿',
    hint: '大腿根部最粗处自然站立测量',
    min: 30,
    max: 100,
    placeholder: '52.0',
  },
  {
    key: 'armCm',
    label: '手臂围',
    shortLabel: '手臂',
    hint: '上臂自然下垂最丰满处水平测量',
    min: 16,
    max: 60,
    placeholder: '26.0',
  },
] as const;

export interface MetricSummary {
  key: MeasurementMetricKey;
  label: string;
  latest: number | null;
  first: number | null;
  delta: number | null;
  latestDate: string | null;
  points: Array<{ date: string; value: number }>;
}

export interface MeasurementsSummary {
  totalLogs: number;
  metrics: Record<MeasurementMetricKey, MetricSummary>;
  whr: {
    ratio: number;
    label: string;
    tone: 'avocado' | 'yolk' | 'neutral';
  } | null;
  totalDeltaCm: number | null;
}

export function summarizeMeasurements(
  logs: readonly BodyMeasurementLog[],
  sex: Sex = 'female',
): MeasurementsSummary {
  const sorted = [...logs].sort((a, b) => a.date.localeCompare(b.date));

  const build = (meta: MeasurementMetricMeta): MetricSummary => {
    const pts: Array<{ date: string; value: number }> = [];
    for (const row of sorted) {
      const v = row[meta.key];
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        pts.push({ date: row.date, value: round1(v) });
      }
    }
    const first = pts.length ? pts[0].value : null;
    const latest = pts.length ? pts[pts.length - 1].value : null;
    const latestDate = pts.length ? pts[pts.length - 1].date : null;
    const delta =
      pts.length >= 2 && first !== null && latest !== null ? round1(latest - first) : null;
    return {
      key: meta.key,
      label: meta.label,
      latest,
      first,
      delta,
      latestDate,
      points: pts,
    };
  };

  const metrics: Record<MeasurementMetricKey, MetricSummary> = {
    waistCm: build(MEASUREMENT_METRICS[0]),
    hipCm: build(MEASUREMENT_METRICS[1]),
    thighCm: build(MEASUREMENT_METRICS[2]),
    armCm: build(MEASUREMENT_METRICS[3]),
  };

  let whr: MeasurementsSummary['whr'] = null;
  if (metrics.waistCm.latest && metrics.hipCm.latest && metrics.hipCm.latest > 0) {
    const ratio = Math.round((metrics.waistCm.latest / metrics.hipCm.latest) * 100) / 100;
    const idealMax = sex === 'female' ? 0.8 : 0.9;
    const midMax = sex === 'female' ? 0.85 : 0.95;
    whr =
      ratio <= idealMax
        ? { ratio, label: '理想轻盈曲线', tone: 'avocado' }
        : ratio <= midMax
          ? { ratio, label: '健康均衡比例', tone: 'neutral' }
          : { ratio, label: '建议强化核心减脂', tone: 'yolk' };
  }

  const deltas = Object.values(metrics)
    .map((m) => m.delta)
    .filter((d): d is number => d !== null);
  const totalDeltaCm = deltas.length ? round1(deltas.reduce((a, b) => a + b, 0)) : null;

  return {
    totalLogs: sorted.length,
    metrics,
    whr,
    totalDeltaCm,
  };
}
