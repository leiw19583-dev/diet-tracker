import { useState } from 'react';
import type { EwmaWeightPoint } from '../../domain/science/tdee';
import { formatDateCN, formatShortDate } from '../../domain/nutrition/dateUtils';

interface WeightTrendChartProps {
  points: EwmaWeightPoint[];
  targetWeight: number;
}

/**
 * 可触控交互 SVG 体重趋势图：
 * 同时绘制「实测散点」与「EWMA 平滑趋势曲线」，过滤日常水分波动焦虑。
 */
export function WeightTrendChart({ points, targetWeight }: WeightTrendChartProps) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  if (points.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center rounded-2xl bg-surface-subtle/60 text-xs text-muted">
        暂无该时间段体重记录，点击下方按钮记下第一条吧
      </div>
    );
  }

  const width = 460;
  const height = 210;
  const pad = { top: 22, right: 18, bottom: 28, left: 42 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const allVals = points.flatMap((p) => [p.kg, p.trendKg]);
  if (targetWeight >= 30 && targetWeight <= 300) {
    const minData = Math.min(...allVals);
    const maxData = Math.max(...allVals);
    // 只有目标体重离当前区间不太远时拉进坐标系，避免压缩折线细节
    if (Math.abs(targetWeight - minData) <= 12 || Math.abs(targetWeight - maxData) <= 12) {
      allVals.push(targetWeight);
    }
  }
  const rawMin = Math.min(...allVals);
  const rawMax = Math.max(...allVals);
  const span = Math.max(1.2, rawMax - rawMin);
  const yMin = Math.floor((rawMin - span * 0.18) * 10) / 10;
  const yMax = Math.ceil((rawMax + span * 0.18) * 10) / 10;

  const xOf = (idx: number) =>
    points.length === 1 ? pad.left + plotW / 2 : pad.left + (idx / (points.length - 1)) * plotW;
  const yOf = (val: number) => pad.top + ((yMax - val) / Math.max(0.1, yMax - yMin)) * plotH;

  const trendPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yOf(p.trendKg).toFixed(1)}`)
    .join(' ');

  const areaPath =
    points.length > 1
      ? `${trendPath} L ${xOf(points.length - 1).toFixed(1)} ${(pad.top + plotH).toFixed(1)} L ${xOf(0).toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z`
      : '';

  const showTargetLine = targetWeight >= yMin && targetWeight <= yMax;
  const targetY = yOf(targetWeight);
  const focusIndex = activeIdx !== null && activeIdx < points.length ? activeIdx : points.length - 1;
  const focused = points[focusIndex];

  const handlePointer = (clientX: number, rect: DOMRect) => {
    const relX = ((clientX - rect.left) / rect.width) * width;
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < points.length; i++) {
      const dist = Math.abs(xOf(i) - relX);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    }
    setActiveIdx(best);
  };

  return (
    <div className="space-y-2">
      {/* 顶部实时联动指标条 */}
      <div className="flex items-center justify-between rounded-2xl bg-surface-subtle/75 px-3.5 py-2 text-xs">
        <div className="font-semibold text-muted">{formatDateCN(focused.date)}</div>
        <div className="flex items-center gap-3.5">
          <span>
            实测{' '}
            <b className="num-display text-sm font-extrabold text-ink">{focused.kg.toFixed(1)}</b>{' '}
            kg
          </span>
          <span className="text-avocado">
            EWMA 趋势{' '}
            <b className="num-display text-sm font-extrabold">{focused.trendKg.toFixed(2)}</b> kg
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto select-none touch-none"
        onPointerMove={(e) => handlePointer(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerDown={(e) => handlePointer(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerLeave={() => setActiveIdx(null)}
      >
        <defs>
          <linearGradient id="ewmaArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--brand-avocado)" stopOpacity="0.24" />
            <stop offset="100%" stopColor="var(--brand-avocado)" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* 水平参考网格 */}
        {[0, 0.5, 1].map((t) => {
          const val = yMax - (yMax - yMin) * t;
          const y = pad.top + plotH * t;
          return (
            <g key={t}>
              <line
                x1={pad.left}
                y1={y}
                x2={pad.left + plotW}
                y2={y}
                stroke="var(--border-line)"
                strokeWidth="1"
              />
              <text
                x={pad.left - 8}
                y={y + 3.5}
                textAnchor="end"
                fill="var(--text-muted)"
                fontSize="10"
                className="num-display"
              >
                {val.toFixed(1)}
              </text>
            </g>
          );
        })}

        {/* 目标体重虚线 */}
        {showTargetLine && (
          <g>
            <line
              x1={pad.left}
              y1={targetY}
              x2={pad.left + plotW}
              y2={targetY}
              stroke="var(--brand-yolk)"
              strokeWidth="1.4"
              strokeDasharray="4 4"
            />
            <text
              x={pad.left + plotW}
              y={targetY - 5}
              textAnchor="end"
              fill="var(--brand-yolk)"
              fontSize="10"
              fontWeight="700"
            >
              目标 {targetWeight.toFixed(1)} kg
            </text>
          </g>
        )}

        {/* 趋势面积与平滑主线 */}
        {areaPath && <path d={areaPath} fill="url(#ewmaArea)" />}
        {points.length > 1 && (
          <path
            d={trendPath}
            fill="none"
            stroke="var(--brand-avocado)"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* 实测每日散点 */}
        {points.map((p, i) => (
          <circle
            key={p.date}
            cx={xOf(i)}
            cy={yOf(p.kg)}
            r={i === focusIndex ? 4.5 : 3}
            fill={i === focusIndex ? 'var(--brand-yolk)' : 'var(--bg-surface)'}
            stroke={i === focusIndex ? 'var(--bg-surface)' : 'var(--text-muted)'}
            strokeWidth={i === focusIndex ? 2 : 1.4}
            opacity={i === focusIndex ? 1 : 0.72}
          />
        ))}

        {/* 当前焦点准星 */}
        <line
          x1={xOf(focusIndex)}
          y1={pad.top}
          x2={xOf(focusIndex)}
          y2={pad.top + plotH}
          stroke="var(--brand-avocado)"
          strokeWidth="1"
          strokeDasharray="3 3"
          opacity="0.55"
        />
        <circle
          cx={xOf(focusIndex)}
          cy={yOf(focused.trendKg)}
          r="5"
          fill="var(--brand-avocado)"
          stroke="var(--bg-surface)"
          strokeWidth="2"
        />

        {/* 首尾日期刻度 */}
        <text
          x={pad.left}
          y={height - 6}
          textAnchor="start"
          fill="var(--text-muted)"
          fontSize="10"
          className="num-display"
        >
          {formatShortDate(points[0].date)}
        </text>
        {points.length > 1 && (
          <text
            x={pad.left + plotW}
            y={height - 6}
            textAnchor="end"
            fill="var(--text-muted)"
            fontSize="10"
            className="num-display"
          >
            {formatShortDate(points[points.length - 1].date)}
          </text>
        )}
      </svg>

      <div className="flex items-center justify-center gap-4 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-4 rounded-full bg-avocado" />
          EWMA 平滑趋势线
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full border-2 border-muted bg-surface" />
          每日实测散点
        </span>
      </div>
    </div>
  );
}
