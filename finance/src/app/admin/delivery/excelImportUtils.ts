export interface ExcelImportItem {
  goodName: string;
  quantity: number;
}

export interface ExcelImportDelivery {
  merchantName: string;
  phone: string;
  address: string;
  price: number;
  comment: string;
  district: string;
  items: ExcelImportItem[];
}

type ColKey =
  | 'merchant'
  | 'district'
  | 'address'
  | 'phone'
  | 'good'
  | 'qty'
  | 'price'
  | 'comment';

const HEADER_TO_COL: Record<string, ColKey> = {
  дэлгүүр: 'merchant',
  merchantname: 'merchant',
  merchant: 'merchant',
  дүүрэг: 'district',
  district: 'district',
  distid: 'district',
  хаяг: 'address',
  address: 'address',
  утас: 'phone',
  phone: 'phone',
  бараа: 'good',
  goods: 'good',
  тоо: 'qty',
  number: 'qty',
  qty: 'qty',
  үнэ: 'price',
  price: 'price',
  тайлбар: 'comment',
  comment: 'comment',
};

/** Дэлгүүр, Дүүрэг, Хаяг, Утас, Үнэ, Бараа, Тоо, Тайлбар */
const DISTRICT_EXPORT_COL: Record<ColKey, number> = {
  merchant: 0,
  district: 1,
  address: 2,
  phone: 3,
  price: 4,
  good: 5,
  qty: 6,
  comment: 7,
};

/** Legacy 7-column layout (no district) */
const LEGACY_COL: Record<ColKey, number> = {
  merchant: 0,
  address: 1,
  phone: 2,
  good: 3,
  qty: 4,
  price: 5,
  comment: 6,
  district: -1,
};

function normalizeHeaderKey(key: string): string {
  return String(key || '')
    .trim()
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[\s_-]+/g, '');
}

export function buildColumnMapFromHeader(firstRow: unknown[]): Partial<Record<ColKey, number>> | null {
  const map: Partial<Record<ColKey, number>> = {};
  firstRow.forEach((cell, index) => {
    const field = HEADER_TO_COL[normalizeHeaderKey(String(cell ?? ''))];
    if (field && map[field] === undefined) {
      map[field] = index;
    }
  });
  if (!map.merchant || map.good === undefined || map.qty === undefined) return null;
  return map;
}

/** Avoid mapping утас as бараа when header parse fails (Google Sheets / merged exports). */
export function resolveColumnMap(headerRow: unknown[] | null): Partial<Record<ColKey, number>> {
  if (headerRow && detectExportStyleHeader(headerRow)) {
    const fromHeader = buildColumnMapFromHeader(headerRow);
    if (fromHeader) return fromHeader;

    const labels = headerRow.map((c) => normalizeHeaderKey(String(c ?? '')));
    if (labels.includes('дүүрэг') || headerRow.filter((c) => String(c ?? '').trim()).length >= 7) {
      return DISTRICT_EXPORT_COL;
    }
  }

  if (headerRow && headerRow.length >= 8) {
    return DISTRICT_EXPORT_COL;
  }

  return LEGACY_COL;
}

function cellAt(row: unknown[], colMap: Partial<Record<ColKey, number>>, key: ColKey): string {
  const idx = colMap[key];
  if (idx === undefined || idx < 0) return '';
  return String(row[idx] ?? '').trim();
}

function parseQuantity(raw: unknown): number {
  const n = parseInt(String(raw ?? '').trim(), 10);
  return Number.isFinite(n) ? n : NaN;
}

function qtyFromRow(row: unknown[], colMap: Partial<Record<ColKey, number>>): number {
  const idx = colMap.qty;
  if (idx === undefined) return NaN;
  return parseQuantity(row[idx]);
}

function priceFromRow(row: unknown[], colMap: Partial<Record<ColKey, number>>): number {
  const idx = colMap.price;
  if (idx === undefined) return NaN;
  const n = parseFloat(String(row[idx] ?? '').trim());
  return Number.isFinite(n) ? n : NaN;
}

/** True when this row begins a new delivery (distinct from current). Handles merged cells repeating the same утас/хаяг. */
export function isNewDeliveryBlock(
  current: ExcelImportDelivery | null,
  merchant: string,
  phone: string,
  address: string,
): boolean {
  const hasIdentity = Boolean(merchant || phone || address);
  if (!hasIdentity) return false;
  if (!current) return true;

  const samePhone = !phone || !current.phone || phone === current.phone;
  const sameAddress = !address || !current.address || address === current.address;
  const sameMerchant =
    !merchant || !current.merchantName || merchant === current.merchantName;

  if (samePhone && sameAddress && sameMerchant) return false;

  if (phone && current.phone && phone !== current.phone) return true;
  if (address && current.address && address !== current.address) return true;
  if (merchant && current.merchantName && merchant !== current.merchantName) return true;

  return true;
}

/** Multi-item rows grouped by дэлгүүр / утас / хаяг; columns resolved from header or legacy layout */
export function groupExportStyleRows(
  rows: unknown[][],
  colMapInput?: Partial<Record<ColKey, number>> | null,
): ExcelImportDelivery[] {
  const colMap = colMapInput ?? LEGACY_COL;
  const deliveries: ExcelImportDelivery[] = [];
  let current: ExcelImportDelivery | null = null;

  for (const row of rows) {
    if (!row || !row.some((c) => String(c ?? '').trim() !== '')) continue;

    const merchant = cellAt(row, colMap, 'merchant');
    const district = cellAt(row, colMap, 'district');
    const address = cellAt(row, colMap, 'address');
    const phone = cellAt(row, colMap, 'phone');
    const goodName = cellAt(row, colMap, 'good');
    const qty = qtyFromRow(row, colMap);
    const priceVal = priceFromRow(row, colMap);
    const comment = cellAt(row, colMap, 'comment');

    const startsNewDelivery = isNewDeliveryBlock(current, merchant, phone, address);

    if (startsNewDelivery) {
      if (current) deliveries.push(current);
      current = {
        merchantName: merchant,
        address,
        phone,
        price: Number.isFinite(priceVal) ? priceVal : 0,
        comment,
        district,
        items: [],
      };
    }

    if (!current) continue;

    if (merchant && !current.merchantName) current.merchantName = merchant;
    if (phone && !current.phone) current.phone = phone;
    if (address && !current.address) current.address = address;
    if (district && !current.district) current.district = district;
    if (Number.isFinite(priceVal)) current.price = priceVal;
    if (comment && !current.comment) current.comment = comment;

    if (goodName && Number.isFinite(qty) && qty > 0) {
      current.items.push({ goodName, quantity: qty });
    }
  }

  if (current) deliveries.push(current);

  return deliveries.filter((d) => d.merchantName && d.phone && d.address);
}

export function detectExportStyleHeader(firstRow: unknown[]): boolean {
  const joined = firstRow.map((c) => String(c ?? '').toLowerCase()).join('|');
  return joined.includes('дэлгүүр') && joined.includes('бараа') && joined.includes('утас');
}

export function sheetRowsToImportDeliveries(aoa: unknown[][]): ExcelImportDelivery[] {
  if (aoa.length === 0) return [];
  const hasHeader = detectExportStyleHeader(aoa[0]);
  const colMap = resolveColumnMap(hasHeader ? aoa[0] : null);
  const dataRows = hasHeader ? aoa.slice(1) : aoa;

  if (!hasHeader && dataRows[0] && (dataRows[0].length ?? 0) >= 8) {
    return groupExportStyleRows(dataRows, DISTRICT_EXPORT_COL);
  }

  return groupExportStyleRows(dataRows, colMap);
}