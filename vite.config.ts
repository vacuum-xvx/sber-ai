import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';
import fs from 'fs';
import https from 'https';
import tls from 'tls';
import crypto from 'crypto';

function loadEnvMap(): Record<string, string> {
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return {};
  const map: Record<string, string> = {};
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const idx = line.indexOf('=');
    if (idx > 0 && !line.trimStart().startsWith('#')) {
      map[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
    }
  }
  return map;
}

function httpsPost(
  urlStr: string,
  headers: Record<string, string>,
  body: string,
  ca: string[]
): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const u = new URL(urlStr);
    const req = https.request(
      {
        hostname: u.hostname,
        port: u.port || 443,
        path: u.pathname + u.search,
        method: 'POST',
        headers,
        ca,
        timeout: 10000,
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => resolve({ status: res.statusCode || 500, body: data }));
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error('GigaChat request timeout'));
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function gigaChatPlugin(): Plugin {
  let cachedToken: string | null = null;
  let expiresAt = 0;

  return {
    name: 'gigachat-socratic-api',
    configureServer(server) {
      server.middlewares.use('/socratic-llm/chat', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
          return;
        }

        let rawBody = '';
        req.on('data', (c) => {
          rawBody += c;
        });
        req.on('end', async () => {
          res.setHeader('Content-Type', 'application/json');
          try {
            const payload = JSON.parse(rawBody || '{}');
            const env = { ...loadEnvMap(), ...process.env };
            const credentials = env.GIGACHAT_CREDENTIALS || '';
            const scope = env.GIGACHAT_SCOPE || 'GIGACHAT_API_PERS';
            if (!credentials) {
              res.statusCode = 503;
              res.end(JSON.stringify({ ok: false, error: 'GIGACHAT_CREDENTIALS not set' }));
              return;
            }

            const caList: string[] = [...tls.rootCertificates];
            const caFile = env.GIGACHAT_CA_FILE;
            if (caFile && fs.existsSync(caFile)) {
              const pemBlocks =
                fs
                  .readFileSync(caFile, 'utf8')
                  .match(/-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/g) || [];
              caList.push(...pemBlocks);
            }

            if (!cachedToken || Date.now() >= expiresAt - 30_000) {
              const oauthRes = await httpsPost(
                'https://ngw.devices.sberbank.ru:9443/api/v2/oauth',
                {
                  'Content-Type': 'application/x-www-form-urlencoded',
                  Accept: 'application/json',
                  RqUID: crypto.randomUUID(),
                  Authorization: `Basic ${credentials}`,
                },
                `scope=${encodeURIComponent(scope)}`,
                caList
              );
              if (oauthRes.status !== 200) {
                res.statusCode = 502;
                res.end(
                  JSON.stringify({ ok: false, error: `OAuth failed (${oauthRes.status})` })
                );
                return;
              }
              const parsedOAuth = JSON.parse(oauthRes.body);
              cachedToken = parsedOAuth.access_token;
              expiresAt = parsedOAuth.expires_at || Date.now() + 25 * 60 * 1000;
            }

            const {
              topic = 'binary_search',
              hintLevel = 0,
              phase = 'learning',
              consecutiveNoProgress = 0,
              verifiedStepsCount = 0,
              planStep = 2,
              lessonPlan = [],
              taskArray,
              taskTarget,
              currentConcept,
              history = [],
              studentMessage = '',
            } = payload;

            const arrayDesc = Array.isArray(taskArray)
              ? `[${taskArray.join(', ')}]`
              : '[2, 5, 8, 12, 17, 23, 31]';
            const targetDesc = taskTarget !== undefined && taskTarget !== null ? String(taskTarget) : '17';

            const topicContext =
              topic === 'binary_search'
                ? `Тема: Бинарный поиск в отсортированном массиве ${arrayDesc}, ищем цель ${targetDesc}.${currentConcept ? ` Текущий навык: ${currentConcept}.` : ''}`
                : 'Тема: Вычисление предела lim(x→2) (x²−4)/(x−2) строго БЕЗ правила Лопиталя и производных.';

            const planText = Array.isArray(lessonPlan) && lessonPlan.length
              ? 'ПЛАН ЗАНЯТИЯ (строго иди по нему, не перескакивай и не придумывай другие задачи):\n' +
                lessonPlan
                  .map(
                    (s: { step: number; title: string }) =>
                      `Шаг ${s.step}: ${s.title}${s.step === planStep ? '  <-- ТЕКУЩИЙ ШАГ' : s.step < planStep ? ' (пройден)' : ''}`
                  )
                  .join('\n')
              : '';

            const ladderInstructionMap: Record<number, string> = {
              0: 'Уровень H0 (Диагностика): задай короткий открытый наводящий вопрос.',
              1: 'Уровень H1 (Направление): сузь вопрос к конкретному свойству или шагу.',
              2: 'Уровень H2 (На пальцах): объясни идею простым языком с жизненной аналогией (3-4 предложения) и задай лёгкий вопрос.',
              3: 'Уровень H3 (Фокусировка): убери сложные термины, укажи на одно конкретное число/выражение и спроси только про него.',
              4: 'Уровень H4 (Выбор из двух вариантов): максимально упрости! Предложи ученику выбрать из двух простых вариантов (например «влево или вправо?», «больше или меньше?»).',
              5: 'Уровень H5 (Базовая интуиция): опустись до самого простого школьного примера из жизни без терминов (индексы, логарифмы, формулы не называй) и задай элементарный вопрос с очевидным выбором.',
            };
            const ladderInstruction =
              ladderInstructionMap[Math.min(5, Math.max(0, Number(hintLevel)))] ||
              ladderInstructionMap[0];
            const styleInstruction =
              hintLevel >= 2 || consecutiveNoProgress >= 2
                ? `${ladderInstruction} Ученик сейчас затрудняется: обязательно упрости подачу по сравнению с предыдущим вопросом, говори тепло и без заумных терминов.`
                : verifiedStepsCount >= 1 || Number(planStep) >= 3
                ? `${ladderInstruction} Ученик уже много понял и уверенно идёт вперёд: УСЛОЖНИ вопрос! Не разжёвывай очевидное — спрашивай глубже про общий случай N, граничные условия, строгое обоснование или доказательство корректности.`
                : `${ladderInstruction} Будь живым, дружелюбным и кратким (1-2 предложения).`;

            const systemPrompt = [
              'Ты — Ифи, дружелюбный и живой сократовский AI-тьютор проекта Aporia AI.',
              topicContext,
              planText,
              `Текущая фаза: ${phase}, уровень подсказки: H${hintLevel}, текущий шаг плана: ${planStep} из 5.`,
              'СТРОГИЕ ПРАВИЛА:',
              '1. Строго веди ученика по ТЕКУЩЕМУ ШАГУ ПЛАНА. Если текущий шаг уже освоен — переходи к следующему шагу плана (Шаг ' + Math.min(5, Number(planStep) + 1) + '). Не возвращайся к уже пройденным шагам и не придумывай посторонние задачи.',
              '2. НИКОГДА не выдавай готовый ответ, готовую формулу (например L=mid+1, log2(N), (x-2)(x+2), ответ 4) или готовый код.',
              '3. НИКОГДА не говори прямо «неправильно», «ошибка», «неверно».',
              '3. Обязательно заканчивай ответ ровно одним наводящим вопросом (один знак ? в конце, не пиши "? ?").',
              '4. Не повторяй вопросы, которые уже были в истории диалога.',
              '5. Для формул и выражений используй LaTeX в $...$ (например $x \\to 2$, $x^2 - 4$), а для ключевых терминов — **жирный текст**.',
              styleInstruction,
            ].join('\n');

            const gigaMessages = [
              { role: 'system', content: systemPrompt },
              ...history.slice(-8).map((m: { sender: string; text: string }) => ({
                role: m.sender === 'tutor' ? 'assistant' : 'user',
                content: m.text,
              })),
              { role: 'user', content: String(studentMessage) },
            ];

            const chatRes = await httpsPost(
              'https://gigachat.devices.sberbank.ru/api/v1/chat/completions',
              {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${cachedToken}`,
              },
              JSON.stringify({
                model: 'GigaChat',
                messages: gigaMessages,
                temperature: 0.55,
                max_tokens: 320,
                stream: false,
              }),
              caList
            );

            if (chatRes.status !== 200) {
              res.statusCode = 502;
              res.end(
                JSON.stringify({ ok: false, error: `GigaChat error (${chatRes.status})` })
              );
              return;
            }

            const chatJson = JSON.parse(chatRes.body);
            const rawReply = chatJson?.choices?.[0]?.message?.content?.trim();
            const reply = rawReply
              ?.replace(/<br\s*\/?>/gi, '\n')
              .replace(/(\?\s*){2,}$/, '?')
              .replace(/\n+\?$/, '?')
              .trim();
            if (!reply) {
              res.statusCode = 502;
              res.end(JSON.stringify({ ok: false, error: 'Empty GigaChat reply' }));
              return;
            }

            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true, reply }));
          } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Unknown error';
            res.statusCode = 502;
            res.end(JSON.stringify({ ok: false, error: msg }));
          }
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), gigaChatPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: {
    port: 3000,
    host: true,
    allowedHosts: true,
    proxy: {
      '/api': process.env.BACKEND_URL || 'http://localhost:8000',
    },
  },
});
