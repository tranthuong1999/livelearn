'use client';
import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';
import { useRef, useState } from 'react';
import type { ClassDetail } from '@livelearn/shared';
import { QueryState } from '@/components/ui/QueryState';
import { useClassDetail } from '@/features/classroom/api';
import { http } from '@/lib/http';

function Player({ info, url }: { info: ClassDetail; url: string }) {
  const lastSaved = useRef(info.positionSec);
  const save = (position: number) => {
    lastSaved.current = position;
    void http(`/classes/${info.id}/progress`, {
      method: 'PUT',
      body: JSON.stringify({ positionSec: position }),
    }).catch(() => undefined);
  };
  return (
    <video
      key={url}
      src={url}
      controls
      preload="metadata"
      className="w-full rounded-xl bg-black"
      onLoadedMetadata={(e) => {
        const v = e.currentTarget;
        // Xem tiếp từ vị trí cũ, trừ khi đã gần hết.
        if (info.positionSec < v.duration - 5) v.currentTime = info.positionSec;
      }}
      onTimeUpdate={(e) => {
        const now = Math.floor(e.currentTarget.currentTime);
        if (Math.abs(now - lastSaved.current) >= 5) save(now);
      }}
      onPause={(e) => save(Math.floor(e.currentTarget.currentTime))}
    />
  );
}

export default function Page() {
  const t = useTranslations('classroom');
  const { id } = useParams<{ id: string }>();
  const q = useClassDetail(id);
  const [url, setUrl] = useState('');
  const save = useMutation({
    mutationFn: () => http<void>(`/classes/${id}/recording`, { method: 'PUT', body: JSON.stringify({ url }) }),
    onSuccess: () => q.refetch(),
  });
  return (
    <QueryState query={q}>
      {() => {
        const info = q.data!.class;
        return (
          <section className="flex max-w-3xl flex-col gap-4">
            <h1 className="text-2xl font-bold">{info.title}</h1>
            {info.recordingUrl ? (
              <Player info={info} url={info.recordingUrl} />
            ) : (
              <p className="text-slate-500">{t('noRecording')}</p>
            )}
            {info.isTeacher && (
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  save.mutate();
                }}
              >
                <input type="url" required aria-label={t('recordingUrl')} placeholder={t('recordingUrl')} className="flex-1 rounded-lg border border-slate-300 px-3 py-2" value={url} onChange={(e) => setUrl(e.target.value)} />
                <button className="rounded-lg bg-indigo-600 px-4 font-semibold text-white">{t('saveRecording')}</button>
                {save.isError && <p role="alert" className="text-red-600">{t('failed')}</p>}
              </form>
            )}
          </section>
        );
      }}
    </QueryState>
  );
}
