'use client';
import { useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';
import { useCallback, useMemo, useState } from 'react';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import type { BoardView, CardView } from '@livelearn/shared';
import { QueryState } from '@/components/ui/QueryState';
import { useBoard, useBoardAction } from '@/features/boards/api';
import dynamic from 'next/dynamic';
import { Column } from '@/features/boards/Column';
import { Members } from '@/features/boards/Members';
import type { Move } from '@/features/boards/reorder';

const CardDialog = dynamic(() => import('@/features/boards/CardDialog').then((m) => m.CardDialog), { ssr: false });

function Board({ board }: { board: BoardView }) {
  const t = useTranslations('board');
  const { mutate, isError } = useBoardAction(board.id);
  const canEdit = board.role !== 'viewer';
  const [openId, setOpen] = useState<string | null>(null);
  const [newColumn, setNewColumn] = useState('');

  // Handler ổn định (useCallback) để Column/Card đã memo không render lại khi kéo thả.
  const onMove = useCallback(
    (move: Move) => {
      if (move.id === move.beforeId) return;
      mutate({
        path: `/${move.kind}s/${move.id}/move`,
        method: 'POST',
        body: move.kind === 'card' ? { columnId: move.columnId, beforeId: move.beforeId } : { beforeId: move.beforeId },
        move,
      });
    },
    [mutate],
  );
  const onAdd = useCallback(
    (columnId: string, title: string) => mutate({ path: '/cards', method: 'POST', body: { columnId, title } }),
    [mutate],
  );
  const onDelete = useCallback(
    (columnId: string) => mutate({ path: `/columns/${columnId}`, method: 'DELETE' }),
    [mutate],
  );
  const byColumn = useMemo(() => {
    const map = new Map<string, CardView[]>(board.columns.map((c) => [c.id, []]));
    board.cards.forEach((c) => map.get(c.columnId)?.push(c));
    return map;
  }, [board.columns, board.cards]);
  const names = useMemo(() => new Map(board.members.map((m) => [m.id, m.displayName])), [board.members]);
  const open = board.cards.find((c) => c.id === openId);

  return (
    <section className="flex h-[calc(100dvh-6rem)] flex-col gap-3 md:h-[calc(100dvh-4rem)]">
      <h1 className="text-2xl font-bold">{board.title}</h1>
      <Members board={board} run={mutate} />
      {isError && <p role="alert" className="text-red-600">{t('failed')}</p>}
      <div className="flex min-h-0 flex-1 items-stretch gap-3 overflow-x-auto">
        {board.columns.map((column) => (
          <Column key={column.id} column={column} cards={byColumn.get(column.id)!} names={names} canEdit={canEdit} onMove={onMove} onOpen={setOpen} onAdd={onAdd} onDelete={onDelete} />
        ))}
        {canEdit && (
          <form
            className="w-56 shrink-0"
            onSubmit={(e) => {
              e.preventDefault();
              if (!newColumn.trim()) return;
              mutate({ path: '/columns', method: 'POST', body: { title: newColumn } });
              setNewColumn('');
            }}
          >
            <input className="w-full rounded-lg border border-dashed border-slate-400 bg-white px-3 py-2" aria-label={t('addColumn')} placeholder={t('addColumn')} maxLength={60} value={newColumn} onChange={(e) => setNewColumn(e.target.value)} />
          </form>
        )}
      </div>
      {open && <CardDialog board={board} card={open} canEdit={canEdit} run={mutate} onClose={() => setOpen(null)} />}
    </section>
  );
}

export default function Page() {
  const { id } = useParams<{ id: string }>();
  const q = useBoard(id);
  return (
    <DndProvider backend={HTML5Backend}>
      <QueryState query={q}>{() => <Board board={q.data!.board} />}</QueryState>
    </DndProvider>
  );
}
