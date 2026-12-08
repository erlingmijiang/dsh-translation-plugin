/**
 * dsh-translation-plugin — host half.
 *
 * Owns one loopback JSON route that the browser half calls for translation:
 *   POST /__dsh-translation/api   { action, ... }
 *
 * The page keeps the user configuration (model/key/languages/glossary) in
 * localStorage and sends it with each request, so this half stays stateless:
 * it only builds the prompt and forwards one chat-completions call.
 */

export const name = 'dsh-translation-plugin';

export const LANGUAGES = [
  { code: 'zh', name: '中文' },
  { code: 'en', name: 'English' },
  { code: 'ja', name: '日本語' },
  { code: 'ko', name: '한국어' },
  { code: 'fr', name: 'Français' },
  { code: 'de', name: 'Deutsch' },
  { code: 'es', name: 'Español' },
  { code: 'ru', name: 'Русский' },
  { code: 'pt', name: 'Português' },
  { code: 'it', name: 'Italiano' },
  { code: 'ar', name: 'العربية' },
  { code: 'vi', name: 'Tiếng Việt' },
];

const LANG_NAMES = Object.fromEntries(LANGUAGES.map(function (l) { return [l.code, l.name]; }));

const DEFAULT_BASE_URLS = {
  deepseek: 'https://api.deepseek.com/v1',
  openai: 'https://api.openai.com/v1',
  openrouter: 'https://openrouter.ai/api/v1',
};

const ROUTE = '/__dsh-translation/api';

function sendJson(res, status, value) {
  const text = JSON.stringify(value);
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('content-length', Buffer.byteLength(text));
  res.end(text);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', function (chunk) {
      size += chunk.length;
      if (size > 2 * 1024 * 1024) {
        reject(new Error('请求体过大'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', function () {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch (error) {
        reject(new Error('请求体不是合法 JSON'));
      }
    });
    req.on('error', reject);
  });
}

/** Very small script-range heuristic; only used to pick the direction initial. */
function detectLanguage(text) {
  if (/[\u3040-\u30ff]/.test(text)) return 'ja';
  if (/[\uac00-\ud7af\u1100-\u11ff]/.test(text)) return 'ko';
  if (/[\u4e00-\u9fff]/.test(text)) return 'zh';
  if (/[\u0600-\u06ff]/.test(text)) return 'ar';
  if (/[\u0400-\u04ff]/.test(text)) return 'ru';
  if (/[\u0e00-\u0e7f]/.test(text)) return 'th';
  return 'en';
}

/**
 * Resolve the direction for one request: text in language A goes to B, any
 * other language goes to A (the bidirectional rule the user configured).
 */
function resolveDirection(sourceText, config) {
  const a = config.languageA || 'zh';
  const b = config.languageB || 'en';
  const detected = detectLanguage(sourceText || '');
  let source;
  if (detected === a) source = a;
  else if (detected === b) source = b;
  // A language that is neither A nor B is treated as "not A", so it goes to A.
  else source = detected;
  const target = source === a ? b : a;
  return { source: source, target: target };
}

function buildSystemPrompt(sourceName, targetName, glossary, direction) {
  let prompt =
    'You are a professional translator. Translate the following ' + sourceName +
    ' text into ' + targetName + '.\n' +
    'Rules:\n' +
    '1. Preserve the original meaning, tone and register.\n' +
    '2. Use natural, fluent ' + targetName + '.\n' +
    '3. Preserve formatting (Markdown, code blocks, inline code, links, line breaks).\n' +
    '4. Output only the translation — no explanations, no quotes around it.';

  if (Array.isArray(glossary) && glossary.length > 0) {
    const lines = [];
    for (const item of glossary) {
      if (!item) continue;
      const term = String(item.term || '').trim();
      const a = String(item.a || '').trim();
      const b = String(item.b || '').trim();
      if (!term && !a && !b) continue;
      lines.push(
        'source: ' + (direction.source === 'b' ? (b || term) : (a || term)) +
        ' | target: ' + (direction.source === 'b' ? (a || term) : (b || term)) +
        (item.note ? ' | note: ' + item.note : ''),
      );
    }
    if (lines.length) {
      prompt +=
        '\n\nGlossary — apply these exact renderings when the source contains the ' +
        'matching source term:\n' + lines.join('\n');
    }
  }
  return prompt;
}

