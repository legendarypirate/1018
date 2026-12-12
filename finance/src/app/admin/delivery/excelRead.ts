function cellPlainValue(value: import('exceljs').CellValue): string | number | boolean | Date | '' {
  if (value == null) return '';
  if (typeof value === 'object' && 'text' in value && value.text != null) {
    return String(value.text);
  }
  if (typeof value === 'object' && 'result' in value && value.result != null) {
    return value.result as string | number | boolean | Date;
  }
  if (value instanceof Date) return value;
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  return String(value);
}

const SKIP_SHEETS = new Set(['districts', 'readme', 'заавар']);

function readWorksheetCell(
  worksheet: import('exceljs').Worksheet,
  row: number,
  col: number,
): unknown {
  const cell = worksheet.getCell(row, col);
  const source = cell.isMerged && cell.master ? cell.master : cell;
  return cellPlainValue(source.value);
}

export async function readXlsxFirstSheetAoa(file: File): Promise<unknown[][]> {
  const { default: ExcelJS } = await import('exceljs');
  const buffer = await file.arrayBuffer();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const worksheet =
    workbook.worksheets.find((ws) => !SKIP_SHEETS.has(ws.name.toLowerCase())) ?? workbook.worksheets[0];

  if (!worksheet) return [];

  let maxRow = 0;
  let maxCol = 9;
  worksheet.eachRow({ includeEmpty: true }, (row, rowNumber) => {
    maxRow = Math.max(maxRow, rowNumber);
    maxCol = Math.max(maxCol, row.cellCount || 0);
  });
  maxCol = Math.max(maxCol, 12);

  const aoa: unknown[][] = [];
  for (let r = 1; r <= maxRow; r++) {
    const arr: unknown[] = [];
    for (let c = 1; c <= maxCol; c++) {
      arr.push(readWorksheetCell(worksheet, r, c));
    }
    while (arr.length > 0 && String(arr[arr.length - 1] ?? '').trim() === '') {
      arr.pop();
    }
    if (arr.some((v) => String(v ?? '').trim() !== '')) {
      aoa.push(arr);
    }
  }

  return aoa;
}