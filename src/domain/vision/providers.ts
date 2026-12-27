import type { AiProviderConfig, AiProviderPreset } from '../types';
import { VisionAnalysisSchema, type VisionAnalysisRaw } from '../schemas';

/**
 * 免费 / 开源多模态视觉模型预设清单（均支持自带免费 Key 或本地运行，零中转服务器）
 */
export const AI_PROVIDER_PRESETS: readonly AiProviderPreset[] = [
  {
    id: 'zhipu',
    name: '智谱开放平台',
    badge: '国内直连 · 免费推荐',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    defaultModel: 'glm-4.6v-flash',
    requiresKey: true,
    freeTierNote: '注册即享 GLM-4.6V-Flash / GLM-4V-Flash 免费额度，国内直连无需代理，对中餐菜系识别准确率高。',
    keyGuideUrl: 'https://open.bigmodel.cn/',
  },
  {
    id: 'siliconflow',
    name: '硅基流动 SiliconFlow',
    badge: '开源 Qwen-VL',
    baseUrl: 'https://api.siliconflow.cn/v1',
    defaultModel: 'Qwen/Qwen2.5-VL-7B-Instruct',
    requiresKey: true,
    freeTierNote: '托管阿里通义开源 Qwen2.5-VL 视觉模型，空间比例与食材细粒度拆解出色。',
    keyGuideUrl: 'https://cloud.siliconflow.cn/',
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    badge: '结构化输出稳',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.5-flash',
    requiresKey: true,
    freeTierNote: '提供免费开发者层级，多模态理解与 JSON 结构化输出非常稳定（国内访问需网络代理）。',
    keyGuideUrl: 'https://aistudio.google.com/apikey',
    isGeminiNative: true,
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    badge: '多模型路由',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'qwen/qwen2.5-vl-72b-instruct:free',
    requiresKey: true,
    freeTierNote: '聚合全球开源视觉模型，带 :free 后缀模型可免费体验（受公共限流影响）。',
    keyGuideUrl: 'https://openrouter.ai/keys',
  },
  {
    id: 'ollama',
    name: '本地 Ollama（零出网）',
    badge: '100% 私密免费',
    baseUrl: 'http://127.0.0.1:11434/v1',
    defaultModel: 'qwen2.5vl:7b',
    requiresKey: false,
    freeTierNote: '连接本机或局域网电脑运行的 Ollama（如 qwen2.5vl:7b / gemma3:4b），照片不出内网、永久零费用。',
    keyGuideUrl: 'https://ollama.com/',
  },
  {
    id: 'custom',
    name: '自定义 OpenAI 兼容接口',
    badge: '高级选项',
    baseUrl: '',
    defaultModel: '',
    requiresKey: true,
    freeTierNote: '支持任意兼容 /chat/completions 多模态协议的自建服务、vLLM 或第三方网关。',
    keyGuideUrl: '',
  },
] as const;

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

export interface AnalyzePhotoOptions {
  config: AiProviderConfig;
  imageDataUrl: string;
  userHint?: string;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}

