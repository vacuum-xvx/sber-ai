import { useCallback, useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';

export interface TelegramLesson {
  session_id: string;
  topic_id: string | null;
}

type AccountStatus = {
  signed_in: boolean;
  linked: boolean;
  providers?: ('telegram' | 'sber')[];
  session?: TelegramLesson | null;
};

export function TelegramAccount({ sessionId, onResume }: {
  sessionId?: string;
  onResume: (lesson: TelegramLesson) => void;
}) {
  const [status, setStatus] = useState<AccountStatus>();
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch('/api/telegram/link', { cache: 'no-store' });
      if (!response.ok) throw new Error();
      const result: AccountStatus = await response.json();
      setStatus(result);
    } catch {
      setError('Не удалось проверить привязку Telegram.');
    }
  }, []);

  useEffect(() => {
    void refresh();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [refresh]);

  async function issue(withLesson: boolean) {
    setBusy(true);
    setError('');
    setUrl('');
    try {
      const response = await fetch('/api/telegram/link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: withLesson ? sessionId : null }),
      });
      if (response.status === 404 && withLesson) {
        throw new Error('Эта задача открыта без аккаунта. Создай новую после входа, чтобы продолжить её в Telegram.');
      }
      if (!response.ok) throw new Error('Не удалось получить ссылку. Проверь, что ты вошёл в аккаунт.');
      const result: { url: string } = await response.json();
      setUrl(result.url);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Не удалось открыть Telegram.');
    } finally {
      setBusy(false);
    }
  }

  const action = 'text-sm font-semibold text-[#16832b] dark:text-[#8FE0A5] hover:underline disabled:opacity-50';
  return (
    <section className="space-y-2" aria-labelledby="telegram-account-heading">
      <h4 id="telegram-account-heading" className="font-semibold text-sm">Telegram</h4>
      {status?.signed_in ? (
        <>
          <p className="text-xs text-gray-600 dark:text-gray-300" role="status">
            {status.linked ? 'Telegram привязан к этому аккаунту' : 'Привяжи Telegram к аккаунту сайта'}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            {!status.linked && <button type="button" className={action} disabled={busy} onClick={() => void issue(false)}>Привязать Telegram</button>}
            {sessionId && <button type="button" className={action} disabled={busy} onClick={() => void issue(true)}>Продолжить текущую задачу в Telegram</button>}
            {status.session && <button type="button" className={action} onClick={() => status.session && onResume(status.session)}>Открыть разбор из Telegram</button>}
            {url && <a className={action + ' inline-flex items-center gap-1'} href={url} target="_blank" rel="noreferrer">Открыть бота <ExternalLink size={14} aria-hidden="true" /></a>}
          </div>
        </>
      ) : status && (
        <>
          <p className="text-xs text-gray-600 dark:text-gray-300">{status.providers?.length ? 'Войди в аккаунт сайта для привязки.' : 'Вход в аккаунт ещё не настроен на сервере.'}</p>
          <div className="flex flex-wrap gap-3">
            {status.providers?.map((provider) => <a className={action} key={provider} href={`/api/auth/${provider}/start`}>{provider === 'telegram' ? 'Войти через Telegram' : 'Войти через Сбер ID'}</a>)}
          </div>
        </>
      )}
      {error && <p className="text-xs text-red-700 dark:text-red-300" role="alert">{error}</p>}
    </section>
  );
}
