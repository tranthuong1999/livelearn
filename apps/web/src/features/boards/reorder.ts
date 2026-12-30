import type { BoardView } from '@livelearn/shared';

export type Move =
  | { kind: 'card'; id: string; columnId: string; beforeId: string | null }
  | { kind: 'column'; id: string; beforeId: string | null };

function insert<T extends { id: string }>(list: T[], item: T, beforeId: string | null) {
  const rest = list.filter((x) => x.id !== item.id);
  const at = beforeId ? rest.findIndex((x) => x.id === beforeId) : -1;
  rest.splice(at < 0 ? rest.length : at, 0, item);
  return rest;
}

/** Cùng quy tắc với server: chèn trước `beforeId`, null = cuối. */
export function reorder(board: BoardView, move: Move): BoardView {
  if (move.beforeId === move.id) return board;
  if (move.kind === 'column') {
    const column = board.columns.find((c) => c.id === move.id);
    return column ? { ...board, columns: insert(board.columns, column, move.beforeId) } : board;
  }
  const card = board.cards.find((c) => c.id === move.id);
  if (!card) return board;
  // Giữ nguyên object của card không đổi cột để React.memo bỏ qua.
  const moved = card.columnId === move.columnId ? card : { ...card, columnId: move.columnId };
  return { ...board, cards: insert(board.cards, moved, move.beforeId) };
}
