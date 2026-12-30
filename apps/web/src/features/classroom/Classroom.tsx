'use client';
import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import type { ClassDetail } from '@livelearn/shared';
import { Video } from '@/components/ui/Video';
import { Link } from '@/i18n/navigation';
import { http } from '@/lib/http';
import { Sidebar } from './Sidebar';
import { selectPhase, useClassStore } from './store';
import { useClassroom } from './useClassroom';

const btn = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-40';

export function Classroom({ info }: { info: ClassDetail }) {
  const t = useTranslations('classroom');
  const c = useClassroom(info);
  const { remote, quality, reactions } = useClassStore();
  const phase = useClassStore((s) => selectPhase(s, info.isTeacher));
  const control = useMutation({
    mutationFn: (path: 'start' | 'end') => http<void>(`/classes/${info.id}/${path}`, { method: 'POST' }),
  });
  const cameras = c.devices.filter((d) => d.kind === 'videoinput');
  const mics = c.devices.filter((d) => d.kind === 'audioinput');

  if (phase === 'removed') return <p role="alert" className="text-red-600">{t('removed')}</p>;

  return (
    <section className="flex flex-col gap-3 md:h-[calc(100dvh-4rem)]">
      <header className="flex items-center gap-3">
        <h1 className="text-xl font-bold">{info.title}</h1>
        <span data-testid="phase" className="rounded-full bg-slate-200 px-3 py-1 text-xs font-semibold">{t(`phase.${phase}`)}</span>
        {quality && phase === 'live' && <span className="text-xs text-slate-600">{t('network')}: {t(`quality.${quality}`)}</span>}
      </header>
      <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="relative aspect-video overflow-hidden rounded-xl bg-black md:aspect-auto md:min-h-0 md:flex-1">
            {phase === 'ended' ? (
              <p className="p-4 text-white">
                {t('ended')}{' '}
                <Link href={`/replay/${info.id}`} className="underline">{t('toReplay')}</Link>
              </p>
            ) : info.isTeacher ? (
              <Video stream={c.preview} muted className="h-full w-full object-contain" />
            ) : (
              <Video stream={remote} controls data-testid="class-video" className="h-full w-full object-contain" />
            )}
            <div aria-live="polite" className="pointer-events-none absolute right-3 bottom-12 flex flex-col text-3xl">
              {reactions.map((r) => (
                <span key={r.id} className="animate-bounce">{r.text}</span>
              ))}
            </div>
          </div>
          {info.isTeacher && phase !== 'ended' && (
            <div className="flex flex-wrap items-center gap-2">
              {!c.local ? (
                <button className={btn} onClick={() => void c.startCamera()}>{t('startCamera')}</button>
              ) : (
                <>
                  <button className={btn} onClick={() => c.toggle('audio')}>{t(c.micOn ? 'micOff' : 'micOn')}</button>
                  <button className={btn} onClick={() => c.toggle('video')}>{t(c.camOn ? 'camOff' : 'camOn')}</button>
                  <button
                    className={btn}
                    disabled={c.local.getVideoTracks().length === 0}
                    onClick={() => void (c.sharing ? c.stopShare() : c.share())}
                  >
                    {t(c.sharing ? 'stopShare' : 'share')}
                  </button>
                  <select aria-label={t('camera')} className={btn} value={c.selected.camera} onChange={(e) => void c.startCamera(e.target.value, c.selected.mic)}>
                    <option value="">{t('camera')}</option>
                    {cameras.map((d) => <option key={d.deviceId} value={d.deviceId}>{d.label}</option>)}
                  </select>
                  <select aria-label={t('mic')} className={btn} value={c.selected.mic} onChange={(e) => void c.startCamera(c.selected.camera, e.target.value)}>
                    <option value="">{t('mic')}</option>
                    {mics.map((d) => <option key={d.deviceId} value={d.deviceId}>{d.label}</option>)}
                  </select>
                  <button
                    className="ml-auto rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white disabled:opacity-40"
                    disabled={control.isPending}
                    onClick={() => control.mutate(phase === 'waiting' ? 'start' : 'end')}
                  >
                    {t(phase === 'waiting' ? 'start' : 'end')}
                  </button>
                </>
              )}
              {c.mediaError && <p role="alert" className="text-sm text-red-600">{t('mediaError')}</p>}
              {control.isError && <p role="alert" className="text-sm text-red-600">{t('failed')}</p>}
            </div>
          )}
        </div>
        <Sidebar info={info} />
      </div>
    </section>
  );
}
