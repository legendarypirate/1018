import * as XLSX from 'xlsx';
import { districtAddress, districtLabel } from './district';
import { escapeHtml, formatDeliveryLineItemsForExport } from './exportFormat';
import { fetchItemsMapForPrint } from '../services/delivery.api';
import type { Delivery } from '../types/delivery';

export async function printSelectedDeliveries(
  deliveryData: Delivery[],
  selectedRowKeys: number[],
): Promise<void> {
  const selectedIds = selectedRowKeys.map((id) => Number(id));
  const itemsByDeliveryId = await fetchItemsMapForPrint(selectedIds);

  const selectedRows = deliveryData.filter((item) => selectedRowKeys.includes(item.id));

  const rowsWithItems = selectedRows.map((row) => ({
    ...row,
    items: itemsByDeliveryId[row.id] || [],
  }));

  const uniqueDrivers = [...new Set(rowsWithItems.map((row) => row.driver?.username).filter(Boolean))].join(
    ', ',
  );

  const printWindow = window.open('', '_blank');
  if (!printWindow) return;

  printWindow.document.write('<html><head><title>Print</title>');
  printWindow.document.write(`
    <style>
      body { font-family: Arial, sans-serif; margin: 0; padding: 20px; }
      .header { text-align: center; margin-bottom: 20px; border-bottom: 2px solid #333; padding-bottom: 10px; }
      table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 9px; }
      th, td { border: 1px solid #ccc; padding: 4px 6px; text-align: left; }
      th { background-color: #f5f5f5; font-weight: bold; }
      .items-cell { max-width: 200px; white-space: normal; vertical-align: top; line-height: 1.35; }
      .qty-cell { vertical-align: top; text-align: center; line-height: 1.35; min-width: 36px; }
      @page { size: A4 portrait; margin: 10mm; }
    </style>
  `);
  printWindow.document.write('</head><body>');

  printWindow.document.write(`
    <div class="header" style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 20px;">
      <div style="flex: 1;"></div>
      ${
        uniqueDrivers
          ? `<div style="flex: 1; text-align: right;">
        <div style="font-weight: bold; font-size: 14px; margin-bottom: 5px;">Жолооч:</div>
        <div style="font-size: 13px;">${uniqueDrivers}</div>
      </div>`
          : ''
      }
    </div>
  `);

  printWindow.document.write(`
    <table>
      <thead>
        <tr>
          <th>Дэлгүүр</th>
          <th>Хаяг</th>
          <th>Утас</th>
          <th>Үнэ</th>
          <th>Бараа</th>
          <th>Тоо</th>
          <th>Тайлбар</th>
        </tr>
      </thead>
      <tbody>
  `);

  rowsWithItems.forEach((row) => {
    const { goodsHtml, qtyHtml } = formatDeliveryLineItemsForExport(row.items, row.goods, row.number);
    printWindow.document.write(`
      <tr>
        <td>${escapeHtml(row.merchant?.username ?? '—')}</td>
        <td>${escapeHtml(districtAddress(row))}</td>
        <td>${escapeHtml(String(row.phone ?? '—'))}</td>
        <td>${escapeHtml(String(row.price?.toLocaleString() ?? '0'))}₮</td>
        <td class="items-cell">${goodsHtml}</td>
        <td class="qty-cell">${qtyHtml}</td>
        <td>${escapeHtml(row.comment ?? '—')}</td>
      </tr>
    `);
  });

  printWindow.document.write('</tbody></table>');
  printWindow.document.write(`
    <div style="margin-top: 20px; text-align: right; font-size: 10px;">
      Нийт: ${rowsWithItems.length} хүргэлт
    </div>
  `);
  printWindow.document.write('</body></html>');
  printWindow.document.close();
  printWindow.print();
}

export async function exportSelectedDeliveriesToExcel(
  deliveryData: Delivery[],
  selectedRowKeys: number[],
): Promise<void> {
  const selectedRows = deliveryData.filter((item) => selectedRowKeys.includes(item.id));
  const itemsByDeliveryId = await fetchItemsMapForPrint(selectedRows.map((r) => r.id));

  const excelData = selectedRows.map((row) => {
    const { goodsText, qtyText } = formatDeliveryLineItemsForExport(
      itemsByDeliveryId[row.id],
      row.goods,
      row.number,
    );
    return {
      Дэлгүүр: row.merchant?.username ?? '-',
      Дүүрэг: districtLabel(row),
      Хаяг: row.address,
      Утас: row.phone,
      Үнэ: row.price,
      Бараа: goodsText,
      Тоо: qtyText,
      Тайлбар: row.comment ?? '-',
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(excelData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Selected Deliveries');
  XLSX.writeFile(workbook, 'selected_deliveries.xlsx');
}