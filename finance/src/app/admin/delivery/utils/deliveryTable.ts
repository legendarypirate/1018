import type { Delivery, DeliveryTableRow, Item } from '../types/delivery';

export function buildDeliveryTableRows(
  deliveryData: Delivery[],
  expandedItems: Record<number, Item[] | null>,
): DeliveryTableRow[] {
  const rows: DeliveryTableRow[] = [];
  for (const delivery of deliveryData) {
    const items =
      delivery.items && delivery.items.length > 0
        ? delivery.items
        : expandedItems[delivery.id] || [];
    if (items.length === 0) {
      rows.push({
        key: `${delivery.id}-0`,
        delivery,
        itemIndex: 0,
        itemCount: 1,
      });
    } else {
      items.forEach((item, itemIndex) => {
        rows.push({
          key: `${delivery.id}-${itemIndex}`,
          delivery,
          item,
          itemIndex,
          itemCount: items.length,
        });
      });
    }
  }
  return rows;
}