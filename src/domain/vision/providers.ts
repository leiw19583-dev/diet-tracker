import type { AiProviderConfig, AiProviderPreset } from '../types';
import { VisionAnalysisSchema, type VisionAnalysisRaw } from '../schemas';
import { extractApiErrorMessage, platformHttpJson } from '../../platform/http';

/**
 * 精选国内直连免费视觉模型供应商（零门槛、零中转服务器）
 */
export const AI_PROVIDER_PRESETS: readonly AiProviderPreset[] = [
  {
    id: 'zhipu',
    name: '智谱开放平台',
    badge: '国内直连 · 免费推荐',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    defaultModel: 'glm-4.6v-flash',
    recommendedModels: [
      { id: 'glm-4.6v-flash', label: 'GLM-4.6V-Flash（免费推荐）', free: true },
      { id: 'glm-4.1v-thinking-flash', label: 'GLM-4.1V-Thinking-Flash（免费推理）', free: true },
      { id: 'glm-4v-plus', label: 'GLM-4V-Plus（高精度不排队）', free: false },
      { id: 'glm-4.5v', label: 'GLM-4.5V（新一代高精度）', free: false },
    ],
    requiresKey: true,
    freeTierNote:
      '无需在官网找模型或单独开通！智谱所有模型共用同一把 API Key，下方免费视觉模型与减脂餐 GLM-4-Flash 均 0 元不扣费。',
    keyGuideUrl: 'https://bigmodel.cn/usercenter/proj-mgmt/apikeys',
    financeOverviewUrl: 'https://bigmodel.cn/finance-center/finance/overview',
    keyGuideSteps: [
      '登录智谱官网 → 点右上角「≡」菜单往下滑 →「个人中心 → 实名认证」（0 元免费、无需充值）',
      '点「直达 API 密钥页」→ 点击右上角蓝色「+ 新建API Key」→ 名称填 wahaw 确认创建',
      '【避坑】手机端把列表向左滑，点右侧「复制」获取带小数点「.」的完整 API Key（别复制成 API Key ID）',
      '粘贴回下方输入框 → 点「一键自动探测免费模型」通过即可同时开启拍照识热量 + 免费 AI 厨神！',
    ],
  },
  {
    id: 'siliconflow',
    name: '硅基流动 SiliconFlow',
    badge: '开源 Qwen-VL',
    baseUrl: 'https://api.siliconflow.cn/v1',
    defaultModel: 'Qwen/Qwen2.5-VL-7B-Instruct',
    recommendedModels: [
      { id: 'Qwen/Qwen2.5-VL-7B-Instruct', label: 'Qwen2.5-VL-7B（轻量视觉）', free: true },
      { id: 'THUDM/GLM-4.1V-9B-Thinking', label: 'GLM-4.1V-9B（视觉推理）', free: true },
      { id: 'Qwen/Qwen2.5-VL-72B-Instruct', label: 'Qwen2.5-VL-72B（高精度）', free: false },
    ],
    requiresKey: true,
    freeTierNote:
      '所有模型同样共用一把 API 密钥（AK），注册即送额度，托管阿里通义 Qwen2.5-VL 与 GLM 视觉模型。',
    keyGuideUrl: 'https://cloud.siliconflow.cn/account/ak',
    keyGuideSteps: [
      '登录硅基流动官网，按提示完成免费个人实名认证',
      '点下方直达链接进入「API 密钥」页 → 点击「新建 API 密钥」并复制 sk- 开头的完整密钥',
      '粘贴回下方输入框 → 点「一键自动探测免费模型」看到绿色成功提示即可使用',
    ],
  },
] as const;

/**
 * 兼容旧版本已保存的其他供应商配置：自动平滑回退到智谱开放平台，避免老用户升级报错
 */
