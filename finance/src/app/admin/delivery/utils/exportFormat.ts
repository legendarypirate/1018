import type { Item } from '../types/delivery';

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** One delivery row; бараа/тоо cells stack line items with newlines (print + Excel). */
export function formatDeliveryLineItemsForExport(
  items: Item[] | undefined,
  legacyGoods?: string | null,
  legacyNumber?: string | number | null,
) {
  if (items && items.length > 0) {
    const names = items.map((item) => item.good?.name?.trim() || '—');
    const qtys = items.map((item) => String(item.quantity ?? '—'));
    return {
      goodsText: names.join('\n'),
      qtyText: qtys.join('\n'),
      goodsHtml: names.map(escapeHtml).join('<br/>'),
      qtyHtml: qtys.map(escapeHtml).join('<br/>'),
    };
  }
  const g = legacyGoods?.toString().trim();
  const n =
    legacyNumber !== null && legacyNumber !== undefined && legacyNumber !== ''
      ? String(legacyNumber)
      : '';
  if (g) {
    return {
      goodsText: g,
      qtyText: n || '—',
      goodsHtml: escapeHtml(g),
      qtyHtml: escapeHtml(n || '—'),
    };
  }
  return { goodsText: '—', qtyText: '—', goodsHtml: '—', qtyHtml: '—' };
}