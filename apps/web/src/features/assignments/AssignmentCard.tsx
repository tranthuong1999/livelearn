'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFormatter, useTranslations } from 'next-intl';
import { useState } from 'react';
import type { AssignmentView, SubmissionView } from '@livelearn/shared';
import { ApiError, http } from '@/lib/http';

const input = 'rounded-lg border border-slate-300 px-3 py-2';
const button = 'self-start rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60';

function useSave(path: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: object) => http<void>(path, { method: 'PUT', body: JSON.stringify(body) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['assignments'] }),
  });
}

function GradeRow({ assignment, s }: { assignment: AssignmentView; s: SubmissionView }) {
  const t = useTranslations('dash');
  const [score, setScore] = useState(s.score?.toString() ?? '');
  const [feedback, setFeedback] = useState(s.feedback);
  const grade = useSave(`/assignments/${assignment.id}/submissions/${s.id}/grade`);
  return (
    <li className="rounded-lg border border-slate-200 p-3">
      <p className="font-semibold">{s.student.displayName}</p>
      <p className="text-sm whitespace-pre-wrap">{s.content}</p>
      <form
        className="mt-2 flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          grade.mutate({ score: Number(score), feedback });
        }}
      >
        <input type="number" required min={0} max={assignment.maxScore} aria-label={t('score')} placeholder={t('score')} className={`${input} w-24`} value={score} onChange={(e) => setScore(e.target.value)} />
        <span className="text-sm">/ {assignment.maxScore}</span>
        <input aria-label={t('feedback')} placeholder={t('feedback')} maxLength={2000} className={`${input} min-w-0 flex-1`} value={feedback} onChange={(e) => setFeedback(e.target.value)} />
        <button className={button} disabled={grade.isPending}>{t('grade')}</button>
        {grade.isSuccess && <span role="status" className="text-sm text-emerald-700">✓</span>}
        {grade.isError && <span role="alert" className="text-sm text-red-600">{grade.error.message}</span>}
      </form>
    </li>
  );
}

function Grading({ assignment }: { assignment: AssignmentView }) {
  const t = useTranslations('dash');
  const [open, setOpen] = useState(false);
  const q = useQuery({
    queryKey: ['assignments', assignment.id, 'submissions'],
    queryFn: () => http<{ submissions: SubmissionView[] }>(`/assignments/${assignment.id}/submissions`),
    enabled: open,
  });
  return (
    <>
      <button className="self-start text-indigo-600 underline" onClick={() => setOpen(!open)}>
        {t('submissions', { total: assignment.submissionCount, ungraded: assignment.ungradedCount })}
      </button>
      {open && (
        <ul className="flex flex-col gap-2">
          {q.data?.submissions.map((s) => <GradeRow key={s.id} assignment={assignment} s={s} />)}
        </ul>
      )}
    </>
  );
}

function Submit({ assignment }: { assignment: AssignmentView }) {
  const t = useTranslations('dash');
  const mine = assignment.mine;
  const [content, setContent] = useState(mine?.content ?? '');
  const submit = useSave(`/assignments/${assignment.id}/submission`);
  if (mine && mine.score !== null) {
    return (
      <div className="rounded-lg bg-emerald-50 p-3 text-sm">
        <p className="font-semibold">{t('yourScore', { score: mine.score, max: assignment.maxScore })}</p>
        {mine.feedback && <p>{mine.feedback}</p>}
        <p className="mt-2 whitespace-pre-wrap text-slate-600">{mine.content}</p>
      </div>
    );
  }
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        submit.mutate({ content });
      }}
    >
      <textarea required rows={3} maxLength={5000} aria-label={t('yourAnswer')} placeholder={t('yourAnswer')} className={input} value={content} onChange={(e) => setContent(e.target.value)} />
      {mine && <p className="text-sm text-slate-500">{t('waiting')}</p>}
      {submit.isError && (
        <p role="alert" className="text-sm text-red-600">
          {submit.error instanceof ApiError && submit.error.code === 'PAST_DUE' ? t('pastDue') : submit.error.message}
        </p>
      )}
      <button className={button} disabled={submit.isPending}>{t(mine ? 'resubmit' : 'submit')}</button>
    </form>
  );
}

export function AssignmentCard({ a }: { a: AssignmentView }) {
  const t = useTranslations('dash');
  const format = useFormatter();
  return (
    <li className="flex flex-col gap-2 rounded-xl bg-white p-4 shadow">
      <div>
        <p className="text-xs text-slate-500">{a.courseTitle}</p>
        <h2 className="font-semibold">{a.title}</h2>
        {a.dueAt && (
          <p className="text-sm text-amber-700">
            {t('due')}: {format.dateTime(new Date(a.dueAt), { dateStyle: 'medium', timeStyle: 'short' })}
          </p>
        )}
        {a.description && <p className="text-sm whitespace-pre-wrap">{a.description}</p>}
      </div>
      {a.isTeacher ? <Grading assignment={a} /> : <Submit assignment={a} />}
    </li>
  );
}
