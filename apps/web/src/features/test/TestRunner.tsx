'use client';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import type { AttemptView } from '@livelearn/shared';
import { http } from '@/lib/http';
import { useCountdown } from './useCountdown';

function speak(text: string) {
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US';
  u.rate = 0.9;
  window.speechSynthesis.speak(u);
}

export function TestRunner({ attempt, onSubmitted }: { attempt: AttemptView; onSubmitted: () => void }) {
  const t = useTranslations();
  const [answers, setAnswers] = useState(attempt.answers);
  const [saveFailed, setSaveFailed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitFailed, setSubmitFailed] = useState(false);
  const seconds = useCountdown(attempt.expiresAt);
  // Hàng đợi: các lần lưu chạy tuần tự để giá trị cũ không ghi đè giá trị mới.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const autoSubmitted = useRef(false);

  const save = (questionId: string, answer: string) => {
    queue.current = queue.current.then(() =>
      http<void>(`/tests/attempts/${attempt.attemptId}/answers`, {
        method: 'PUT',
        body: JSON.stringify({ questionId, answer }),
      }).then(
        () => setSaveFailed(false),
        () => setSaveFailed(true),
      ),
    );
  };

  const submit = async () => {
    setSubmitting(true);
    setSubmitFailed(false);
    // Ô đang gõ chỉ lưu khi blur: blur trước khi nộp.
    (document.activeElement as HTMLElement | null)?.blur();
    await queue.current;
    try {
      await http<void>(`/tests/attempts/${attempt.attemptId}/submit`, { method: 'POST' });
      onSubmitted();
    } catch {
      setSubmitFailed(true);
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (seconds === 0 && !autoSubmitted.current) {
      autoSubmitted.current = true;
      void submit();
    }
  }, [seconds]);

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <p className="sticky top-0 z-10 rounded-lg bg-white p-3 font-semibold shadow">
        {t('test.timeLeft')}: {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
      </p>
      {attempt.questions.map((q, i) => (
        <fieldset key={q.id} disabled={submitting} className="rounded-lg bg-white p-4 shadow-sm">
          <legend className="sr-only">{q.prompt}</legend>
          <p className="mb-2 font-semibold">
            {i + 1}. {q.prompt}{' '}
            <span className="text-xs font-normal text-slate-500">{t(`skills.${q.skill}`)}</span>
          </p>
          {q.speechText && (
            <button type="button" className="mb-2 rounded border px-3 py-1 text-sm" onClick={() => speak(q.speechText!)}>
              ▶ {t('test.play')}
            </button>
          )}
          {q.options.length > 0 ? (
            q.options.map((o) => (
              <label key={o} className="flex items-center gap-2 py-1">
                <input
                  type="radio"
                  name={q.id}
                  checked={answers[q.id] === o}
                  onChange={() => {
                    setAnswers((a) => ({ ...a, [q.id]: o }));
                    save(q.id, o);
                  }}
                />
                {o}
              </label>
            ))
          ) : (
            <input
              aria-label={t('test.answer')}
              placeholder={t('test.answer')}
              className="rounded-lg border border-slate-300 px-3 py-2"
              maxLength={200}
              value={answers[q.id] ?? ''}
              onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
              onBlur={(e) => save(q.id, e.target.value)}
            />
          )}
        </fieldset>
      ))}
      {saveFailed && <p role="alert" className="text-amber-700">{t('test.saveFailed')}</p>}
      {submitFailed && <p role="alert" className="text-red-600">{t('common.error')}</p>}
      <button
        className="self-start rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white disabled:opacity-60"
        disabled={submitting}
        onClick={() => void submit()}
      >
        {t('test.submit')}
      </button>
    </div>
  );
}
