/** Шинэ (1), хуваарилсан (2), хүргэсэн (3) — бусад бүх төлөв “Аваагүй бараа” жагсаалтад орно. */
const EXCLUDED_PENDING_GOODS_RETURN_STATUS_IDS = [1, 2, 3];

function isPendingGoodsReturnStatus(statusId) {
  const id = Number(statusId);
  if (!Number.isFinite(id)) return false;
  return !EXCLUDED_PENDING_GOODS_RETURN_STATUS_IDS.includes(id);
}

async function pendingGoodsReturnStatusIds(db) {
  const rows = await db.statuses.findAll({
    attributes: ["id"],
    raw: true,
  });

  const ids = rows
    .map((r) => Number(r.id))
    .filter((id) => Number.isFinite(id) && isPendingGoodsReturnStatus(id));

  if (ids.length > 0) {
    return [...new Set(ids)];
  }

  return [];
}

module.exports = {
  EXCLUDED_PENDING_GOODS_RETURN_STATUS_IDS,
  isPendingGoodsReturnStatus,
  pendingGoodsReturnStatusIds,
};