import type { Delivery, Item, ProductItem } from '../types/delivery';

export function productItemsToSummary(items: ProductItem[]) {
  return {
    goods: items.map((i) => i.productName).join(', '),
    number: String(items.reduce((sum, i) => sum + i.quantity, 0)),
  };
}

export function itemsToProductLines(items: Item[]): ProductItem[] {
  return items
    .filter((it) => it.good_id != null)
    .map((it) => ({
      productId: String(it.good_id),
      productName: it.good?.name ?? `#${it.good_id}`,
      quantity: it.quantity,
      price: 0,
    }));
}

/** Legacy deliveries only have `goods` + `number` columns (shown in table, not in delivery_items). */
export function legacyGoodsProductLine(record: Delivery): ProductItem[] {
  const goods = (record.goods ?? '').trim();
  if (!goods || goods === '—' || goods.toLowerCase() === 'no goods') return [];
  const qty = parseInt(String(record.number ?? ''), 10);
  return [
    {
      productId: '',
      productName: goods,
      quantity: Number.isFinite(qty) && qty > 0 ? qty : 1,
      price: 0,
    },
  ];
}

export function resolveEditLineItems(record: Delivery, expanded?: Item[] | null): ProductItem[] {
  if (record.items?.length) {
    const fromRecord = itemsToProductLines(record.items);
    if (fromRecord.length) return fromRecord;
  }
  if (expanded?.length) {
    const fromExpanded = itemsToProductLines(expanded);
    if (fromExpanded.length) return fromExpanded;
  }
  return legacyGoodsProductLine(record);
}