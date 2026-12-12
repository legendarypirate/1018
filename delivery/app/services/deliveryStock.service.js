const db = require("../models");
const Good = db.goods;

/** Delivery statuses whose goods are still reserved in the in-delivery bucket. */
const ACTIVE_DELIVERY_STATUSES = [1, 2, 6];

/** Price below this (₮) is treated as zero — auto-mark paid when delivered. */
const AUTO_PAID_PRICE_THRESHOLD = 10;

function shouldAutoMarkPaid(price) {
  const p = Number(price);
  return Number.isFinite(p) && p < AUTO_PAID_PRICE_THRESHOLD;
}

/** Delivered or cancelled — goods stock already settled for delete-restore. */
const TERMINAL_DELIVERY_STATUSES = [3, 4];

/** Cancelled or visited address — return goods to warehouse stock. */
const RESTORE_STOCK_STATUSES = [4, 5];

/**
 * Persist a stock movement with after-balances for later audit.
 */
async function recordGoodHistory(
  {
    goodId,
    type,
    amount,
    deliveryId = null,
    userId = null,
    comment = null,
    stockAfter = null,
    inDeliveryAfter = null,
    deliveredAfter = null,
    deliveryStatus = null,
  },
  transaction
) {
  await db.good_histories.create(
    {
      good_id: goodId,
      type,
      amount,
      delivery_id: deliveryId,
      user_id: userId,
      comment,
      stock_after: stockAfter,
      in_delivery_after: inDeliveryAfter,
      delivered_after: deliveredAfter,
      delivery_status: deliveryStatus,
    },
    { transaction }
  );
}

/**
 * Return goods to warehouse stock.
 * - From delivered (3): delivered → stock
 * - From active (1/2/6…): in_delivery → stock
 */
async function restoreItemsToStock(
  items,
  delivery,
  transaction,
  historyComment,
  deliveryStatusOverride = null,
  previousStatus = null
) {
  const prev =
    previousStatus != null
      ? Number(previousStatus)
      : Number(delivery.status);
  const fromDelivered = prev === 3;

  for (const item of items) {
    if (!item.good_id) continue;
    const good = await Good.findByPk(item.good_id, { transaction });
    if (!good) continue;

    const qty = Number(item.quantity) || 0;
    if (qty <= 0) continue;

    const currentStock = Number(good.stock) || 0;
    const currentInDelivery = Number(good.in_delivery) || 0;
    const currentDelivered = Number(good.delivered) || 0;

    let stockAfter = currentStock + qty;
    let inDeliveryAfter = currentInDelivery;
    let deliveredAfter = currentDelivered;

    if (fromDelivered) {
      // Was counted as delivered — move back to warehouse
      deliveredAfter = Math.max(0, currentDelivered - qty);
    } else {
      // Still in transit bucket
      inDeliveryAfter = Math.max(0, currentInDelivery - qty);
    }

    await good.update(
      {
        stock: stockAfter,
        in_delivery: inDeliveryAfter,
        delivered: deliveredAfter,
      },
      { transaction }
    );

    await recordGoodHistory(
      {
        goodId: item.good_id,
        type: 4,
        amount: qty,
        deliveryId: delivery.id,
        comment: fromDelivered
          ? `${historyComment} (хүргэгдсэнээс агуулах руу)`
          : historyComment,
        stockAfter,
        inDeliveryAfter,
        deliveredAfter,
        deliveryStatus:
          deliveryStatusOverride != null
            ? Number(deliveryStatusOverride)
            : Number(delivery.status),
      },
      transaction
    );
  }
}

/**
 * Move goods to delivered.
 * - Normal path (from status 1/2/6…): in_delivery → delivered
 * - After cancel/visit (4/5): stock was restored, so stock → delivered
 */
