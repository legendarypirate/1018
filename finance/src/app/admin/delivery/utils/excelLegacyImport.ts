import type { ExcelImportDelivery } from '../excelImportUtils';

const EXCEL_HEADER_ALIASES: Record<string, string> = {
  merchantname: 'merchantName',
  дэлгүүр: 'merchantName',
  phone: 'phone',
  утас: 'phone',
  address: 'address',
  хаяг: 'address',
  district: 'district',
  дүүрэг: 'district',
  dist_id: 'district',
  distid: 'district',
  price: 'price',
  үнэ: 'price',
  comment: 'comment',
  тайлбар: 'comment',
  goods: 'goods',
  бараа: 'goods',
  number: 'number',
  тоо: 'number',
};

function normalizeExcelHeader(key: string) {
  return String(key || '')
    .trim()
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[\s_-]+/g, '');
}

export function normalizeExcelRow(row: Record<string, unknown>) {
  const mapped: Record<string, unknown> = {};
  Object.entries(row || {}).forEach(([key, value]) => {
    const field = EXCEL_HEADER_ALIASES[normalizeExcelHeader(key)];
    if (field) mapped[field] = value;
  });

  return {
    merchantName: String(mapped.merchantName || '').trim(),
    phone: String(mapped.phone || '').trim(),
    address: String(mapped.address || '').trim(),
    district: String(mapped.district || '').trim(),
    price: parseFloat(String(mapped.price)) || 0,
    comment: String(mapped.comment || '').trim(),
    goods: String(mapped.goods || '').trim(),
    number: String(mapped.number || '').trim(),
  };
}

export function legacyRowsToGrouped(
  formatted: ReturnType<typeof normalizeExcelRow>[],
): ExcelImportDelivery[] {
  return formatted.map((row) => ({
    merchantName: row.merchantName,
    phone: row.phone,
    address: row.address,
    price: row.price,
    comment: row.comment,
    district: row.district,
    items:
      row.goods && row.number
        ? [{ goodName: row.goods, quantity: parseInt(row.number, 10) || 0 }].filter(
            (it) => it.goodName && it.quantity > 0,
          )
        : [],
  }));
}

export function aoaToHeaderRows(aoa: unknown[][]): Record<string, unknown>[] {
  if (aoa.length < 2) return [];
  const headers = aoa[0].map((h) => String(h ?? '').trim());
  return aoa.slice(1).map((row) => {
    const obj: Record<string, unknown> = {};
    headers.forEach((h, i) => {
      if (h) obj[h] = row[i] ?? '';
    });
    return obj;
  });
}