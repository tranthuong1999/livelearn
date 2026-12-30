'use client';
import { useTranslations } from 'next-intl';
import { Video } from '@/components/ui/Video';
import { useAuthStore } from '@/stores/auth';
import { useCallStore } from './store';

const btn = 'rounded-full px-4 py-2 font-semibold';

export function CallOverlay() {
  const t = useTranslations('call');
  const me = useAuthStore((s) => s.user?.id);
  const s = useCallStore();
  if (s.phase === 'idle' && !s.error) return null;
  const peerName = s.call ? (s.call.caller.id === me ? s.call.callee : s.call.caller).displayName : '';

  return (
    <div role="dialog" aria-label={t('title')} className="fixed right-4 bottom-4 z-50 w-80 rounded-xl bg-slate-900 p-4 text-white shadow-2xl">
      <p className="font-semibold">{peerName}</p>
      <p className="mb-2 text-sm text-slate-300">{s.phase !== 'idle' && t(`phase.${s.phase}`)}</p>
      {s.error && <p role="alert" className="mb-2 text-sm text-amber-300">{t(`error.${s.error}`)}</p>}
      {s.phase === 'connected' && (
        <Video stream={s.remote} data-testid="remote-video" className="mb-2 aspect-video w-full rounded bg-black" />
      )}
      {s.local && <Video stream={s.local} muted className="mb-2 ml-auto w-24 rounded bg-black" />}
      <div className="flex flex-wrap gap-2">
        {s.phase === 'ringing' && (
          <button className={`${btn} bg-emerald-600`} onClick={() => void s.accept()}>{t('accept')}</button>
        )}
        {s.phase === 'connected' && (
          <>
            <button className={`${btn} bg-slate-700`} onClick={() => s.toggle('audio')}>{t(s.micOn ? 'micOff' : 'micOn')}</button>
            <button className={`${btn} bg-slate-700`} onClick={() => s.toggle('video')}>{t(s.camOn ? 'camOff' : 'camOn')}</button>
          </>
        )}
        {['outgoing', 'ringing', 'connected'].includes(s.phase) ? (
          <button className={`${btn} bg-red-600`} onClick={() => void s.hangUp()}>
            {t(s.phase === 'ringing' ? 'reject' : 'hangUp')}
          </button>
        ) : (
          <button className={`${btn} bg-slate-700`} onClick={() => s.reset()}>{t('close')}</button>
        )}
      </div>
    </div>
  );
}
