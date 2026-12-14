export function defaultMerchantId(merchants: { id: number; username: string }[]): number | '' {
  if (!merchants.length) return '';
  const shop = merchants.find((m) => m.username === '1018');
  return shop?.id ?? merchants[0].id;
}