function normalizeConfig(config) {
  const c = config || {};
  return {
    provider: typeof c.provider === 'string' ? c.provider : 'deepseek',
    model: typeof c.model === 'string' && c.model ? c.model : 'deepseek-chat',
    baseUrl: typeof c.baseUrl === 'string' ? c.baseUrl : '',
    apiKey: typeof c.apiKey === 'string' ? c.apiKey : '',
    enableThinking: c.enableThinking === true,
    languageA: typeof c.languageA === 'string' && c.languageA ? c.languageA : 'zh',
    languageB: typeof c.languageB === 'string' && c.languageB ? c.languageB : 'en',
    glossary: Array.isArray(c.glossary) ? c.glossary : [],
    temperature: typeof c.temperature === 'number' ? c.temperature : undefined,
  };
}

async function handleTranslate(body) {
  const config = normalizeConfig(body.config);
  const text = typeof body.text === 'string' ? body.text : '';
  if (!text.trim()) throw new Error('Empty text');

  const direction = resolveDirection(text, config);
  const sourceName = LANG_NAMES[direction.source] || direction.source;
  const targetName = LANG_NAMES[direction.target] || direction.target;

  const baseUrl = (config.baseUrl || DEFAULT_BASE_URLS[config.provider] || DEFAULT_BASE_URLS.deepseek)
    .replace(/\/+$/, '');
  if (!config.apiKey) throw new Error('未配置 API Key，请在设置中填写');

  const payload = {
    model: config.model,
    messages: [
      { role: 'system', content: buildSystemPrompt(sourceName, targetName, config.glossary, direction) },
      { role: 'user', content: text },
    ],
    stream: false,
  };
  if (typeof config.temperature === 'number') payload.temperature = config.temperature;
  if (config.enableThinking) {
    // DeepSeek / OpenAI-compatible reasoning switches; harmless for models
    // that ignore them.
    payload.enable_thinking = true;
  } else {
    payload.enable_thinking = false;
  }

  const res = await fetch(baseUrl + '/chat/completions', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: 'Bearer ' + config.apiKey,
    },
    body: JSON.stringify(payload),
  });

  const raw = await res.text();
  if (!res.ok) {
    let detail = raw;
    try {
      const parsed = JSON.parse(raw);
      detail = parsed.error && parsed.error.message ? parsed.error.message : raw;
    } catch (e) { /* keep raw */ }
    throw new Error('接口错误 ' + res.status + '：' + String(detail).slice(0, 500));
  }

  let data;
  try { data = JSON.parse(raw); } catch (e) { throw new Error('接口返回的不是 JSON'); }
  const choice = data && data.choices && data.choices[0];
  const content = choice && choice.message && choice.message.content;
  if (typeof content !== 'string' || !content) throw new Error('模型没有返回译文');
  return { translation: content.trim(), direction: direction };
}

function createApiHandler() {
  return async function (req, res) {
    try {
      if (req.method !== 'POST') {
        sendJson(res, 405, { error: 'method not allowed' });
        return;
      }
      let body;
      try { body = await readJsonBody(req); } catch (error) {
        sendJson(res, 400, { error: error.message });
        return;
      }
      const action = body && body.action;
      if (action === 'languages') {
        sendJson(res, 200, { languages: LANGUAGES });
        return;
      }
      if (action === 'detect') {
        const config = normalizeConfig(body.config);
        sendJson(res, 200, { direction: resolveDirection(String(body.text || ''), config) });
        return;
      }
      if (action === 'translate') {
        const result = await handleTranslate(body);
        sendJson(res, 200, result);
        return;
      }
      sendJson(res, 400, { error: 'unknown action' });
    } catch (error) {
      const message = error && error.message ? error.message : String(error);
      sendJson(res, 500, { error: message });
    }
  };
}

export function apply(ctx, _config) {
  ctx.inject(['webServer'], function (scope) {
    scope.effect(function () {
      return scope.webServer.register({
        kind: 'exact',
        path: ROUTE,
        handler: createApiHandler(),
      });
    }, 'dsh-translation-plugin: api route');
  });
}