async function markItemsAsDelivered(
  items,
  delivery,
  transaction,
  options = {}
) {
  const previousStatus = Number(
    options.previousStatus != null
      ? options.previousStatus
      : delivery.status
  );
  const fromWarehouse = RESTORE_STOCK_STATUSES.includes(previousStatus);
  const historyComment = fromWarehouse
    ? `Цуцлагдсан/хаягаар очсон хүргэлтийг хүргэсэн (Delivery ID: ${delivery.delivery_id})`
    : `Хүргэлт амжилттай (Delivery ID: ${delivery.delivery_id})`;

  for (const item of items) {
    if (!item.good_id) continue;
    const good = await Good.findByPk(item.good_id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!good) continue;

    const qty = Number(item.quantity) || 0;
    if (qty <= 0) continue;

    const currentStock = Number(good.stock) || 0;
    const currentInDelivery = Number(good.in_delivery) || 0;
    const currentDelivered = Number(good.delivered) || 0;

    let stockAfter = currentStock;
    let inDeliveryAfter = currentInDelivery;
    const deliveredAfter = currentDelivered + qty;

    if (fromWarehouse) {
      // Cancelled (4) / visited (5) already restored goods to warehouse.
      // Re-delivering must take them from stock — refuse if warehouse is short.
      if (currentStock < qty) {
        const deliveryLabel = delivery.delivery_id || delivery.id;
        const err = new Error(
          `"${good.name}" - Агуулахын үлдэгдэл хүрэлцэхгүй (Үлдэгдэл: ${currentStock}, Хүсэлт: ${qty}) (ID: ${deliveryLabel})`
        );
        err.statusCode = 400;
        throw err;
      }
      stockAfter = currentStock - qty;
    } else {
      // Still counted in in_delivery
      inDeliveryAfter = Math.max(0, currentInDelivery - qty);
    }

    await good.update(
      {
        stock: stockAfter,
        in_delivery: inDeliveryAfter,
        delivered: deliveredAfter,
      },
      { transaction }
    );

    await recordGoodHistory(
      {
        goodId: item.good_id,
        type: 5,
        amount: qty,
        deliveryId: delivery.id,
        comment: historyComment,
        stockAfter,
        inDeliveryAfter,
        deliveredAfter,
        deliveryStatus: 3,
      },
      transaction
    );
  }
}

/**
 * Should return goods to warehouse when moving to cancel (4) or visit (5).
 * Allows 3→4 / 3→5 (from delivered). Skips if already restored (4/5).
 */
function shouldRestoreToStock(newStatus, previousStatus) {
  const newStatusInt = Number(newStatus);
  const previousStatusInt = Number(previousStatus);

  if (!RESTORE_STOCK_STATUSES.includes(newStatusInt)) return false;
  if (previousStatusInt === newStatusInt) return false;
  // Already cancelled / visited — stock already in warehouse
  if (RESTORE_STOCK_STATUSES.includes(previousStatusInt)) return false;
  // From delivered (3) or active (1/2/6…) → restore
  return true;
}

function shouldMarkAsDelivered(newStatus, previousStatus) {
  return Number(newStatus) === 3 && Number(previousStatus) !== 3;
}

/**
 * Goods were returned to warehouse (cancel / visit). Re-entering active transit
 * (new / allocated / postponed) must reserve stock again.
 */
function shouldReserveFromWarehouse(previousStatus, newStatus) {
  const prev = Number(previousStatus);
  const to = Number(newStatus);
  if (!ACTIVE_DELIVERY_STATUSES.includes(to)) return false;
  return RESTORE_STOCK_STATUSES.includes(prev);
}

/**
 * Move goods from warehouse stock into the in-delivery bucket (type 3).
 */
async function reserveItemsFromWarehouse(
  items,
  delivery,
  transaction,
  historyComment,
  deliveryStatus = 2
) {
  for (const item of items) {
    if (!item.good_id) continue;
    const good = await Good.findByPk(item.good_id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!good) continue;

    const qty = Number(item.quantity) || 0;
    if (qty <= 0) continue;

    const currentStock = Number(good.stock) || 0;
    if (currentStock < qty) {
      const err = new Error(
        `"${good.name}" - Агуулахын үлдэгдэл хүрэлцэхгүй (Үлдэгдэл: ${currentStock}, Хүсэлт: ${qty})`
      );
      err.statusCode = 400;
      throw err;
    }

    const stockAfter = currentStock - qty;
    const inDeliveryAfter = (Number(good.in_delivery) || 0) + qty;
    const deliveredAfter = Number(good.delivered) || 0;

    await good.update(
      {
        stock: stockAfter,
        in_delivery: inDeliveryAfter,
      },
      { transaction }
    );

    await recordGoodHistory(
      {
        goodId: item.good_id,
        type: 3,
        amount: qty,
        deliveryId: delivery.id,
        comment: historyComment,
        stockAfter,
        inDeliveryAfter,
        deliveredAfter,
        deliveryStatus: Number(deliveryStatus),
      },
      transaction
    );
  }
}

/**
 * Apply a quantity delta from admin item add/edit/delete onto warehouse buckets.
 * delta > 0 takes from stock; delta < 0 returns to stock when returnToWare.
 * Respects delivery status so delivered/cancelled counts are not mixed up.
 */
