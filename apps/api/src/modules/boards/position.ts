const STEP = 1024;
const MIN_GAP = 1e-6;

/**
 * Vị trí khi chèn trước `beforeId` (null = cuối) trong danh sách đã sắp xếp.
 * `renumber` = khoảng cách quá nhỏ, cần đánh số lại cả danh sách.
 */
export function placeBefore(
  list: { id: string; position: number }[],
  beforeId: string | null,
): { position: number; renumber: boolean } {
  const i = beforeId ? list.findIndex((x) => x.id === beforeId) : -1;
  if (i < 0) return { position: (list.at(-1)?.position ?? 0) + STEP, renumber: false };
  const next = list[i]!.position;
  const prev = list[i - 1]?.position ?? next - STEP * 2;
  return { position: (prev + next) / 2, renumber: next - prev < MIN_GAP };
}

export const renumbered = (i: number) => (i + 1) * STEP;
