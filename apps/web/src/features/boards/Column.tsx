'use client';
import { useTranslations } from 'next-intl';
import { memo, useState } from 'react';
import { useDrag, useDrop } from 'react-dnd';
import type { CardView, ColumnView } from '@livelearn/shared';
import type { Move } from './reorder';

interface CardProps {
  card: CardView;
  canEdit: boolean;
  assignee: string | undefined;
  onMove: (move: Move) => void;
  onOpen: (id: string) => void;
}

const Card = memo(function Card({ card, canEdit, assignee, onMove, onOpen }: CardProps) {
  const [{ dragging }, drag] = useDrag(
    () => ({ type: 'card', item: { id: card.id }, canDrag: canEdit, collect: (m) => ({ dragging: m.isDragging() }) }),
    [card.id, canEdit],
  );
  const [{ over }, drop] = useDrop(
    () => ({
      accept: 'card',
      drop: (item: { id: string }) => onMove({ kind: 'card', id: item.id, columnId: card.columnId, beforeId: card.id }),
      collect: (m) => ({ over: m.isOver() }),
    }),
    [card.id, card.columnId, onMove],
  );
  return (
    <li
      ref={(node) => {
        drag(drop(node));
      }}
      className={`rounded-lg bg-white shadow-sm ${dragging ? 'opacity-40' : ''} ${over ? 'border-t-4 border-indigo-500' : ''}`}
    >
      <button className="w-full p-2 text-left text-sm" onClick={() => onOpen(card.id)}>
        {card.title}
        {assignee && <span className="mt-1 block text-xs text-indigo-600">@{assignee}</span>}
      </button>
    </li>
  );
});

interface ColumnProps {
  column: ColumnView;
  cards: CardView[];
  names: Map<string, string>;
  canEdit: boolean;
  onMove: (move: Move) => void;
  onOpen: (id: string) => void;
  onAdd: (columnId: string, title: string) => void;
  onDelete: (columnId: string) => void;
}

const sameItems = (a: CardView[], b: CardView[]) => a.length === b.length && a.every((x, i) => x === b[i]);

export const Column = memo(
  function Column({ column, cards, names, canEdit, onMove, onOpen, onAdd, onDelete }: ColumnProps) {
    const t = useTranslations('board');
    const [title, setTitle] = useState('');
    const [, drag] = useDrag(() => ({ type: 'column', item: { id: column.id }, canDrag: canEdit }), [column.id, canEdit]);
    const [{ over }, drop] = useDrop(
      () => ({
        accept: ['card', 'column'],
        drop: (item: { id: string }, monitor) => {
          // Thả lên một card thì card đó đã xử lý.
          if (monitor.didDrop()) return;
          if (monitor.getItemType() === 'column') onMove({ kind: 'column', id: item.id, beforeId: column.id });
          else onMove({ kind: 'card', id: item.id, columnId: column.id, beforeId: null });
        },
        collect: (m) => ({ over: m.isOver() }),
      }),
      [column.id, onMove],
    );
    return (
      <section
        ref={(node) => {
          drop(node);
        }}
        aria-label={column.title}
        className={`flex max-h-full w-64 shrink-0 flex-col gap-2 rounded-xl p-2 ${over ? 'bg-indigo-100' : 'bg-slate-200'}`}
      >
        <header
          ref={(node) => {
            drag(node);
          }}
          className={`flex items-center px-1 ${canEdit ? 'cursor-grab' : ''}`}
        >
          <h2 className="flex-1 font-semibold">{column.title}</h2>
          {canEdit && (
            <button aria-label={t('deleteColumn')} className="text-slate-500" onClick={() => window.confirm(t('confirmColumn', { name: column.title })) && onDelete(column.id)}>✕</button>
          )}
        </header>
        <ul className="flex flex-1 flex-col gap-2 overflow-y-auto">
          {cards.map((c) => (
            <Card key={c.id} card={c} canEdit={canEdit} assignee={c.assigneeId ? names.get(c.assigneeId) : undefined} onMove={onMove} onOpen={onOpen} />
          ))}
        </ul>
        {canEdit && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!title.trim()) return;
              onAdd(column.id, title);
              setTitle('');
            }}
          >
            <input className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm" aria-label={`${t('addCard')} ${column.title}`} placeholder={t('addCard')} maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
          </form>
        )}
      </section>
    );
  },
  (a, b) =>
    a.column === b.column && a.canEdit === b.canEdit && a.names === b.names && a.onMove === b.onMove && sameItems(a.cards, b.cards),
);