async function applyDeliveryItemStockDelta({
  goodId,
  delivery,
  delta,
  returnToWare = true,
  transaction,
  historyComment,
}) {
  const qty = Math.abs(Number(delta) || 0);
  if (!goodId || qty <= 0) return;

  const good = await Good.findByPk(goodId, {
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  if (!good) return;

  const status = Number(delivery?.status);
  const isActive = ACTIVE_DELIVERY_STATUSES.includes(status);
  const isDelivered = status === 3;
  const isRestored = RESTORE_STOCK_STATUSES.includes(status);

  let stockAfter = Number(good.stock) || 0;
  let inDeliveryAfter = Number(good.in_delivery) || 0;
  let deliveredAfter = Number(good.delivered) || 0;
  let historyType = 3;

  if (delta > 0) {
    if (stockAfter < qty) {
      const err = new Error(
        `"${good.name}" - Агуулахын үлдэгдэл хүрэлцэхгүй (Үлдэгдэл: ${stockAfter}, Хүсэлт: ${qty})`
      );
      err.statusCode = 400;
      throw err;
    }
    stockAfter -= qty;
    if (isDelivered) {
      deliveredAfter += qty;
    } else if (isActive || !isRestored) {
      inDeliveryAfter += qty;
    }
    historyType = 3;
  } else {
    historyType = 4;
    if (isDelivered) {
      deliveredAfter = Math.max(0, deliveredAfter - qty);
      if (returnToWare) stockAfter += qty;
    } else if (isRestored) {
      // Cancelled/visited already returned goods to warehouse.
      // Returning again would double-count; keeping with driver takes them out.
      if (!returnToWare) {
        stockAfter = Math.max(0, stockAfter - qty);
      }
    } else {
      inDeliveryAfter = Math.max(0, inDeliveryAfter - qty);
      if (returnToWare) stockAfter += qty;
    }
  }

  await good.update(
    {
      stock: stockAfter,
      in_delivery: inDeliveryAfter,
      delivered: deliveredAfter,
    },
    { transaction }
  );

  await recordGoodHistory(
    {
      goodId,
      type: historyType,
      amount: qty,
      deliveryId: delivery.id,
      comment: historyComment,
      stockAfter,
      inDeliveryAfter,
      deliveredAfter,
      deliveryStatus: status,
    },
    transaction
  );
}

/** Only restore warehouse stock on delete when goods are still in in_delivery. */
function shouldRestoreOnDelete(deliveryStatus) {
  return ![3, 4, 5].includes(Number(deliveryStatus));
}

/** Driver apps cannot mark a cancelled delivery as delivered. */
function getDriverStatusTransitionError(fromStatus, toStatus) {
  const from = Number(fromStatus);
  const to = Number(toStatus);
  if (from === 4 && to === 3) {
    return "Цуцалсан хүргэлтийг хүргэсэн болгохыг зөвхөн админ хийнэ";
  }
  return null;
}

/**
 * Admin status transition rules.
 * Returns Mongolian error message or null if allowed.
 */
function getAdminStatusTransitionError(fromStatus, toStatus) {
  const from = Number(fromStatus);
  const to = Number(toStatus);
  if (Number.isNaN(from) || Number.isNaN(to) || from === to) return null;

  // Delivered / cancelled cannot go back to new
  if ([3, 4].includes(from) && to === 1) {
    return "Хүргэсэн эсвэл цуцалсан хүргэлт шинэ рүү хуваарилалт хийж болохгүй";
  }

  // New must be allocated (2) before delivered / cancelled
  if (from === 1 && to === 3) {
    return "Шинэ хүргэлтийг шууд Хүргэсэн (3) болгох боломжгүй. Эхлээд жолоочид (2) хуваарилна.";
  }
  if (from === 1 && to === 4) {
    return "Шинэ хүргэлтийг шууд Цуцлагдсан (4) болгох боломжгүй. Эхлээд жолоочид (2) хуваарилна.";
  }

  return null;
}

module.exports = {
  ACTIVE_DELIVERY_STATUSES,
  AUTO_PAID_PRICE_THRESHOLD,
  shouldAutoMarkPaid,
  TERMINAL_DELIVERY_STATUSES,
  RESTORE_STOCK_STATUSES,
  recordGoodHistory,
  restoreItemsToStock,
  markItemsAsDelivered,
  shouldRestoreToStock,
  shouldMarkAsDelivered,
  shouldReserveFromWarehouse,
  reserveItemsFromWarehouse,
  applyDeliveryItemStockDelta,
  shouldRestoreOnDelete,
  getDriverStatusTransitionError,
  getAdminStatusTransitionError,
};