export async function analyzeFoodPhotoWithVlm(
  opts: AnalyzePhotoOptions,
): Promise<{ raw: VisionAnalysisRaw; rawText: string }> {
  const { config, imageDataUrl, userHint, signal } = opts;
  const fetchFn = opts.fetchImpl ?? globalThis.fetch;
  const preset = AI_PROVIDER_PRESETS.find((p) => p.id === config.provider);
  const baseUrl = (config.baseUrl || preset?.baseUrl || '').replace(/\/+$/, '');
  const model = (config.model || preset?.defaultModel || '').trim();

  if (!baseUrl || !model) {
    throw new Error('请先在设置页填写完整的接口地址与模型名称。');
  }
  if (preset?.requiresKey !== false && !config.apiKey.trim()) {
    throw new Error('尚未配置 API Key，请前往「设置 → AI 拍照识图」填写免费 Key。');
  }

  const userPrompt = userHint?.trim()
    ? `请识别这张食物照片并拆解食材与克数。用户补充提示：「${userHint.trim()}」。请仅返回 JSON。`
    : '请识别这张食物照片中的菜品、烹饪油量等级，并拆解各主要食材的估算克数。请仅返回 JSON。';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);

  try {
    let rawText = '';

    if (preset?.isGeminiNative) {
      const comma = imageDataUrl.indexOf(',');
      const mimeMatch = /^data:([^;]+);base64/.exec(imageDataUrl);
      const mimeType = mimeMatch?.[1] ?? 'image/jpeg';
      const base64Data = comma !== -1 ? imageDataUrl.slice(comma + 1) : imageDataUrl;
      const endpoint = `${baseUrl}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(config.apiKey.trim())}`;

      const resp = await fetchFn(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: FOOD_VISION_SYSTEM_PROMPT }] },
          contents: [
            {
              role: 'user',
              parts: [
                { text: userPrompt },
                { inlineData: { mimeType, data: base64Data } },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json',
          },
        }),
      });

      if (!resp.ok) {
        const errBody = await resp.text().catch(() => '');
        throw new Error(`视觉接口返回 HTTP ${resp.status}${errBody ? `：${errBody.slice(0, 120)}` : ''}`);
      }
      const data = (await resp.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      rawText = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
    } else {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (config.apiKey.trim()) {
        headers.Authorization = `Bearer ${config.apiKey.trim()}`;
      }
      if (config.provider === 'openrouter') {
        headers['HTTP-Referer'] = 'https://wahaw.local';
        headers['X-Title'] = 'wahaw';
      }

      const resp = await fetchFn(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          model,
          temperature: 0.2,
          max_tokens: 1200,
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
        }),
      });

      if (!resp.ok) {
        const errBody = await resp.text().catch(() => '');
        throw new Error(`视觉接口返回 HTTP ${resp.status}${errBody ? `：${errBody.slice(0, 120)}` : ''}`);
      }
      const data = (await resp.json()) as {
        choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }>;
      };
      const content = data.choices?.[0]?.message?.content;
      rawText = Array.isArray(content)
        ? content.map((c) => c.text ?? '').join('')
        : (content ?? '');
    }

    if (!rawText.trim()) {
      throw new Error('模型返回内容为空，请重试或更换更清晰的照片。');
    }
    const raw = parseVisionJson(rawText);
    return { raw, rawText };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('识别超时（超过 30 秒），请检查网络或切换更轻快的视觉模型。');
    }
    throw err;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

/**
 * 在设置页验证 API Key 与模型连通性（极小文本探针，几乎不消耗额度）
 */
export async function testAiProviderConnection(
  config: AiProviderConfig,
  fetchImpl?: typeof fetch,
): Promise<{ ok: boolean; latencyMs: number; message: string }> {
  const fetchFn = fetchImpl ?? globalThis.fetch;
  const preset = AI_PROVIDER_PRESETS.find((p) => p.id === config.provider);
  const baseUrl = (config.baseUrl || preset?.baseUrl || '').replace(/\/+$/, '');
  const model = (config.model || preset?.defaultModel || '').trim();
  if (!baseUrl || !model) return { ok: false, latencyMs: 0, message: '接口地址或模型名不能为空' };
  if (preset?.requiresKey !== false && !config.apiKey.trim()) {
    return { ok: false, latencyMs: 0, message: '请先填写 API Key' };
  }

  const started = performance.now();
  try {
    if (preset?.isGeminiNative) {
      const resp = await fetchFn(
        `${baseUrl}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(config.apiKey.trim())}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: '回复 ok' }] }],
            generationConfig: { maxOutputTokens: 8 },
          }),
        },
      );
      const latencyMs = Math.round(performance.now() - started);
      if (!resp.ok) return { ok: false, latencyMs, message: `连接失败（HTTP ${resp.status}）` };
      return { ok: true, latencyMs, message: `连接成功，延迟 ${latencyMs}ms` };
    }

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (config.apiKey.trim()) headers.Authorization = `Bearer ${config.apiKey.trim()}`;
    const resp = await fetchFn(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        max_tokens: 8,
        messages: [{ role: 'user', content: '回复 ok' }],
      }),
    });
    const latencyMs = Math.round(performance.now() - started);
    if (!resp.ok) return { ok: false, latencyMs, message: `连接失败（HTTP ${resp.status}）` };
    return { ok: true, latencyMs, message: `连接成功，延迟 ${latencyMs}ms` };
  } catch (e) {
    return {
      ok: false,
      latencyMs: Math.round(performance.now() - started),
      message: e instanceof Error ? e.message : '网络请求失败',
    };
  }
}
