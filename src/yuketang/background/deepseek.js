// DeepSeek client (OpenAI-compatible). Facts verified 2026-10:
//   base_url https://api.deepseek.com, POST /chat/completions
//   models deepseek-v4-flash (default) / deepseek-v4-pro
//   deepseek-chat / deepseek-reasoner were retired 2026-07-24 - do not use
// Text-only model: image-only questions need OCR first (P5).
import { DEEPSEEK_BASE_URL } from '../shared/constants.js';
import { getSettings } from '../shared/storage.js';
import { recordError } from './error-log.js';

const DEFAULT_SYSTEM = `你是一个严谨的答题助手。只输出 JSON，不要任何解释性文字或 markdown 代码块。`;

export async function callDeepSeek(userPrompt, { systemPrompt = DEFAULT_SYSTEM, jsonMode = true, timeoutSec = 20 } = {}) {
  const settings = await getSettings();
  if (!settings.deepseekKey) return { ok: false, error: 'NO_API_KEY' };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutSec * 1000);
  try {
    const resp = await fetch(`${DEEPSEEK_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.deepseekKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: settings.deepseekModel || 'deepseek-v4-flash',
        temperature: 0.2,
        max_tokens: 1200,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
      }),
    });

    const raw = await resp.text();
    let json = null;
    try {
      json = JSON.parse(raw);
    } catch (_) {
      /* non-json error body */
    }

    if (!resp.ok) {
      const detail = JSON.stringify(json || raw).slice(0, 400);
      await recordError('deepseek', `接口返回 http=${resp.status}`, detail);
      const retryable = resp.status === 429 || resp.status >= 500;
      return { ok: false, error: `HTTP_${resp.status}`, retryable, status: resp.status };
    }

    const message = json?.choices?.[0]?.message || {};
    const text = (message.content || message.reasoning_content || '').trim();
    if (!text) {
      await recordError('deepseek', '模型返回空内容', JSON.stringify(json).slice(0, 300));
      return { ok: false, error: 'EMPTY_REPLY' };
    }
    return { ok: true, text, raw: json, usage: json.usage || null };
  } catch (err) {
    const aborted = err && err.name === 'AbortError';
    await recordError('deepseek', aborted ? `请求超时（${timeoutSec}s）` : '请求异常', String(err));
    return { ok: false, error: aborted ? 'TIMEOUT' : 'NETWORK', retryable: true };
  } finally {
    clearTimeout(timer);
  }
}

// Extract the first JSON object/array from a model reply (tolerates stray text).
export function extractJson(text) {
  if (!text) return null;
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fenced ? fenced[1] : trimmed;
  try {
    return JSON.parse(body);
  } catch (_) {
    /* fall through to bracket search */
  }
  const objMatch = body.match(/\{[\s\S]*\}/);
  if (objMatch) {
    try {
      return JSON.parse(objMatch[0]);
    } catch (_) {
      /* ignore */
    }
  }
  const arrMatch = body.match(/\[[\s\S]*\]/);
  if (arrMatch) {
    try {
      return JSON.parse(arrMatch[0]);
    } catch (_) {
      /* ignore */
    }
  }
  return null;
}