export function normalizeAiProviderConfig(
  raw?: Partial<AiProviderConfig> | null,
): AiProviderConfig {
  const defaultPreset = AI_PROVIDER_PRESETS[0];
  const matched = AI_PROVIDER_PRESETS.find((p) => p.id === raw?.provider);
  if (!matched) {
    return {
      provider: defaultPreset.id,
      apiKey: '',
      baseUrl: defaultPreset.baseUrl,
      model: defaultPreset.defaultModel,
      thinkingMode: raw?.thinkingMode === 'fast' ? 'fast' : 'deep',
    };
  }
  return {
    provider: matched.id,
    apiKey: typeof raw?.apiKey === 'string' ? raw.apiKey : '',
    baseUrl:
      typeof raw?.baseUrl === 'string' && raw.baseUrl.trim() ? raw.baseUrl : matched.baseUrl,
    model:
      typeof raw?.model === 'string' && raw.model.trim() ? raw.model : matched.defaultModel,
    thinkingMode: raw?.thinkingMode === 'fast' ? 'fast' : 'deep',
  };
}

export const FOOD_VISION_SYSTEM_PROMPT = `你是一位严谨的中国注册营养师兼视觉估重专家。
任务：仔细观察用户拍摄的餐食照片，识别菜品、烹饪方式与隐藏用油等级，并将食物拆解为「标准中文基础食材 + 估算克数 + 置信区间」。

核心防幻觉原则：
1. 不要凭空编造离谱总热量，重点把「食材名称」和「可食部克数」拆准确，最终热量将由本地营养库精确核验。
2. 优先使用常见基础食材标准名（如：米饭、鸡腿肉、鸡胸肉、猪瘦肉、猪五花、牛肉、鸡蛋、嫩豆腐、西兰花、土豆、番茄、青菜、食用油），避免生僻词。
3. 观察餐碗、餐盘、筷子、勺子、外卖盒或手部等参照物来估计克数（例如常见外卖米饭约 200-250g，一掌心去骨肉约 100-120g）。
4. 若为中式炒菜/红烧/干锅/油炸/外卖盖饭，务必评估烹饪油量 oilLevel（low / medium / high）。
5. 必须且只能输出合法的纯 JSON 对象，不要包含任何多余解释文字。

严格按照如下 JSON 结构返回：
{
  "dishName": "菜品总称（中文，<=20字）",
  "alternativeNames": ["可能的相近菜品名1"],
  "cookingMethod": "蒸/煮/炒/红烧/煎/炸/烤/凉拌/焖炖之一",
  "oilLevel": "low | medium | high",
  "referenceDetected": "识别到的餐具或尺寸参照物，无则填无明显参照",
  "ingredients": [
    {
      "name": "基础食材中文名",
      "estimatedGrams": 150,
      "minGrams": 120,
      "maxGrams": 180,
      "portionHint": "简短视觉估重依据，如占餐盒约1/2",
      "fallbackKcalPer100g": 116,
      "fallbackPPer100g": 2.6,
      "fallbackCPer100g": 25.9,
      "fallbackFPer100g": 0.3,
      "confidence": 0.85
    }
  ],
  "advice": "一句温和实用的营养小建议（<=50字）"
}`;

export function extractJsonObject(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('模型返回内容中未包含有效的 JSON 数据');
  }
  return JSON.parse(candidate.slice(start, end + 1));
}

export function parseVisionJson(rawText: string): VisionAnalysisRaw {
  const obj = extractJsonObject(rawText);
  const res = VisionAnalysisSchema.safeParse(obj);
  if (!res.success) {
    const first = res.error.issues[0];
    throw new Error(`视觉结果结构校验失败：${first?.path.join('.') || ''} ${first?.message || ''}`.trim());
  }
  return res.data;
}

export function detectKeyProviderMismatch(provider: AiProviderConfig['provider'], apiKey: string): string | null {
  const k = apiKey.replace(/\s+/g, '');
  if (!k) return null;
  if (provider === 'siliconflow' && !k.startsWith('sk-')) {
    return '硅基流动的密钥通常以 sk- 开头；你当前填的像是智谱密钥（含小数点），请切回「智谱开放平台」或更换硅基流动密钥。';
  }
  if (provider === 'zhipu' && k.startsWith('sk-')) {
    return '智谱密钥通常是「一串字母数字.密钥」格式，不以 sk- 开头；如果你填的是硅基流动/OpenRouter 密钥，请先切换上方对应平台。';
  }
  if (provider === 'zhipu' && k.length >= 12 && !k.includes('.')) {
    return '你复制的像是「API Key ID」（缺少中间的英文小数点 .）！请回到智谱密钥页把表格向左滑，复制右侧带小数点「.」的完整 API Key。';
  }
  return null;
}

