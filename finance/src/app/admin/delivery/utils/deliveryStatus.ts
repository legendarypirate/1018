/** Шинэ, хуваарилсан, хүргэсэн — “Аваагүй бараа” / Бараа авсан бусад бүх төлөв. */
export const EXCLUDED_PENDING_GOODS_RETURN_STATUS_IDS = [1, 2, 3] as const;

export function isPendingGoodsReturnStatus(status: number | string): boolean {
  const id = Number(status);
  if (!Number.isFinite(id)) return false;
  return !(EXCLUDED_PENDING_GOODS_RETURN_STATUS_IDS as readonly number[]).includes(id);
}

/** @deprecated Prefer isPendingGoodsReturnStatus; kept for list-building when needed */
export function resolveGoodsNotReturnedStatusIds(
  statusList: { id: number; status: string }[],
): number[] {
  if (statusList.length > 0) {
    return statusList.map((s) => s.id).filter((id) => isPendingGoodsReturnStatus(id));
  }
  return [];
}