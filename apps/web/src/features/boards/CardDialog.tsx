'use client';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import type { BoardView, CardView } from '@livelearn/shared';
import type { Action } from './api';

interface Props {
  board: BoardView;
  card: CardView;
  canEdit: boolean;
  run: (a: Action) => void;
  onClose: () => void;
}

const input = 'rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-50';

export function CardDialog({ board, card, canEdit, run, onClose }: Props) {
  const t = useTranslations('board');
  const ref = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState(card.title);
  const [description, setDescription] = useState(card.description);
  const [assigneeId, setAssignee] = useState(card.assigneeId ?? '');
  // Chọn cột ở đây là cách di chuyển card bằng bàn phím / màn hình cảm ứng.
  const [columnId, setColumn] = useState(card.columnId);
  useEffect(() => ref.current?.showModal(), []);

  const save = () => {
    run({ path: `/cards/${card.id}`, method: 'PATCH', body: { title, description, assigneeId: assigneeId || null } });
    if (columnId !== card.columnId) {
      run({
        path: `/cards/${card.id}/move`,
        method: 'POST',
        body: { columnId, beforeId: null },
        move: { kind: 'card', id: card.id, columnId, beforeId: null },
      });
    }
    onClose();
  };

  return (
    <dialog ref={ref} onClose={onClose} className="m-auto w-96 rounded-xl p-4 shadow-xl backdrop:bg-black/40">
      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <input required maxLength={200} aria-label={t('cardTitle')} className={input} disabled={!canEdit} value={title} onChange={(e) => setTitle(e.target.value)} />
        <textarea rows={4} maxLength={5000} aria-label={t('description')} placeholder={t('description')} className={input} disabled={!canEdit} value={description} onChange={(e) => setDescription(e.target.value)} />
        <label className="flex flex-col text-sm">
          {t('assignee')}
          <select className={input} disabled={!canEdit} value={assigneeId} onChange={(e) => setAssignee(e.target.value)}>
            <option value="">{t('nobody')}</option>
            {board.members.map((m) => <option key={m.id} value={m.id}>{m.displayName}</option>)}
          </select>
        </label>
        <label className="flex flex-col text-sm">
          {t('column')}
          <select className={input} disabled={!canEdit} value={columnId} onChange={(e) => setColumn(e.target.value)}>
            {board.columns.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        </label>
        <div className="mt-2 flex gap-2">
          {canEdit && (
            <button type="button" className="text-red-600" onClick={() => { run({ path: `/cards/${card.id}`, method: 'DELETE' }); onClose(); }}>
              {t('delete')}
            </button>
          )}
          <button type="button" className="ml-auto px-3 py-2" onClick={onClose}>{t('close')}</button>
          {canEdit && <button className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white">{t('save')}</button>}
        </div>
      </form>
    </dialog>
  );
}
