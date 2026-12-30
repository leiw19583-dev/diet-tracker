import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { Barcode, Camera, Loader2, Search, StopCircle } from 'lucide-react';
import type { FoodItem } from '../../domain/types';
import { lookupBarcodeOpenFoodFacts } from '../../domain/lookup/barcodeAndOff';
import { scaleNutrients, safeNum, sanitizeNumericDraft } from '../../domain/nutrition/calculator';
import { Badge, Button } from '../../components/ui/Primitives';

export function BarcodeScannerPanel({
  onSelectFood,
}: {
  onSelectFood: (food: FoodItem, grams: number) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controlsRef = useRef<{ stop: () => void } | null>(null);

  const [scanning, setScanning] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [found, setFound] = useState<FoodItem | null>(null);
  const [grams, setGrams] = useState('100');

  const stopCamera = () => {
    controlsRef.current?.stop();
    controlsRef.current = null;
    setScanning(false);
  };

  useEffect(() => {
    return () => {
      controlsRef.current?.stop();
    };
  }, []);

  const queryCode = async (rawCode: string) => {
    const clean = rawCode.replace(/[^0-9]/g, '');
    if (!clean) return;
    setCodeInput(clean);
    setError('');
    setFound(null);
    setLoading(true);
    try {
      const res = await lookupBarcodeOpenFoodFacts(clean);
      if (res.ok) {
        setFound(res.food);
        setGrams(String(res.food.unit.grams || 100));
      } else {
        setError(res.error);
      }
    } finally {
      setLoading(false);
    }
  };

  const startCamera = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('当前环境不支持实时调用摄像头，可以直接输入包装上的数字条码查询。');
      return;
    }
    setScanning(true);
    try {
      const reader = new BrowserMultiFormatReader();
      await new Promise((r) => setTimeout(r, 80));
      if (!videoRef.current) return;
      const controls = await reader.decodeFromVideoDevice(undefined, videoRef.current, (result) => {
        if (result) {
          const text = result.getText();
          stopCamera();
          void queryCode(text);
        }
      });
      controlsRef.current = controls;
    } catch {
      setScanning(false);
      setError('无法打开摄像头（可能未授权或设备无相机），请在下方手动输入条形码数字。');
    }
  };

  const preview = found ? scaleNutrients(found, safeNum(grams, 100)) : null;

  return (
    <div className="space-y-4">
      {/* 实时摄像头扫码区 */}
      <div className="overflow-hidden rounded-3xl border border-border bg-surface-subtle/80">
        {scanning ? (
          <div className="relative aspect-[4/3] w-full bg-black">
            <video ref={videoRef} className="h-full w-full object-cover" muted playsInline />
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="h-36 w-64 rounded-2xl border-2 border-egg-yolk shadow-[0_0_0_999px_rgba(0,0,0,0.45)]" />
            </div>
            <button
              type="button"
              onClick={stopCamera}
              className="absolute bottom-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-4 py-2 text-xs font-bold text-white cursor-pointer"
            >
              <StopCircle className="h-4 w-4 text-rose-400" />
              停止扫码
            </button>
          </div>
        ) : (
          <div className="p-5 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500/12 text-sky-600 dark:text-sky-300">
              <Barcode className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-ink">扫描包装食品条形码</h3>
              <p className="mt-1 text-xs text-muted">
                对准牛奶、酸奶、零食、饮料包装上的 EAN-13 条码，直查 Open Food Facts 官方营养成分表。
              </p>
            </div>
            <Button variant="primary" size="md" onClick={startCamera}>
              <Camera className="h-4 w-4" />
              开启摄像头扫条码
            </Button>
          </div>
        )}
      </div>

      {/* 手动条码输入 */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void queryCode(codeInput);
        }}
        className="flex items-center gap-2"
      >
        <div className="flex flex-1 items-center gap-2 rounded-2xl bg-surface-subtle px-3.5 py-2.5 border border-border">
          <Search className="h-4 w-4 text-muted shrink-0" />
          <input
            type="text"
            inputMode="numeric"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            placeholder="或直接输入 8–14 位条码，如 6901285991219"
            className="num-display flex-1 bg-transparent text-sm font-semibold text-ink outline-none"
          />
        </div>
        <Button type="submit" variant="secondary" disabled={loading || codeInput.trim().length < 8}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : '查询'}
        </Button>
      </form>

      {error && (
        <div className="rounded-2xl bg-danger-soft/75 px-3.5 py-2.5 text-xs font-medium text-danger">
          {error}
        </div>
      )}

      {found && preview && (
        <div className="rounded-3xl border border-avocado/35 bg-surface p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-base font-extrabold text-ink">{found.name}</span>
                <Badge tone="blue">条码命中</Badge>
              </div>
              <p className="mt-0.5 text-xs text-muted">
                每 100 克 {found.kcal} 大卡 · 蛋{found.p}g 碳{found.c}g 脂{found.f}g
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <label className="flex flex-1 items-center justify-between rounded-2xl bg-surface-subtle px-3.5 py-2.5 border border-transparent focus-within:border-avocado transition">
              <span className="text-xs font-semibold text-muted">食用克数</span>
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={grams}
                onChange={(e) => setGrams(sanitizeNumericDraft(e.target.value, true))}
                className="num-display w-24 bg-transparent text-right text-lg font-bold text-ink outline-none"
              />
            </label>
            <div className="text-right">
              <div className="num-display text-2xl font-extrabold text-avocado">
                {Math.round(preview.kcal)}
              </div>
              <div className="text-[10px] text-muted">大卡</div>
            </div>
          </div>

          <Button size="lg" onClick={() => onSelectFood(found, safeNum(grams, 100))}>
            加入当前餐次
          </Button>
        </div>
      )}
    </div>
  );
}
