export interface GoodImportRow {
  name: string;
  price: number;
  stock: number;
}

type ColKey = 'name' | 'price' | 'stock';

const HEADER_TO_COL: Record<string, ColKey> = {
  бараанынэр: 'name',
  name: 'name',
  goodname: 'name',
  goods: 'name',
  бараа: 'name',
  үнэ: 'price',
  price: 'price',
  үлдэгдэл: 'stock',
  stock: 'stock',
  тоо: 'stock',
  qty: 'stock',
  quantity: 'stock',
};

function normalizeHeaderKey(key: string): string {
  return String(key || '')
    .trim()
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[\s_-]+/g, '');
}

function buildColumnMapFromHeader(firstRow: unknown[]): Partial<Record<ColKey, number>> | null {
  const map: Partial<Record<ColKey, number>> = {};
  firstRow.forEach((cell, index) => {
    const col = HEADER_TO_COL[normalizeHeaderKey(String(cell ?? ''))];
    if (col != null && map[col] == null) map[col] = index;
  });
  if (map.name == null || map.price == null || map.stock == null) return null;
  return map;
}

function parseNumber(value: unknown): number | null {
  if (value == null || value === '') return null;
  if (typeof value === 'number' && !Number.isNaN(value)) return value;
  const s = String(value).replace(/,/g, '').trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isNaN(n) ? null : n;
}

function cellAt(row: unknown[], col: number | undefined): unknown {
  if (col == null || col < 0) return '';
  return row[col] ?? '';
}

/** Parse first worksheet rows: Барааны нэр, Үнэ, Үлдэгдэл (or English headers). */
export function sheetRowsToGoodImports(aoa: unknown[][]): { rows: GoodImportRow[]; errors: string[] } {
  const errors: string[] = [];
  if (!aoa.length) {
    return { rows: [], errors: ['Файл хоосон байна'] };
  }

  const colMap = buildColumnMapFromHeader(aoa[0]);
  const dataStart = colMap ? 1 : 0;

  const nameCol = colMap?.name ?? 0;
  const priceCol = colMap?.price ?? 1;
  const stockCol = colMap?.stock ?? 2;

  const rows: GoodImportRow[] = [];

  for (let i = dataStart; i < aoa.length; i++) {
    const row = aoa[i];
    if (!row || !row.length) continue;

    const excelRow = i + 1;
    const name = normalizeGoodName(cellAt(row, nameCol));
    const priceRaw = cellAt(row, priceCol);
    const stockRaw = cellAt(row, stockCol);

    if (!name && priceRaw === '' && stockRaw === '') continue;
    if (!name) {
      errors.push(`${excelRow}-р мөр: Барааны нэр хоосон`);
      continue;
    }

    const price = parseNumber(priceRaw);
    if (price == null || price < 0) {
      errors.push(`${excelRow}-р мөр (“${name}”): Үнэ буруу`);
      continue;
    }

    const stock = parseNumber(stockRaw);
    if (stock == null || stock < 0 || !Number.isInteger(stock)) {
      errors.push(`${excelRow}-р мөр (“${name}”): Үлдэгдэл буруу (бүхэл тоо)`);
      continue;
    }

    rows.push({ name, price, stock });
  }

  return { rows, errors };
}

export function normalizeGoodName(name: unknown): string {
  return String(name ?? '').trim();
}

/** Duplicate names within the file (case-insensitive). */
export function findDuplicateNamesInFile(rows: GoodImportRow[]): string[] {
  const seen = new Map<string, string>();
  const dups = new Set<string>();
  for (const row of rows) {
    const key = row.name.toLowerCase();
    const prev = seen.get(key);
    if (prev) {
      dups.add(prev);
      dups.add(row.name);
    } else {
      seen.set(key, row.name);
    }
  }
  return [...dups];
}