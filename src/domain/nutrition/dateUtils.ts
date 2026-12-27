const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'] as const;

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function formatDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function parseDate(s: string): Date | null {
  if (typeof s !== 'string' || !DATE_RE.test(s)) return null;
  const [ys, ms, ds] = s.split('-');
  const y = Number(ys);
  const m = Number(ms);
  const d = Number(ds);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return dt;
}

export function isValidDate(s: string): boolean {
  return parseDate(s) !== null;
}

export function todayStr(): string {
  return formatDate(new Date());
}

export function addDays(dateStr: string, offset: number): string {
  const d = parseDate(dateStr);
  if (!d) return dateStr;
  return formatDate(new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset));
}

export function formatDateCN(dateStr: string): string {
  const d = parseDate(dateStr);
  if (!d) return dateStr;
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

export function formatShortDate(dateStr: string): string {
  const d = parseDate(dateStr);
  if (!d) return dateStr;
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export function weekdayCN(dateStr: string): string {
  const d = parseDate(dateStr);
  if (!d) return '';
  return WEEKDAYS[d.getDay()];
}

export function weekOf(dateStr: string): string[] {
  const d = parseDate(dateStr);
  if (!d) return [];
  const start = addDays(dateStr, -d.getDay());
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function daysBetween(startDate: string, endDate: string): number {
  const a = parseDate(startDate);
  const b = parseDate(endDate);
  if (!a || !b) return 0;
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}
