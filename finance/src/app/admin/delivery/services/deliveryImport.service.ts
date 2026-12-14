import { sheetRowsToImportDeliveries, type ExcelImportDelivery } from '../excelImportUtils';
import { readXlsxFirstSheetAoa } from '../excelRead';
import {
  aoaToHeaderRows,
  legacyRowsToGrouped,
  normalizeExcelRow,
} from '../utils/excelLegacyImport';
import { deliveryApiBase, getApiAuthHeaders } from './delivery.api';

export type DeliveryImportResult =
  | { ok: true; inserted: number }
  | { ok: false; kind: 'empty' }
  | { ok: false; kind: 'errors'; message?: string; errors: string[]; missingGoodNames: string[] }
  | { ok: false; kind: 'failed'; message: string };

export async function importDeliveriesFromExcelFile(file: File): Promise<DeliveryImportResult> {
  const aoa = await readXlsxFirstSheetAoa(file);
  let grouped: ExcelImportDelivery[] = sheetRowsToImportDeliveries(aoa);

  if (grouped.length === 0) {
    const formatted = aoaToHeaderRows(aoa)
      .map((row) => normalizeExcelRow(row))
      .filter((row) => row.merchantName && row.merchantName.trim() !== '');
    grouped = legacyRowsToGrouped(formatted);
  }

  if (grouped.length === 0) {
    return { ok: false, kind: 'empty' };
  }

  const response = await fetch(`${deliveryApiBase()}/api/delivery/import`, {
    method: 'POST',
    headers: getApiAuthHeaders(),
    body: JSON.stringify({ deliveries: grouped }),
  });

  const result = await response.json();
  if (!response.ok || !result.success) {
    const errors: string[] = Array.isArray(result.errors) ? result.errors : [];
    const missingGoods: string[] = Array.isArray(result.missingGoodNames)
      ? result.missingGoodNames
      : errors
          .map((line) => {
            const m = String(line).match(/Бараа олдсонгүй — "([^"]+)"/);
            return m ? m[1] : null;
          })
          .filter((n): n is string => Boolean(n));
    const uniqueMissing = [...new Set(missingGoods)];

    if (errors.length > 0) {
      return {
        ok: false,
        kind: 'errors',
        message: result.message,
        errors,
        missingGoodNames: uniqueMissing,
      };
    }
    return { ok: false, kind: 'failed', message: result.message || 'Импорт амжилтгүй' };
  }

  return { ok: true, inserted: result.inserted ?? grouped.length };
}