export interface AnalyzePhotoOptions {
  config: AiProviderConfig;
  imageDataUrl: string;
  userHint?: string;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
  onStatus?: (message: string) => void;
  /** 禁用容灾切换（例如用户显式指定某个单模型直调时） */
  disableFallback?: boolean;
}

class RetryableRateLimitError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function requestSingleVisionModel(
  opts: AnalyzePhotoOptions,
  model: string,
): Promise<{ raw: VisionAnalysisRaw; rawText: string; reasoningText?: string }> {
  const { config, imageDataUrl, userHint, signal, fetchImpl } = opts;
  const preset = AI_PROVIDER_PRESETS.find((p) => p.id === config.provider);
  const baseUrl = (config.baseUrl || preset?.baseUrl || '').trim().replace(/\/+$/, '');
  const cleanKey = config.apiKey.replace(/\s+/g, '');
  const thinkingMode = config.thinkingMode ?? 'deep';
  const isDeepMode = thinkingMode === 'deep';
  const isForcedThinkingModel = /thinking/i.test(model);
  const supportsThinkingToggle =
    config.provider === 'zhipu' && !isForcedThinkingModel && /(4\.5|4\.6|5\.)/i.test(model);
  const willThink = isForcedThinkingModel || (supportsThinkingToggle && isDeepMode);
  const timeoutMs = willThink || isDeepMode ? 120_000 : 45_000;

  const userPrompt = userHint?.trim()
    ? `请识别这张食物照片并拆解食材与克数。用户补充提示：「${userHint.trim()}」。请仅返回 JSON。`
    : '请识别这张食物照片中的菜品、烹饪油量等级，并拆解各主要食材的估算克数。请仅返回 JSON。';

  let rawText = '';
  let reasoningText: string | undefined;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (cleanKey) {
    headers.Authorization = `Bearer ${cleanKey}`;
  }

  const reqBody: Record<string, unknown> = {
    model,
    temperature: 0.2,
    // 开启深度思考时必须给足 token，避免思考过程耗尽额度导致 JSON 截断
    max_tokens: willThink ? 4096 : 1200,
    messages: [
      { role: 'system', content: FOOD_VISION_SYSTEM_PROMPT },
      {
        role: 'user',
        content: [
          { type: 'text', text: userPrompt },
          { type: 'image_url', image_url: { url: imageDataUrl } },
        ],
      },
    ],
  };
  if (supportsThinkingToggle) {
    reqBody.thinking = { type: isDeepMode ? 'enabled' : 'disabled' };
  }

  const res = await platformHttpJson({
    url: `${baseUrl}/chat/completions`,
    method: 'POST',
    headers,
    timeoutMs,
    signal,
    fetchImpl,
    body: reqBody,
  });

  if (!res.ok) {
    const msg = `视觉接口返回错误（${extractApiErrorMessage(res)}）`;
    if (
      res.status === 429 ||
      res.status === 502 ||
      res.status === 503 ||
      res.status === 504 ||
      /1305|1302|访问量过大|并发/.test(res.rawText)
    ) {
      throw new RetryableRateLimitError(msg, res.status);
    }
    throw new Error(msg);
  }
  const data = res.data as {
    choices?: Array<{
      message?: {
        content?: string | Array<{ text?: string }>;
        reasoning_content?: string;
      };
    }>;
  };
  const msgObj = data?.choices?.[0]?.message;
  const content = msgObj?.content;
  rawText = Array.isArray(content)
    ? content.map((c) => c.text ?? '').join('')
    : (content ?? '');
  if (typeof msgObj?.reasoning_content === 'string' && msgObj.reasoning_content.trim()) {
    reasoningText = msgObj.reasoning_content.trim();
  }

  if (!rawText.trim()) {
    if (reasoningText) {
      try {
        const rawFromReasoning = parseVisionJson(reasoningText);
        return { raw: rawFromReasoning, rawText: reasoningText, reasoningText };
      } catch {
        throw new Error('模型深度思考耗时较长未输出最终结构化结果，请重试或切换极速模式。');
      }
    }
    throw new Error('模型返回内容为空，请重试或更换更清晰的照片。');
  }
  const raw = parseVisionJson(rawText);
  return { raw, rawText, reasoningText };
}

