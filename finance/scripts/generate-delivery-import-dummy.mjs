/**
 * Generates sample + template delivery import workbooks (ExcelJS).
 * Run: node scripts/generate-delivery-import-dummy.mjs
 *
 * No status column — all imports are created as Шинэ (status 1) on the server.
 */
import ExcelJS from 'exceljs';
import path from 'path';
import { fileURLToPath } from 'url';
import { DISTRICT_OPTIONS, districtListValidationFormula } from './excelImportDistricts.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, '../public');

const MERCHANT = process.env.IMPORT_MERCHANT || '1018';

const HEADERS = [
  'Дэлгүүр',
  'Дүүрэг',
  'Хаяг',
  'Утас',
  'Үнэ',
  'Бараа',
  'Тоо',
  'Тайлбар',
];

/** Columns merged for multi-item deliveries (A–E delivery fields + H comment) */
const MERGE_COLS = [1, 2, 3, 4, 5, 8];

const SAMPLE_DELIVERIES = [
  {
    merchant: MERCHANT,
    district: 'Баянзүрх',
    address: 'СБД 1-р хороо, 12-р байр',
    phone: '99110001',
    price: 15000,
    comment: 'Хоёр бараатай хүргэлт (1)',
    items: [
      { good: 'TEST_IMPORT_ALPHA', qty: 2 },
      { good: 'TEST_IMPORT_BETA', qty: 1 },
    ],
  },
  {
    merchant: MERCHANT,
    district: 'Хан-Уул',
    address: 'ХУ 3-р хороо, 45',
    phone: '99110002',
    price: 8000,
    comment: 'Нэг бараатай',
    items: [{ good: 'TEST_IMPORT_ALPHA', qty: 1 }],
  },
  {
    merchant: MERCHANT,
    district: 'Сүхбаатар',
    address: 'ЧД 5-р хороо',
    phone: '99110003',
    price: 22000,
    comment: 'Гурван бараатай хүргэлт',
    items: [
      { good: 'TEST_IMPORT_GAMMA', qty: 3 },
      { good: 'TEST_IMPORT_ALPHA', qty: 1 },
      { good: 'TEST_IMPORT_BETA', qty: 2 },
    ],
  },
  {
    merchant: MERCHANT,
    district: 'Орон нутаг',
    address: 'Дархан хот, 3-р баг',
    phone: '99110004',
    price: 5000,
    comment: 'Дүүрэг: орон нутаг',
    items: [{ good: 'TEST_IMPORT_BETA', qty: 1 }],
  },
];

function applyDistrictDropdown(sheet, fromRow = 2, toRow = 500) {
  sheet.dataValidations.add(`B${fromRow}:B${toRow}`, {
    type: 'list',
    allowBlank: true,
    formulae: [districtListValidationFormula()],
    showErrorMessage: true,
    errorTitle: 'Дүүрэг',
    error: `Жагсаалтаас сонгоно уу: ${DISTRICT_OPTIONS.join(', ')}`,
  });
}

function styleHeaderRow(excelRow) {
  excelRow.font = { bold: true };
  excelRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFE8F4FC' },
  };
}

function setColumnWidths(sheet) {
  sheet.columns = [
    { width: 12 },
    { width: 16 },
    { width: 28 },
    { width: 12 },
    { width: 10 },
    { width: 22 },
    { width: 8 },
    { width: 32 },
  ];
}

/** @param {import('exceljs').Worksheet} sheet */
function appendDeliveriesWithMerges(sheet, deliveries) {
  let rowIndex = 2;

  for (const d of deliveries) {
    const startRow = rowIndex;

    d.items.forEach((item, i) => {
      if (i === 0) {
        sheet.addRow([
          d.merchant,
          d.district,
          d.address,
          d.phone,
          d.price,
          item.good,
          item.qty,
          d.comment,
        ]);
      } else {
        sheet.addRow(['', '', '', '', '', item.good, item.qty, '']);
      }
      rowIndex += 1;
    });

    const endRow = rowIndex - 1;
    if (d.items.length > 1) {
      for (const col of MERGE_COLS) {
        sheet.mergeCells(startRow, col, endRow, col);
      }
      const master = sheet.getRow(startRow);
      master.getCell(1).value = d.merchant;
      master.getCell(2).value = d.district;
      master.getCell(3).value = d.address;
      master.getCell(4).value = d.phone;
      master.getCell(5).value = d.price;
      master.getCell(8).value = d.comment;
    }
  }

  return rowIndex - 1;
}

async function buildWorkbook(deliveries, sheetName) {
  const wb = new ExcelJS.Workbook();
  wb.creator = '1018 finance';
  const sheet = wb.addWorksheet(sheetName);
  const headerRow = sheet.addRow(HEADERS);
  styleHeaderRow(headerRow);
  const lastRow = appendDeliveriesWithMerges(sheet, deliveries);
  setColumnWidths(sheet);
  applyDistrictDropdown(sheet, 2, Math.max(lastRow + 50, 200));

  const districtsSheet = wb.addWorksheet('districts', { state: 'hidden' });
  DISTRICT_OPTIONS.forEach((name, i) => {
    districtsSheet.getCell(i + 1, 1).value = name;
  });

  const readme = wb.addWorksheet('заавар');
  readme.addRow(['Хүргэлт Excel импорт']);
  readme.addRow(['']);
  readme.addRow(['Дэлгүүр = merchant username (жишээ: 1018)']);
  readme.addRow(['Дүүрэг = dropdown (Орон нутаг орсон)']);
  readme.addRow(['Төлөв багана байхгүй — бүх импорт Шинэ (status 1) болно']);
  readme.addRow(['Олон бараа: A–E, H багануудыг merge хийж болно']);
  readme.addRow([`Дүүрэг: ${DISTRICT_OPTIONS.join(', ')}`]);

  return wb;
}

const dummyPath = path.join(publicDir, 'delivery_import_dummy_multi.xlsx');
const templatePath = path.join(publicDir, 'delivery_import_template.xlsx');

const templateDelivery = [
  {
    merchant: MERCHANT,
    district: 'Баянзүрх',
    address: 'Хаяг энд',
    phone: '99119999',
    price: 0,
    comment: '',
    items: [{ good: 'БАРААНЫ_НЭР', qty: 1 }],
  },
];

await (await buildWorkbook(SAMPLE_DELIVERIES, 'Импорт')).xlsx.writeFile(dummyPath);
await (await buildWorkbook(templateDelivery, 'Импорт')).xlsx.writeFile(templatePath);

console.log('Wrote', dummyPath);
console.log('Wrote', templatePath);