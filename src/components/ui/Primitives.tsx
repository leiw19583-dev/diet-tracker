import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { pushBackHandler } from '../../platform/backStack';

export function cn(...inputs: Array<string | false | null | undefined>): string {
  return twMerge(clsx(inputs));
}

export function Card({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <section className={cn('soft-card rounded-3xl p-5', className)}>{children}</section>;
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'accent' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 cursor-pointer',
        variant === 'primary' &&
          'bg-avocado text-white shadow-sm hover:brightness-105 dark:text-[#0d1912]',
        variant === 'accent' &&
          'bg-egg-yolk text-white shadow-sm hover:brightness-105 dark:text-[#1b1404]',
        variant === 'secondary' &&
          'bg-surface-subtle text-ink hover:bg-border/70',
        variant === 'ghost' &&
          'border border-border bg-transparent text-ink hover:bg-surface-subtle',
        variant === 'danger' &&
          'bg-danger-soft text-danger hover:brightness-95',
        size === 'sm' && 'px-3.5 py-1.5 text-xs',
        size === 'md' && 'px-5 py-2.5 text-sm',
        size === 'lg' && 'w-full px-6 py-3.5 text-base',
        className,
      )}
      {...rest}
    />
  );
}

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: 'neutral' | 'avocado' | 'yolk' | 'danger' | 'blue';
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-tight',
        tone === 'neutral' && 'bg-surface-subtle text-muted',
        tone === 'avocado' && 'bg-avocado-soft text-avocado',
        tone === 'yolk' && 'bg-egg-yolk-soft text-amber-700 dark:text-amber-300',
        tone === 'danger' && 'bg-danger-soft text-danger',
        tone === 'blue' && 'bg-sky-500/12 text-sky-700 dark:text-sky-300',
        className,
      )}
    >
      {children}
    </span>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div
      role="group"
      className={cn(
        'grid rounded-2xl bg-surface-subtle p-1 gap-1',
        className,
      )}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              'rounded-xl py-2 px-2.5 text-xs sm:text-sm font-semibold whitespace-nowrap transition cursor-pointer',
              active
                ? 'bg-surface text-ink shadow-xs'
                : 'text-muted hover:text-ink',
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * 响应式抽屉弹窗：手机端底部平滑上滑抽屉，桌面端居中柔和圆角卡片
 */
export function ModalSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidthClass = 'md:max-w-xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  maxWidthClass?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const unregisterBack = pushBackHandler(onClose);
    return () => {
      unregisterBack();
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/45 backdrop-blur-[3px]"
          />
          <motion.div
            initial={{ y: 48, opacity: 0.92 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 48, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            className={cn(
              'relative z-10 flex max-h-[92%] w-full flex-col rounded-t-[28px] md:rounded-[28px] bg-surface border border-border shadow-2xl',
              maxWidthClass,
            )}
          >
            <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-border md:hidden" />
            <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3 border-b border-border/70">
              <div className="min-w-0">
                <h2 className="text-lg font-bold tracking-tight text-ink truncate">{title}</h2>
                {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="关闭"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-muted hover:text-ink transition cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 pt-4 pb-10">{children}</div>

            {footer && (
              <div className="border-t border-border/70 px-5 py-3.5 bg-surface/95 rounded-b-[28px]">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function PhotoLightbox({
  src,
  caption,
  onClose,
}: {
  src: string | null;
  caption?: string;
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {src && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭大图"
            className="absolute top-5 right-5 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          <motion.img
            initial={{ scale: 0.94 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0.94 }}
            src={src}
            alt={caption ?? '餐食照片'}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[82vh] max-w-full rounded-2xl object-contain shadow-2xl"
          />
          {caption && (
            <p className="mt-3 rounded-full bg-white/15 px-4 py-1.5 text-sm font-medium text-white">
              {caption}
            </p>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