/**
 * 拍照识图多模型容灾路由（Automatic Failover）：
 * 主模型遇到 429/503 限流拥挤时，自动切到同平台的其他免费视觉模型重试（绝不偷偷切付费模型）
 */
export async function analyzeFoodPhotoWithVlm(
  opts: AnalyzePhotoOptions,
): Promise<{ raw: VisionAnalysisRaw; rawText: string; usedModel: string; reasoningText?: string }> {
  const { config, onStatus, disableFallback } = opts;
  const preset = AI_PROVIDER_PRESETS.find((p) => p.id === config.provider);
  const baseUrl = (config.baseUrl || preset?.baseUrl || '').trim().replace(/\/+$/, '');
  const primaryModel = (config.model || preset?.defaultModel || '').trim();
  const cleanKey = config.apiKey.replace(/\s+/g, '');

  if (!baseUrl || !primaryModel) {
    throw new Error('请先在设置页填写完整的接口地址与模型名称。');
  }
  if (preset?.requiresKey !== false && !cleanKey) {
    throw new Error('尚未配置 API Key，请前往「设置 → AI 拍照识图」填写免费 Key。');
  }
  const mismatch = detectKeyProviderMismatch(config.provider, cleanKey);
  if (mismatch) {
    throw new Error(mismatch);
  }

  // 构建同平台免费容灾队列：主模型排首位，后跟同平台其余标记为 free 的视觉模型
  const chain: string[] = [primaryModel];
  if (!disableFallback && preset) {
    for (const m of preset.recommendedModels) {
      if (m.free && !chain.includes(m.id)) {
        chain.push(m.id);
      }
    }
  }

  const isDeepMode = (config.thinkingMode ?? 'deep') === 'deep';
  let lastErr: unknown = null;
  for (let i = 0; i < chain.length; i++) {
    const modelId = chain[i];
    if (i > 0) {
      onStatus?.(`${chain[i - 1]} 当前限流拥挤，自动切换备用免费模型 ${modelId}…`);
    } else {
      onStatus?.(
        isDeepMode
          ? `正在由 ${modelId} 深度推理餐盘比例与烹调油（约 10–30 秒）…`
          : `正在调用 ${modelId} 极速拆解食材与估算克数…`,
      );
    }

    try {
      const res = await requestSingleVisionModel(opts, modelId);
      return { ...res, usedModel: modelId };
    } catch (err) {
      lastErr = err;
      const isTimeout =
        (err instanceof DOMException && err.name === 'AbortError') ||
        (err instanceof Error && /timeout|timed out/i.test(err.message));
      const canFallback = (err instanceof RetryableRateLimitError || isTimeout) && i + 1 < chain.length;
      if (canFallback) {
        continue;
      }
      if (isTimeout) {
        throw new Error(
          isDeepMode
            ? '深度思考超过 120 秒未返回，请点「重试识别」或切到极速模式再试。'
            : '极速识别超过 45 秒未返回，请点「重试识别」或切换模型再试。',
        );
      }
      throw err;
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error('识别失败，请稍后重试');
}

/**
 * 在设置页验证 API Key 与模型连通性（极小文本探针，几乎不消耗额度）
 */
export async function testAiProviderConnection(
  config: AiProviderConfig,
  fetchImpl?: typeof fetch,
): Promise<{ ok: boolean; latencyMs: number; message: string }> {
  const preset = AI_PROVIDER_PRESETS.find((p) => p.id === config.provider);
  const baseUrl = (config.baseUrl || preset?.baseUrl || '').trim().replace(/\/+$/, '');
  const model = (config.model || preset?.defaultModel || '').trim();
  const cleanKey = config.apiKey.replace(/\s+/g, '');

  if (!baseUrl || !model) return { ok: false, latencyMs: 0, message: '接口地址或模型名不能为空' };
  if (preset?.requiresKey !== false && !cleanKey) {
    return { ok: false, latencyMs: 0, message: '请先填写 API Key' };
  }

  const started = performance.now();
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (cleanKey) headers.Authorization = `Bearer ${cleanKey}`;
    const probeBody: Record<string, unknown> = {
      model,
      max_tokens: 16,
      messages: [{ role: 'user', content: '回复 ok' }],
    };
    if (config.provider === 'zhipu' && /(4\.5|4\.6|5\.)/i.test(model)) {
      probeBody.thinking = { type: 'disabled' };
    }
    const res = await platformHttpJson({
      url: `${baseUrl}/chat/completions`,
      method: 'POST',
      headers,
      timeoutMs: 20_000,
      fetchImpl,
      body: probeBody,
    });
    const latencyMs = Math.round(performance.now() - started);
    if (!res.ok) return { ok: false, latencyMs, message: `连接失败（${extractApiErrorMessage(res)}）` };
    return { ok: true, latencyMs, message: `连接成功，延迟 ${latencyMs}ms` };
  } catch (e) {
    return {
      ok: false,
      latencyMs: Math.round(performance.now() - started),
      message: e instanceof Error ? e.message : '网络请求失败',
    };
  }
}

/**
 * 一键自动探测可用免费视觉模型：
 * 依次尝试当前模型与该平台预设的免费视觉模型清单，命中第一个可用模型并自动回填。
 */
export async function autoDetectFreeVisionModel(
  config: AiProviderConfig,
  fetchImpl?: typeof fetch,
): Promise<{
  ok: boolean;
  matchedModel?: string;
  latencyMs: number;
  message: string;
}> {
  const preset = AI_PROVIDER_PRESETS.find((p) => p.id === config.provider);
  const candidates: string[] = [];
  if (config.model.trim()) candidates.push(config.model.trim());
  if (preset) {
    for (const m of preset.recommendedModels) {
      if (m.free !== false && !candidates.includes(m.id)) candidates.push(m.id);
    }
  }
  if (!candidates.length) {
    return { ok: false, latencyMs: 0, message: '请先填写至少一个模型 ID' };
  }

  let lastMsg = '未探测到可用模型';
  let lastLatency = 0;
  for (const modelId of candidates) {
    const res = await testAiProviderConnection({ ...config, model: modelId }, fetchImpl);
    lastLatency = res.latencyMs;
    if (res.ok) {
      return {
        ok: true,
        matchedModel: modelId,
        latencyMs: res.latencyMs,
        message: `已自动连通免费视觉模型 ${modelId}（延迟 ${res.latencyMs}ms）`,
      };
    }
    lastMsg = `${modelId}：${res.message}`;
  }

  return {
    ok: false,
    latencyMs: lastLatency,
    message: `已尝试 ${candidates.length} 个候选模型均未连通（最后错误：${lastMsg}），请核对 API Key 或网络。`,
  };
}

export interface AiModelPreflightSummary {
  providerName: string;
  modelId: string;
  displayName: string;
  isFree: boolean;
  requiresKey: boolean;
  configValid: boolean;
  reason?: string;
}

export interface VisionAvailabilityResult {
  status: 'available' | 'unavailable';
  summary: AiModelPreflightSummary;
  latencyMs?: number;
  message: string;
  reason?: string;
  fromCache?: boolean;
}

const VISION_AVAILABILITY_TTL_MS = 180_000;
const visionAvailabilityCache = new Map<
  string,
  { checkedAt: number; latencyMs: number; message: string }
>();

function availabilityCacheKey(config: AiProviderConfig): string {
  const preset = AI_PROVIDER_PRESETS.find((p) => p.id === config.provider);
  const baseUrl = (config.baseUrl || preset?.baseUrl || '').trim().replace(/\/+$/, '');
  const model = (config.model || preset?.defaultModel || '').trim();
  const cleanKey = config.apiKey.replace(/\s+/g, '');
  return `${config.provider}|${baseUrl}|${model}|${cleanKey}`;
}

export function clearVisionModelAvailabilityCache(): void {
  visionAvailabilityCache.clear();
}

export function markVisionModelAvailability(
  config: AiProviderConfig,
  ok: boolean,
  latencyMs = 0,
  message = '模型可用',
): void {
  const key = availabilityCacheKey(config);
  if (ok) {
    visionAvailabilityCache.set(key, { checkedAt: Date.now(), latencyMs, message });
  } else {
    visionAvailabilityCache.delete(key);
  }
}

/**
 * 同步校验当前视觉模型配置是否完整、合法，并返回供界面展示的明确模型信息。
 */
export function inspectVisionModelConfig(config: AiProviderConfig): AiModelPreflightSummary {
  const preset = AI_PROVIDER_PRESETS.find((p) => p.id === config.provider);
  const providerName = preset?.name ?? config.provider;
  const baseUrl = (config.baseUrl || preset?.baseUrl || '').trim().replace(/\/+$/, '');
  const modelId = (config.model || preset?.defaultModel || '').trim();
  const cleanKey = config.apiKey.replace(/\s+/g, '');
  const requiresKey = preset?.requiresKey !== false;
  const matchedPresetModel = preset?.recommendedModels.find((m) => m.id === modelId);
  const isFree =
    !requiresKey ||
    matchedPresetModel?.free === true ||
    /:free$/i.test(modelId) ||
    /-flash$/i.test(modelId);
  const displayName = modelId ? `${providerName} · ${modelId}` : providerName;

  if (!baseUrl || !modelId) {
    return {
      providerName,
      modelId,
      displayName,
      isFree,
      requiresKey,
      configValid: false,
      reason: '尚未填写完整的模型 ID 或接口地址',
    };
  }

  if (requiresKey && !cleanKey) {
    return {
      providerName,
      modelId,
      displayName,
      isFree,
      requiresKey,
      configValid: false,
      reason: '尚未配置 API Key（推荐智谱免费视觉模型，0 扣费）',
    };
  }

  const mismatch = detectKeyProviderMismatch(config.provider, cleanKey);
  if (mismatch) {
    return {
      providerName,
      modelId,
      displayName,
      isFree,
      requiresKey,
      configValid: false,
      reason: mismatch,
    };
  }

  return {
    providerName,
    modelId,
    displayName,
    isFree,
    requiresKey,
    configValid: true,
  };
}

/**
 * 拍照识热量前置检测：先校配置再探测当前视觉模型是否真正可用（命中 3 分钟缓存则毫秒级返回）。
 */
export async function checkVisionModelAvailability(
  config: AiProviderConfig,
  opts: { force?: boolean; fetchImpl?: typeof fetch; skipNetworkProbe?: boolean } = {},
): Promise<VisionAvailabilityResult> {
  const summary = inspectVisionModelConfig(config);
  if (!summary.configValid) {
    return {
      status: 'unavailable',
      summary,
      message: summary.reason ?? '未检测到可用的 AI 视觉模型',
      reason: summary.reason ?? '未检测到可用的 AI 视觉模型',
    };
  }

  const cacheKey = availabilityCacheKey(config);
  if (!opts.force) {
    const cached = visionAvailabilityCache.get(cacheKey);
    if (cached && Date.now() - cached.checkedAt < VISION_AVAILABILITY_TTL_MS) {
      return {
        status: 'available',
        summary,
        latencyMs: cached.latencyMs,
        message: cached.message,
        fromCache: true,
      };
    }
  }

  if (opts.skipNetworkProbe) {
    return {
      status: 'available',
      summary,
      message: '已配置可用视觉模型',
    };
  }

  const probe = await testAiProviderConnection(config, opts.fetchImpl);
  if (probe.ok) {
    visionAvailabilityCache.set(cacheKey, {
      checkedAt: Date.now(),
      latencyMs: probe.latencyMs,
      message: probe.message,
    });
    return {
      status: 'available',
      summary,
      latencyMs: probe.latencyMs,
      message: probe.message,
    };
  }

  visionAvailabilityCache.delete(cacheKey);
  return {
    status: 'unavailable',
    summary,
    latencyMs: probe.latencyMs,
    message: probe.message,
    reason: probe.message,
  };
}
