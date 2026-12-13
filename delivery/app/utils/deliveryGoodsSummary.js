/**
 * Denormalized `goods` / `number` on deliveries for list views (driver app, legacy APIs).
 */
function summaryFromNamedLines(lines) {
  const names = [];
  let totalQty = 0;

  for (const line of lines || []) {
    const qty = Number(line.quantity) || 0;
    totalQty += qty;
    const name = String(line.name || "").trim();
    if (name) names.push(name);
  }

  return {
    goods: names.length > 0 ? names.join(", ") : "",
    number: totalQty > 0 ? String(totalQty) : "",
  };
}

function enrichDeliveryPlain(plain) {
  if (!plain || typeof plain !== "object") return plain;

  const items = Array.isArray(plain.items) ? plain.items : [];

  if (items.length > 0) {
    const sum = summaryFromNamedLines(
      items.map((it) => ({
        name: it.good?.name,
        quantity: it.quantity,
      })),
    );
    if (sum.goods) plain.goods = sum.goods;
    if (sum.number) plain.number = sum.number;
  }

  return plain;
}

function deliveriesToPlainWithGoodsSummary(rows) {
  return (rows || []).map((row) =>
    enrichDeliveryPlain(row.get ? row.get({ plain: true }) : row),
  );
}

module.exports = {
  summaryFromNamedLines,
  enrichDeliveryPlain,
  deliveriesToPlainWithGoodsSummary,
};