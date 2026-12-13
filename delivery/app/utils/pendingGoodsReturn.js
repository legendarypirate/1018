const deliveryStock = require("../services/deliveryStock.service");

/** Status labels that mean physical goods should return to warehouse. */
const PENDING_GOODS_RETURN_LABEL = /^(цуцалсан|буцаасан)$/iu;

async function pendingGoodsReturnStatusIds(db) {
  const rows = await db.statuses.findAll({
    attributes: ["id", "status"],
    raw: true,
  });

  const fromNames = rows
    .filter((r) =>
      PENDING_GOODS_RETURN_LABEL.test(String(r.status || "").trim()),
    )
    .map((r) => Number(r.id))
    .filter((id) => Number.isFinite(id));

  if (fromNames.length > 0) {
    return [...new Set(fromNames)];
  }

  return [...deliveryStock.RESTORE_STOCK_STATUSES];
}

module.exports = {
  pendingGoodsReturnStatusIds,
  PENDING_GOODS_RETURN_LABEL,
};