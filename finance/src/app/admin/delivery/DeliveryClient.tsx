'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { toast } from 'sonner';
import dayjs from 'dayjs';
import { Plus, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { AdminInput } from '@/components/admin';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  tableCardClass,
  CreateButton,
  EditButton,
  ExportButton,
  HistoryButton,
  ImportButton,
  MCheckbox,
  MInput,
  MSelect,
  MSearchableSelect,
  MFilters,
  type FilterField,
  MTable,
  TableFooter,
  Tabs,
  MTableBody,
  MTableCell,
  MTableHead,
  MTableHeader,
  MTableRow,
  ViewButton,
} from '@/components/custom';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { AdminDrawer } from '@/components/admin';
import isSameOrAfter from 'dayjs/plugin/isSameOrAfter';
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore';
import * as XLSX from 'xlsx';
import { useSearchParams } from 'next/navigation';
import { sheetRowsToImportDeliveries, type ExcelImportDelivery } from './excelImportUtils';
import { readXlsxFirstSheetAoa } from './excelRead';
dayjs.extend(isSameOrAfter);
dayjs.extend(isSameOrBefore);

interface Good {
  name: string;
}

interface Item {
  id: number;
  good_id: number;
  quantity: number;
  good?: Good;   // add this property to match backend data
  // add other fields if needed
}
interface DeliveryHistory {
  id: number;
  merchant_id: number;
  delivery_id: number;
  driver_id: number | null;
  status: number;
  createdAt: string;
  updatedAt: string;
  driver: {
    id: number;
    username: string;
    phone: string;
  } | null;
  status_name: {
    id: number;
    status: string;
    color: string;
  };
}
interface DeliveryTableRow {
  key: string;
  delivery: Delivery;
  item?: Item;
  itemIndex: number;
  itemCount: number;
}

function mergedRowSpan(record: DeliveryTableRow) {
  return record.itemIndex === 0 ? record.itemCount : 0;
}

function productItemsToSummary(items: ProductItem[]) {
  return {
    goods: items.map((i) => i.productName).join(', '),
    number: String(items.reduce((sum, i) => sum + i.quantity, 0)),
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** One delivery row; бараа/тоо cells stack line items with newlines (print + Excel). */
function formatDeliveryLineItemsForExport(
  items: Item[] | undefined,
  legacyGoods?: string | null,
  legacyNumber?: string | number | null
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

interface Delivery {
  id: number;
  merchant_id?: number;
  phone: string;
  address: string;
  status: number | string; // This is still the numeric or string status
  price: number;
  comment: string;
  goods: string;
  number: string;
  image: string | null; // Changed from image_url to image

  driver_comment: string;
  driver: {
    username: string;
  };
  createdAt: string;
  delivered_at?: string | null;
  merchant: {
    username: string;
  };
  status_name: {
    status: string;
    color: string;
  };
  items?: Item[];
  is_paid: boolean;
  is_rural: boolean;
  is_good_back?: boolean;
  dist_id?: number | null;
}

const DISTRICT_NAMES: Record<number, string> = {
  1: 'Баянзүрх',
  2: 'Хан-Уул',
  3: 'Сүхбаатар',
  4: 'Чингэлтэй',
  5: 'Сонгинохайрхан',
  6: 'Баянгол',
  7: 'Орон нутаг',
};

function districtLabel(record: { dist_id?: number | null; is_rural?: boolean }): string {
  const id = Number(record.dist_id);
  if (DISTRICT_NAMES[id]) return DISTRICT_NAMES[id];
  return 'Орон нутаг';
}

function districtAddress(record: Delivery): string {
  const name = districtLabel(record);
  const address = String(record.address || '').trim();
  return address ? `${name} · ${address}` : name;
}

function defaultMerchantId(merchants: { id: number; username: string }[]): number | '' {
  if (!merchants.length) return '';
  const shop = merchants.find((m) => m.username === '1018');
  return shop?.id ?? merchants[0].id;
}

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

function normalizeExcelRow(row: any) {
  const mapped: Record<string, any> = {};
  Object.entries(row || {}).forEach(([key, value]) => {
    const field = EXCEL_HEADER_ALIASES[normalizeExcelHeader(key)];
    if (field) mapped[field] = value;
  });

  // Old 7-column files have no district column → Орон нутаг
  return {
    merchantName: String(mapped.merchantName || '').trim(),
    phone: String(mapped.phone || '').trim(),
    address: String(mapped.address || '').trim(),
    district: String(mapped.district || '').trim(),
    price: parseFloat(mapped.price) || 0,
    comment: String(mapped.comment || '').trim(),
    goods: String(mapped.goods || '').trim(),
    number: String(mapped.number || '').trim(),
  };
}

interface DeliveryStatus {
  id: number;
  status: string;
  color: string;
  createdAt?: string;
  updatedAt?: string;
}

interface ProductItem {
  productId: string;
  productName: string;
  quantity: number;
  price: number; // нэмэгдсэн
}

function itemsToProductLines(items: Item[]): ProductItem[] {
  return items
    .filter((it) => it.good_id != null)
    .map((it) => ({
      productId: String(it.good_id),
      productName: it.good?.name ?? `#${it.good_id}`,
      quantity: it.quantity,
      price: 0,
    }));
}

/** Legacy deliveries only have `goods` + `number` columns (shown in table, not in delivery_items). */
function legacyGoodsProductLine(record: Delivery): ProductItem[] {
  const goods = (record.goods ?? '').trim();
  if (!goods || goods === '—' || goods.toLowerCase() === 'no goods') return [];
  const qty = parseInt(String(record.number ?? ''), 10);
  return [
    {
      productId: '',
      productName: goods,
      quantity: Number.isFinite(qty) && qty > 0 ? qty : 1,
      price: 0,
    },
  ];
}

function resolveEditLineItems(record: Delivery, expanded?: Item[] | null): ProductItem[] {
  if (record.items?.length) {
    const fromRecord = itemsToProductLines(record.items);
    if (fromRecord.length) return fromRecord;
  }
  if (expanded?.length) {
    const fromExpanded = itemsToProductLines(expanded);
    if (fromExpanded.length) return fromExpanded;
  }
  return legacyGoodsProductLine(record);
}

type DeliveryFormFields = {
  phone: string;
  address: string;
  price: string;
  goods: string;
  number: string;
  comment: string;
  dist_id: string;
  merchantId: string;
};

/** Fallback if /api/status has not loaded yet */
const GOODS_NOT_RETURNED_STATUS_IDS_FALLBACK = [4, 5];

function resolveGoodsNotReturnedStatusIds(
  statusList: { id: number; status: string }[],
): number[] {
  const ids = statusList
    .filter((s) => /^(цуцалсан|буцаасан)$/iu.test(String(s.status || '').trim()))
    .map((s) => s.id);
  return ids.length > 0 ? ids : GOODS_NOT_RETURNED_STATUS_IDS_FALLBACK;
}

function appendDeliveryListFilters(
  url: string,
  opts: {
    isMerchant: boolean;
    merchantId?: number;
    driverFilter: number | null;
    districtFilter: number | null;
  },
): string {
  let next = url;
  if (opts.isMerchant && opts.merchantId) {
    next += `&merchant_id=${opts.merchantId}`;
  }
  if (opts.driverFilter) {
    next += `&driver_id=${opts.driverFilter}`;
  }
  if (opts.districtFilter) {
    next += `&dist_id=${opts.districtFilter}`;
  }
  return next;
}

const emptyDeliveryForm = (): DeliveryFormFields => ({
  phone: '',
  address: '',
  price: '',
  goods: '',
  number: '',
  comment: '',
  dist_id: '',
  merchantId: '',
});

export default function DeliveryPage() {
  const [selectedRowKeys, setSelectedRowKeys] = useState<number[]>([]);
  const [dateRange, setDateRange] = useState<[string, string]>(['', '']);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [createFields, setCreateFields] = useState<DeliveryFormFields>(emptyDeliveryForm);
  const [editFields, setEditFields] = useState<DeliveryFormFields>(emptyDeliveryForm);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [merchants, setMerchants] = useState<{ id: number; username: string }[]>([]);
  const [deliveryData, setDeliveryData] = useState<Delivery[]>([]);
  const [drivers, setDrivers] = useState<{ id: number; username: string }[]>([]);
  const [selectedDriverId, setSelectedDriverId] = useState<number | null>(null);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 100, total: 0 });
  const [pullFromWarehouse, setPullFromWarehouse] = useState(true);
  const [productList, setProductList] = useState<ProductItem[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [productPrice, setProductPrice] = React.useState<number>(0);
  const [refreshKey, setRefreshKey] = useState(0);
  const [goodsNotTakenFilter, setGoodsNotTakenFilter] = useState(false);
  const [goodsNotTakenCount, setGoodsNotTakenCount] = useState<number | null>(null);
  const [realdriver, setRealdriver] = useState<{ id: number; username: string }[]>([]);
const [isHistoryModal, setIsHistoryModal] = useState(false);
const [deliveryHistory, setDeliveryHistory] = useState<DeliveryHistory[]>([]);
const [historyLoading, setHistoryLoading] = useState(false);
  const [selectStatusId, setSelectedStatusId] = useState<number | null>(null);

  const [status, setStatus] = useState<{ id: number; status: string }[]>([]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [products, setProducts] = useState<{ id: string; name: string }[]>([]);
  const [permissions, setPermissions] = useState<string[]>([]);

  const userData = typeof window !== 'undefined' ? localStorage.getItem('user') : null;
  const user = userData ? JSON.parse(userData) : null;
  const isMerchant = user?.role === 2;
  const username = typeof window !== 'undefined' ? localStorage.getItem('username') : null;

  const [expandedItems, setExpandedItems] = React.useState<Record<number, Item[] | null>>({});
  const [expandedRowKeys, setExpandedRowKeys] = useState<React.Key[]>([]);
  const [importErrorModalOpen, setImportErrorModalOpen] = useState(false);
  const [importErrorList, setImportErrorList] = useState<string[]>([]);
  const [importMissingGoodNames, setImportMissingGoodNames] = useState<string[]>([]);
  const [loadingRows, setLoadingRows] = React.useState<number[]>([]);

  const [isPaid, setIsPaid] = useState(false);
  const [isRural, setIsRural] = useState(false);
  const [priceDisabled, setPriceDisabled] = useState(false);

  const [isStatusModal, setIsStatusModal] = useState(false);
  const [isDistrictModal, setIsDistrictModal] = useState(false);
  const [selectDistrictId, setSelectDistrictId] = useState<number | null>(null);
  const [selectedDelivery, setSelectedDelivery] = useState<Delivery | null>(null);
  const [isEditDrawerOpen, setIsEditDrawerOpen] = useState(false);
  const [editProductList, setEditProductList] = useState<ProductItem[]>([]);
  const [editProducts, setEditProducts] = useState<{ id: string; name: string }[]>([]);
  const [editSelectedProduct, setEditSelectedProduct] = useState<string | null>(null);
  const [editQuantity, setEditQuantity] = useState(1);

// Add image modal state
  const [isImageModalVisible, setIsImageModalVisible] = useState(false);
  const [selectedImageUrl, setSelectedImageUrl] = useState<string>('');


  // Add to your existing state variables
const [districts, setDistricts] = useState([
  { id: 1, name: 'Баянзүрх' },
  { id: 2, name: 'Хан-Уул' },
  { id: 3, name: 'Сүхбаатар' },
  { id: 4, name: 'Чингэлтэй' },
  { id: 5, name: 'Сонгинохайрхан' },
  { id: 6, name: 'Баянгол' },
  { id: 7, name: 'Орон нутаг' },
]);

const [selectedDistrict, setSelectedDistrict] = useState<number | null>(null);
const [districtFilter, setDistrictFilter] = useState<number | null>(null);

  const loadEditWarehouseProducts = async (merchantId: number) => {
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/good?merchant_id=${merchantId}`,
      );
      const json = await res.json();
      if (json.success) {
        setEditProducts(
          json.data.map((item: { id: number; name: string }) => ({
            id: item.id.toString(),
            name: item.name,
          })),
        );
      } else {
        setEditProducts([]);
      }
    } catch {
      setEditProducts([]);
    }
  };

  const handleEditClick = async (record: Delivery) => {
    setSelectedDelivery(record);
    setEditFields({
      phone: record.phone,
      address: record.address,
      price: String(record.price),
      goods: record.goods,
      number: record.number,
      comment: record.comment || '',
      dist_id: String(record.dist_id ?? (record.is_rural ? 7 : '')),
      merchantId: record.merchant_id ? String(record.merchant_id) : '',
    });

    let lineItems = resolveEditLineItems(record, expandedItems[record.id]);
    if (lineItems.length === 0) {
      try {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/delivery/${record.id}/items`,
        );
        const json = await res.json();
        if (json.success && Array.isArray(json.data) && json.data.length > 0) {
          lineItems = itemsToProductLines(json.data as Item[]);
        }
      } catch {
        /* items fetch is best-effort */
      }
    }
    if (lineItems.length === 0) {
      lineItems = legacyGoodsProductLine(record);
    }
    setEditProductList(lineItems);
    setEditSelectedProduct(null);
    setEditQuantity(1);

    const merchantIdForGoods =
      record.merchant_id ??
      merchants.find((m) => m.username === record.merchant?.username)?.id ??
      defaultMerchantId(merchants);
    if (merchantIdForGoods) {
      void loadEditWarehouseProducts(Number(merchantIdForGoods));
    } else {
      setEditProducts([]);
    }

    setIsEditDrawerOpen(true);
  };

 const handleViewImage = (imageUrl: string) => {
    setSelectedImageUrl(imageUrl);
    setIsImageModalVisible(true);
  };

  const handleCloseImageModal = () => {
    setIsImageModalVisible(false);
    setSelectedImageUrl('');
  };


  const handleEditAddProduct = () => {
    if (!editSelectedProduct || editQuantity < 1) {
      toast.warning('Бараа болон тоо оруулна уу');
      return;
    }
    const productObj = editProducts.find((p) => String(p.id) === String(editSelectedProduct));
    if (!productObj) {
      toast.error('Сонгосон бараа олдсонгүй!');
      return;
    }
    setEditProductList((prev) => [
      ...prev,
      {
        productId: productObj.id,
        productName: productObj.name,
        quantity: editQuantity,
        price: 0,
      },
    ]);
    setEditSelectedProduct(null);
    setEditQuantity(1);
  };

  const handleEditDeleteProduct = (index: number) => {
    setEditProductList((prev) => prev.filter((_, i) => i !== index));
  };

  const handleEdit = async () => {
    try {
      if (!editFields.phone.trim()) {
        toast.error('Утасны дугаар оруулна уу');
        return;
      }
      const distId = Number(editFields.dist_id);
      if (!distId) {
        toast.error('Дүүрэг сонгоно уу');
        return;
      }

      const summary =
        editProductList.length > 0 ? productItemsToSummary(editProductList) : null;

      const updateData = {
        phone: editFields.phone.trim(),
        address: editFields.address,
        price: Number(editFields.price),
        goods: summary?.goods ?? editFields.goods,
        number: summary?.number ?? editFields.number,
        comment: editFields.comment,
        dist_id: distId,
        is_rural: distId === 7,
        items: editProductList
          .filter((item) => {
            const id = Number(item.productId);
            return Number.isFinite(id) && id > 0;
          })
          .map((item) => ({
            good_id: Number(item.productId),
            quantity: item.quantity,
          })),
      };

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/delivery/${selectedDelivery?.id}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updateData),
        },
      );

      const result = await response.json();

      if (response.ok && result.success) {
        setIsEditDrawerOpen(false);
        setEditProductList([]);
        setRefreshKey((prev) => prev + 1);
        toast.success('Хүргэлт амжилттай шинэчлэгдлээ');
      } else {
        const detail =
          Array.isArray(result.errors) && result.errors.length
            ? result.errors.join('; ')
            : result.message;
        toast.error(detail || 'Хадгалахад алдаа гарлаа');
      }
    } catch (err) {
      console.error('Validation or request failed:', err);
      toast.error('Формыг шалгаад дахин оролдоно уу');
    }
  };

  const handleCloseEditDrawer = () => {
    setIsEditDrawerOpen(false);
    setEditFields(emptyDeliveryForm());
    setEditProductList([]);
    setEditSelectedProduct(null);
    setEditQuantity(1);
  };

  const merchantId = isMerchant ? user.id : null;
  const [statusList, setStatusList] = useState<DeliveryStatus[]>([]);
  const searchParams = useSearchParams();
  const statusIdsParam = searchParams.get('status_ids') || '';
    const initialStatusIds = searchParams.get('status_ids');
  const parsedStatuses = initialStatusIds
    ? initialStatusIds.split(',').map(id => parseInt(id))
    : [];
  
  const [selectedStatuses, setSelectedStatuses] = useState<number[]>(parsedStatuses);
    const [selectedMerchantId, setSelectedMerchantId] = useState(merchantId || '');
  const [selectedDriver, setSelectedDriver] = useState(null);
  const [loading, setLoading] = useState(false);

  const [fetched, setFetched] = useState(false); // prevent re-fetch
  const [driverFilter, setDriverFilter] = useState<number | null>(null);

  const [searchFilter, setSearchFilter] = useState('');
  const [filterDraft, setFilterDraft] = useState({
    search: '',
    driverId: null as string | null,
    startDate: '',
    endDate: '',
    districtId: null as string | null,
  });
  const [listTab, setListTab] = useState('list');
  const handleIsPaidChange = (checked: boolean) => {
    setIsPaid(checked);
    setPriceDisabled(checked);
    if (checked) {
      setCreateFields((prev) => ({ ...prev, price: '0' }));
    }
  };
  
  const handleRealDriverFilterChange = (value: number | null) => {
    setDriverFilter(value);
    setPagination((prev) => ({ ...prev, current: 1 }));
  };

  const handleStatusSelection = (value: number) => {
    setSelectedStatusId(value); // Set the selected driver ID
  };
  
  const fetchDriver = async () => {
    if (fetched) return; // only fetch once
    setLoading(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/user/drivers`);
      const result = await response.json();
      if (result.success) {
        setRealdriver(result.data);
        setFetched(true);
      }
    } catch (error) {
      console.error('Failed to fetch drivers:', error);
    } finally {
      setLoading(false);
    }
  };

// Handle delivery history
const handleViewHistory = async (deliveryId: number) => {
  setHistoryLoading(true);
  try {
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/delivery/${deliveryId}/history`);
    const result = await response.json();
    
    if (result.success) {
      setDeliveryHistory(result.data);
      setIsHistoryModal(true);
    } else {
      toast.error('Failed to load delivery history');
    }
  } catch (error) {
    console.error('Error fetching delivery history:', error);
    toast.error('Error loading delivery history');
  } finally {
    setHistoryLoading(false);
  }
};
  
  const handleStatus = async () => {
    if (selectedRowKeys.length === 0) {
      alert('Please select at least one delivery.');
      return;
    }

    // Fetch drivers only when this function is called
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/status`);
      const result = await response.json();
      
      if (result.success) {
        setStatus(result.data); // Set the list of drivers
        setIsStatusModal(true); // Open the modal
      } else {
        alert('Failed to load drivers.');
      }
    } catch (error) {
      console.error('Error fetching drivers:', error);
      alert('Error fetching drivers.');
    }
  };

  const handeStatusChange = async () => {
    if (!selectStatusId) {
      alert('Please select a status!');
      return;
    }
  
    // Send the selected driver ID and the selected delivery IDs to the backend
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/delivery/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status_id: selectStatusId,
          delivery_ids: selectedRowKeys, // Pass the selected delivery IDs
        }),
      });
  
      const result = await response.json();
  
      if (result.success) {
        // Close the modal and reset the state
        setIsStatusModal(false);
        setSelectedStatusId(null);
        alert('Deliveries status changed successfully.');
  
        // Fetch updated delivery data here to refresh the table
        const updatedDeliveriesResponse = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/delivery`);
        const updatedDeliveries = await updatedDeliveriesResponse.json();
  
        if (updatedDeliveries.success) {
          // Update the state with the new deliveries data
          setDeliveryData(updatedDeliveries.data);
        } else {
          alert('Failed to fetch updated deliveries data.');
        }
      } else {
        alert('Failed to allocate deliveries.');
      }
    } catch (error) {
      console.error('Error allocating deliveries:', error);
    }
  };

  const handleDistrictChange = async () => {
    if (!selectDistrictId) {
      alert('Дүүрэг сонгоно уу');
      return;
    }

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/delivery/district`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          dist_id: selectDistrictId,
          delivery_ids: selectedRowKeys,
        }),
      });

      const result = await response.json();

      if (result.success) {
        setIsDistrictModal(false);
        setSelectDistrictId(null);
        setSelectedRowKeys([]);
        setRefreshKey((prev) => prev + 1);
        toast.success('Дүүрэг амжилттай солигдлоо');
      } else {
        alert(result.message || 'Дүүрэг солиход алдаа гарлаа');
      }
    } catch (error) {
      console.error('Error updating districts:', error);
      alert('Дүүрэг солиход алдаа гарлаа');
    }
  };
  
  async function fetchItemsMapForPrint(deliveryIds: number[]): Promise<Record<number, Item[]>> {
    const unique = [...new Set(deliveryIds)];
    if (unique.length === 0) return {};
    const results = await Promise.all(unique.map((id) => fetchItemsForDelivery(id)));
    const map: Record<number, Item[]> = {};
    unique.forEach((id, index) => {
      map[id] = results[index];
    });
    return map;
  }

  async function fetchItemsForDelivery(deliveryId: number): Promise<Item[]> {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/delivery/${deliveryId}/items`);
      if (!response.ok) {
        throw new Error(`Error fetching items: ${response.statusText}`);
      }
      const data = await response.json();
  
      // Assuming your API response format: { success: true, data: [...] }
      if (data.success && Array.isArray(data.data)) {
        return data.data;
      } else {
        throw new Error('Invalid data format received');
      }
    } catch (error) {
      console.error(error);
      return []; // Return empty array on error to avoid breaking UI
    }
  }

  // Add this handler function
const handleDistrictFilterChange = (value: number | null) => {
  setDistrictFilter(value);
  setPagination((prev) => ({ ...prev, current: 1 }));
};
  

  const effectiveMerchantId = isMerchant ? user?.id : selectedMerchantId;

  useEffect(() => {
    if (isMerchant && user?.id) {
      setSelectedMerchantId(user.id);
      setCreateFields((prev) => ({ ...prev, merchantId: String(user.id) }));
      return;
    }
    if (merchants.length > 0) return;
    (async () => {
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/user/merchant`);
        const result = await res.json();
        if (result.success && Array.isArray(result.data)) {
          setMerchants(result.data);
          const id = defaultMerchantId(result.data);
          if (id) {
            setSelectedMerchantId(id);
            setCreateFields((prev) => ({ ...prev, merchantId: String(id) }));
          }
        }
      } catch {
        /* default merchant load is best-effort on mount */
      }
    })();
  }, [isMerchant, user?.id, merchants.length]);

  React.useEffect(() => {
    if (pullFromWarehouse) {
      if (!effectiveMerchantId) return;
      (async () => {
        try {
          const res = await fetch(
            `${process.env.NEXT_PUBLIC_API_URL}/api/good?merchant_id=${effectiveMerchantId}`,
          );
          const json = await res.json();

          if (json.success) {
            const apiProducts = json.data.map((item: { id: number; name: string }) => ({
              id: item.id.toString(),
              name: item.name,
            }));
            setProducts(apiProducts);
          } else {
            toast.error('Барааг ачааллахад алдаа гарлаа');
            setProducts([]);
          }
        } catch {
          toast.error('Сүлжээний алдаа');
          setProducts([]);
        }
      })();
    } else {
      setProducts([]);
      setProductList([]);
    }
  }, [pullFromWarehouse, effectiveMerchantId]);

  useEffect(() => {
    if (!user) return;

    let cancelled = false;
    const loadCount = async () => {
      try {
        let url = `${process.env.NEXT_PUBLIC_API_URL}/api/delivery?page=1&limit=1&pending_goods_return=true`;
        url = appendDeliveryListFilters(url, {
          isMerchant,
          merchantId: user.id,
          driverFilter,
          districtFilter,
        });
        const res = await fetch(url);
        const json = await res.json();
        if (!cancelled && json.success) {
          setGoodsNotTakenCount(json.pagination?.total ?? 0);
        } else if (!cancelled) {
          setGoodsNotTakenCount(0);
        }
      } catch (error) {
        console.error('Error fetching goods-not-taken count:', error);
        if (!cancelled) setGoodsNotTakenCount(0);
      }
    };
    loadCount();
    return () => {
      cancelled = true;
    };
  }, [user, isMerchant, refreshKey, driverFilter, districtFilter]);

  const handleDelete = () => {
    const selectedDeliveries = deliveryData.filter(item => selectedRowKeys.includes(item.id));
    const nonDeletable = selectedDeliveries.filter(item => item.status !== 1);

    if (nonDeletable.length > 0) {
      toast.warning("Устгах боломжгүй хүргэлт байна.");
      return;
    }

    setDeleteDialogOpen(true);
  };

  const confirmBulkDelete = async () => {
    const keysToDelete = [...selectedRowKeys];
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/delivery/delete-multiple`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: keysToDelete }),
      });

      if (!response.ok) throw new Error("Амжилтгүй боллоо");

      toast.success("Амжилттай устгагдлаа");

      const refreshed = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/delivery`);
      const refreshedResult = await refreshed.json();
      if (refreshedResult.success) {
        setDeliveryData(refreshedResult.data);
      }

      setCreateFields(emptyDeliveryForm());
      setIsDrawerVisible(false);
      setSelectedRowKeys([]);
      setDeleteDialogOpen(false);
    } catch (error) {
      const err = error as Error;
      toast.error("Алдаа гарлаа: " + err.message);
    }
  };
  
  // Merchant Select onChange
  // const handleMerchantChange = (value: number) => {
  //   setMerchantId(value);
  //   // Reset products & selections when merchant changes
  //   setProducts([]);
  //   setSelectedProduct(null);
  //   setProductList([]);
  // };
 
  useEffect(() => {
    console.log('isMerchant:', isMerchant);

    setCreateFields((prev) => ({
      ...prev,
      merchantId: selectedMerchantId ? String(selectedMerchantId) : prev.merchantId,
    }));

    const fetchAllData = async () => {
      try {
        document.title = 'Хүргэлт';
  
        // Init user & permissions
        const storedUser = window.localStorage.getItem('user');
        const storedPermissions = window.localStorage.getItem('permissions');
  
        if (storedPermissions) setPermissions(JSON.parse(storedPermissions));
        const parsedUser = storedUser ? JSON.parse(storedUser) : null;
  
        const userIsMerchant = parsedUser?.role === 2;
        const merchantId = userIsMerchant ? parsedUser.id : null;
  
        if (userIsMerchant && merchantId) {
          setCreateFields((prev) => ({ ...prev, merchantId: String(merchantId) }));
        }
  
        // Fetch merchants only once
        if (merchants.length === 0) {
          const merchantRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/user/merchant`);
          const merchantsResult = await merchantRes.json();
          if (merchantsResult.success) {
            setMerchants(merchantsResult.data);
            if (!userIsMerchant && merchantsResult.data?.length) {
              const id = defaultMerchantId(merchantsResult.data);
              if (id) {
                setSelectedMerchantId(id);
                setCreateFields((prev) => ({ ...prev, merchantId: String(id) }));
              }
            }
          }
        }
  
        // Fetch statuses only once
        if (statusList.length === 0) {
          const statusRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/status`);
          const statusResult = await statusRes.json();
          if (statusResult.success) setStatusList(statusResult.data);
        }
  
        // Build delivery URL with filters
        let url = `${process.env.NEXT_PUBLIC_API_URL}/api/delivery?page=${pagination.current}&limit=${pagination.pageSize}`;
  
        if (userIsMerchant) {
          url += `&merchant_id=${merchantId}`;
        }

        if (districtFilter) {
        url += `&dist_id=${districtFilter}`;
        }


        if (driverFilter) {
          url += `&driver_id=${driverFilter}`;
        }


        if (searchFilter.trim()) {
          url += `&q=${encodeURIComponent(searchFilter.trim())}`;
        }

        const ignoreDates = Boolean(searchFilter.trim()) || goodsNotTakenFilter;

        if (goodsNotTakenFilter) {
          url += '&pending_goods_return=true';
        } else if (selectedStatuses.length > 0) {
          url += `&status_ids=${selectedStatuses.join(',')}`;
        }
  
        if (!ignoreDates && dateRange[0] && dateRange[1]) {
          url += `&start_date=${dateRange[0]}`;
          url += `&end_date=${dateRange[1]}`;
        }
  
        const deliveryRes = await fetch(url);
        const deliveryResult = await deliveryRes.json();
        if (deliveryResult.success) {
          setDeliveryData(deliveryResult.data);
          setPagination((prev) => ({ ...prev, total: deliveryResult.pagination.total }));
          const itemMap: Record<number, Item[]> = {};
          for (const d of deliveryResult.data as Delivery[]) {
            if (Array.isArray(d.items) && d.items.length > 0) {
              itemMap[d.id] = d.items;
            }
          }
          if (Object.keys(itemMap).length > 0) {
            setExpandedItems((prev) => ({ ...prev, ...itemMap }));
          }
        }
  
      } catch (err) {
        console.error('Error initializing or fetching data:', err);
      }
    };
  
    fetchAllData();
  }, [pagination.current, pagination.pageSize, selectedStatuses, searchFilter, dateRange, selectedMerchantId, driverFilter, districtFilter, refreshKey, statusIdsParam, goodsNotTakenFilter]);
  
  
  const deliveryTableRows = useMemo((): DeliveryTableRow[] => {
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
  }, [deliveryData, expandedItems]);

  const toggleDeliverySelection = (deliveryId: number, checked: boolean) => {
    setSelectedRowKeys((prev) =>
      checked ? Array.from(new Set([...prev, deliveryId])) : prev.filter((id) => id !== deliveryId),
    );
  };

  const showStaffColumns = !isMerchant;

  const deliveryFilterFields = useMemo((): FilterField[] => {
    const fields: FilterField[] = [
      {
        key: 'search',
        label: 'Хайлт',
        type: 'text',
        placeholder: 'Дүүрэг, бараа, утас, хаяг…',
        className: 'w-[min(100%,14rem)] shrink-0 sm:w-72',
      },
      { key: 'startDate', label: 'Эхлэх огноо', type: 'ymd-date', placeholder: 'yyyy.mm.dd' },
      { key: 'endDate', label: 'Дуусах огноо', type: 'ymd-date', placeholder: 'yyyy.mm.dd' },
    ];
    if (showStaffColumns) {
      fields.splice(1, 0, {
        key: 'districtId',
        label: 'Дүүрэг',
        type: 'select',
        searchable: true,
        options: districts.map((d) => ({ value: String(d.id), label: d.name })),
      });
      fields.splice(2, 0, {
        key: 'driverId',
        label: 'Жолооч',
        type: 'select',
        searchable: true,
        options: realdriver.map((d) => ({
          value: String(d.id),
          label: d.username || `#${d.id}`,
        })),
      });
    }
    return fields;
  }, [districts, realdriver, showStaffColumns]);

  const hasActiveListFilters = Boolean(
    filterDraft.search.trim() ||
      filterDraft.driverId ||
      filterDraft.startDate ||
      filterDraft.endDate ||
      filterDraft.districtId ||
      selectedStatuses.length > 0,
  );

  const resetListPage = () => {
    setPagination((p) => ({ ...p, current: 1 }));
    setSelectedRowKeys([]);
  };

  const applyFilterDraft = () => {
    setSearchFilter(filterDraft.search.trim());
    setDateRange([filterDraft.startDate, filterDraft.endDate]);
    setDriverFilter(filterDraft.driverId ? Number(filterDraft.driverId) : null);
    setDistrictFilter(filterDraft.districtId ? Number(filterDraft.districtId) : null);
    resetListPage();
  };

  const handleListFilterChange = (key: string, value: unknown) => {
    setFilterDraft((prev) => ({ ...prev, [key]: value }));

    switch (key) {
      case 'districtId': {
        const id = value ? Number(value) : null;
        setDistrictFilter(Number.isFinite(id) ? id : null);
        resetListPage();
        break;
      }
      case 'driverId': {
        const id = value ? Number(value) : null;
        setDriverFilter(Number.isFinite(id) ? id : null);
        resetListPage();
        break;
      }
      case 'startDate': {
        const start = typeof value === 'string' ? value : '';
        setDateRange((range) => [start, range[1]]);
        resetListPage();
        break;
      }
      case 'endDate': {
        const end = typeof value === 'string' ? value : '';
        setDateRange((range) => [range[0], end]);
        resetListPage();
        break;
      }
      default:
        break;
    }
  };

  const clearListFilters = () => {
    const empty = {
      search: '',
      driverId: null,
      startDate: '',
      endDate: '',
      districtId: null,
    };
    setFilterDraft(empty);
    setSearchFilter('');
    setDateRange(['', '']);
    setDriverFilter(null);
    setDistrictFilter(null);
    setSelectedStatuses([]);
    resetListPage();
  };

  const pageDeliveryIds = useMemo(() => {
    const ids = new Set<number>();
    for (const row of deliveryTableRows) {
      if (row.itemIndex === 0) ids.add(row.delivery.id);
    }
    return Array.from(ids);
  }, [deliveryTableRows]);

  const allPageSelected =
    pageDeliveryIds.length > 0 && pageDeliveryIds.every((id) => selectedRowKeys.includes(id));
  const somePageSelected =
    !allPageSelected && pageDeliveryIds.some((id) => selectedRowKeys.includes(id));

  const toggleAllPageDeliveries = (checked: boolean) => {
    if (checked) {
      setSelectedRowKeys((prev) => Array.from(new Set([...prev, ...pageDeliveryIds])));
      return;
    }
    setSelectedRowKeys((prev) => prev.filter((id) => !pageDeliveryIds.includes(id)));
  };

  const handleDeliveryButton = () => {
    setIsDrawerVisible(true);
  };

  

  const handleCheckboxChange = () => {
    setPullFromWarehouse(prev => !prev);

  };
  
  const handleAddProduct = () => {
    if (!selectedProduct || quantity < 1) {
      toast.warning('Бараа болон тоо оруулна уу');
      return;
    }
  
    const productObj = products.find((p) => String(p.id) === String(selectedProduct));
  
    if (productObj) {
      setProductList(prev => {
        // Add new item with current productPrice (from input)
        const newList = [
          ...prev,
          {
            productId: productObj.id,
            productName: productObj.name,
            quantity,
            price: productPrice, // store input price per item here!
          }
        ];
  
        // Calculate total sum using each item's own price
        const totalSum = newList.reduce((acc, item) => acc + item.price * item.quantity, 0);
  
        if (totalSum > 0) {
          setCreateFields((prev) => ({ ...prev, price: String(totalSum) }));
        }
  
        return newList;
      });
    } else {
      toast.error("Сонгосон бараа олдсонгүй!");
    }
  
    setSelectedProduct(null);
    setQuantity(1);
    setProductPrice(0); // reset price input if needed
  };
  

  // Handle form submission (for example, you could save data here)
  const handleOk = async () => {
    try {
      const values = createFields;
      const distId = Number(values.dist_id);
      if (!values.phone.trim() || !values.goods.trim() || !values.number.trim() || !values.price || !distId) {
        toast.error('Формыг шалгана уу.');
        return;
      }

      const payload = {
        merchant_id: isMerchant ? user.id : Number(values.merchantId || selectedMerchantId),
        phone: values.phone,
        number: values.number,
        address: values.address,
        status: 1,
        dist_id: distId,
        is_paid: isPaid,
        is_rural: distId === 7 || isRural,
        price: Number(values.price),
        comment: values.comment,
        goods: values.goods,

        items: productList.map(item => ({
          good_id: item.productId,
          quantity: item.quantity,
        }))
      };
  
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/delivery`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
  
      const result = await response.json();
  
      if (result.success) {
        toast.success('Амжилттай бүртгэгдлээ');
        setRefreshKey(prev => prev + 1);
        setCreateFields(emptyDeliveryForm());
        setProductList([]);
        setSelectedProduct(null);
        setQuantity(1);
        setProductPrice(0);
        setIsDrawerVisible(false);
      } else {
        toast.error('Хадгалахад алдаа гарлаа: ' + result.message);
      }
    } catch (err) {
      console.error('Validation or request error:', err);
      toast.error('Формыг шалгана уу.');
    }
  };
  
  const handleDeleteProduct = (productId: string) => {
    setProductList(prev => {
      const newList = prev.filter(item => item.productId !== productId);
  
      // Recalculate total sum after deletion
      const totalSum = newList.reduce((acc, item) => acc + item.price * item.quantity, 0);
  
      // Update form price field accordingly
      setCreateFields((prev) => ({ ...prev, price: totalSum > 0 ? String(totalSum) : '' }));
  
      return newList;
    });
  };
  
  const toggleStatus = (id: number) => {
    setSelectedStatuses((prev) =>
      prev.includes(id) ? prev.filter((statusId) => statusId !== id) : [...prev, id]
    );
  };

  
// Inside your component:
const getApiAuthHeaders = () => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

function legacyRowsToGrouped(formatted: ReturnType<typeof normalizeExcelRow>[]): ExcelImportDelivery[] {
  return formatted.map((row) => ({
    merchantName: row.merchantName,
    phone: row.phone,
    address: row.address,
    price: row.price,
    comment: row.comment,
    district: row.district,
    items: row.goods && row.number
      ? [{ goodName: row.goods, quantity: parseInt(row.number, 10) || 0 }].filter((it) => it.goodName && it.quantity > 0)
      : [],
  }));
}

function aoaToHeaderRows(aoa: unknown[][]): Record<string, unknown>[] {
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

const processExcelFile = async (file: File) => {
  try {
    const aoa = await readXlsxFirstSheetAoa(file);
    let grouped: ExcelImportDelivery[] = sheetRowsToImportDeliveries(aoa);

    if (grouped.length === 0) {
      const formatted = aoaToHeaderRows(aoa)
        .map((row) => normalizeExcelRow(row))
        .filter((row) => row.merchantName && row.merchantName.trim() !== '');
      grouped = legacyRowsToGrouped(formatted);
    }

    if (grouped.length === 0) {
      toast.error('Импортлох мөр олдсонгүй');
      return;
    }

    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/delivery/import`, {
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
        setImportErrorList(errors);
        setImportMissingGoodNames(uniqueMissing);
        setImportErrorModalOpen(true);
        if (uniqueMissing.length > 0) {
          toast.error(`Олдоогүй барааны нэр: ${uniqueMissing.join(', ')}`);
        } else {
          toast.error(result.message || 'Импорт амжилтгүй');
        }
        return;
      }
      throw new Error(result.message || 'Импорт амжилтгүй');
    }

    toast.success(`${result.inserted ?? grouped.length} хүргэлт амжилттай импортлогдлоо`);
    setRefreshKey((prev) => prev + 1);
  } catch (error) {
    console.error('Import error:', error);
    toast.error(error instanceof Error ? error.message : 'Импорт хийхэд алдаа гарлаа');
  } finally {
    if (fileInputRef.current) fileInputRef.current.value = '';
  }
};

const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
  e.preventDefault();
  const file = e.dataTransfer.files[0];
  if (file && file.name.endsWith('.xlsx')) {
    processExcelFile(file);
  }
};
const handleExcelImport = (e: React.ChangeEvent<HTMLInputElement>) => {
  const file = e.target.files?.[0];
  if (file && file.name.endsWith('.xlsx')) {
    processExcelFile(file);
  }
};

  const handleCloseDrawer = () => {
    setIsDrawerVisible(false);
  };

  

  const handleAllocateToDriver = async () => {
    if (selectedRowKeys.length === 0) {
      alert('Please select at least one delivery.');
      return;
    }

    // Fetch drivers only when this function is called
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/user/drivers`);
      const result = await response.json();
      
      if (result.success) {
        setDrivers(result.data); // Set the list of drivers
        setIsModalVisible(true); // Open the modal
      } else {
        alert('Failed to load drivers.');
      }
    } catch (error) {
      console.error('Error fetching drivers:', error);
      alert('Error fetching drivers.');
    }
  };

  const handleDriverSelection = (value: number) => {
    setSelectedDriverId(value); // Set the selected driver ID
  };
  const hasPermission = (perm: string) => permissions.includes(perm);

  const selectedDeliveriesForActions = useMemo(
    () => deliveryData.filter((d) => selectedRowKeys.includes(d.id)),
    [deliveryData, selectedRowKeys],
  );
  const goodsNotReturnedStatusIds = useMemo(
    () => resolveGoodsNotReturnedStatusIds(statusList),
    [statusList],
  );

  const canToggleGoodBack =
    selectedDeliveriesForActions.length > 0 &&
    selectedDeliveriesForActions.every((d) =>
      goodsNotReturnedStatusIds.includes(Number(d.status)),
    );
  const allSelectedGoodBack =
    canToggleGoodBack &&
    selectedDeliveriesForActions.every((d) => Boolean(d.is_good_back));

  const handleToggleGoodBack = async () => {
    if (selectedRowKeys.length === 0) {
      toast.warning('Хамгийн багадаа нэг хүргэлт сонгоно уу');
      return;
    }
    if (!canToggleGoodBack) {
      toast.warning(
        'Зөвхөн цуцалсан эсвэл буцаасан хүргэлт дээр Бараа авсан гэж тэмдэглэнэ',
      );
      return;
    }
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/delivery/toggle-good-back`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ delivery_ids: selectedRowKeys }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Бараа авсан тэмдэглэхэд алдаа гарлаа');
      }
      toast.success(result.message || 'Амжилттай өөрчлөгдлөө');
      setRefreshKey((prev) => prev + 1);
    } catch (error) {
      const err = error as Error;
      toast.error(err.message);
    }
  };

  const handleSaveAllocation = async () => {
    if (!selectedDriverId) {
      alert('Please select a driver!');
      return;
    }
  
    // Send the selected driver ID and the selected delivery IDs to the backend
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/delivery/allocate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          driver_id: selectedDriverId,
          delivery_ids: selectedRowKeys, // Pass the selected delivery IDs
        }),
      });
  
      const result = await response.json();
  
      if (result.success) {
        // Close the modal and reset the state
        setIsModalVisible(false);
        setSelectedDriverId(null);
        alert('Deliveries allocated to the driver successfully.');
  
        // Fetch updated delivery data here to refresh the table
        const updatedDeliveriesResponse = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/delivery`);
        const updatedDeliveries = await updatedDeliveriesResponse.json();
  
        if (updatedDeliveries.success) {
          // Update the state with the new deliveries data
          setDeliveryData(updatedDeliveries.data);
        } else {
          alert('Failed to fetch updated deliveries data.');
        }
      } else {
        alert('Failed to allocate deliveries.');
      }
    } catch (error) {
      console.error('Error allocating deliveries:', error);
    }
  };
  
  const totalPages = Math.max(1, Math.ceil(pagination.total / pagination.pageSize) || 1);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 pb-20" onFocusCapture={() => void fetchDriver()}>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-lg font-semibold tracking-tight">Хүргэлт</h1>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
          {hasPermission('delivery:excel_import_delivery') && (
            <ImportButton type="button" text="Импорт" tooltip={false} onClick={() => fileInputRef.current?.click()} />
          )}
          {hasPermission('delivery:excel_import_delivery') && (
            <ExportButton
              text="Template"
              tooltip={false}
              onClick={() => {
                window.location.href = '/delivery_import_template.xlsx';
              }}
            />
          )}
          <CreateButton text="Хүргэлт нэмэх" tooltip={false} onClick={handleDeliveryButton} />
        </div>
      </div>

      <Tabs
        tabs={[{ id: 'list', label: 'Жагсаалт' }]}
        activeTab={listTab}
        onChange={setListTab}
      />

      <MFilters
        dense
        className="delivery-admin-filters border-[color:var(--neon-green)]/35 bg-neon/[0.06]"
        fields={deliveryFilterFields}
        values={filterDraft}
        onChange={handleListFilterChange}
        onSearch={applyFilterDraft}
        onClear={clearListFilters}
        hasActiveFilters={hasActiveListFilters}
      >
        {statusList.length > 0 ? (
          <>
            <span className="shrink-0 text-[11px] font-medium text-muted-foreground">Төлөв:</span>
            {statusList.map((status) => (
              <button
                key={status.id}
                type="button"
                onClick={() => {
                  toggleStatus(status.id);
                  setPagination((p) => ({ ...p, current: 1 }));
                }}
                className="shrink-0 rounded-full focus-visible:ring-2 focus-visible:ring-neon/40"
              >
                <Badge
                  style={{ backgroundColor: status.color }}
                  className={cn(
                    'inline-flex cursor-pointer select-none items-center rounded-full border px-2.5 py-0.5 text-xs text-white',
                    selectedStatuses.includes(status.id) ? 'border-neon ring-1 ring-neon/50' : 'border-transparent',
                  )}
                >
                  {status.status}
                </Badge>
              </button>
            ))}
            <Button
              type="button"
              size="sm"
              variant={goodsNotTakenFilter ? 'default' : 'outline'}
              className={cn(
                'h-7 shrink-0 rounded-full text-xs',
                goodsNotTakenFilter && 'bg-amber-600 text-white hover:bg-amber-700',
              )}
              onClick={() => {
                setGoodsNotTakenFilter((prev) => {
                  const next = !prev;
                  if (next) {
                    setDriverFilter(null);
                    setDistrictFilter(null);
                    setFilterDraft((d) => ({
                      ...d,
                      driverId: null,
                      districtId: null,
                    }));
                  }
                  return next;
                });
                setPagination((p) => ({ ...p, current: 1 }));
              }}
            >
              Аваагүй бараа
              {typeof goodsNotTakenCount === 'number' ? ` (${goodsNotTakenCount})` : ''}
            </Button>
          </>
        ) : null}
      </MFilters>

        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx, .xls"
          className="hidden"
          onChange={handleExcelImport}
        />

        <div className="flex min-h-0 flex-1 flex-col">
          <div className={cn('min-h-[320px] flex-1 overflow-auto', tableCardClass, 'rounded-b-none border-b-0')}>
          <MTable>
            <MTableHeader className="sticky top-0 z-20">
              <MTableRow>
                <MTableHead className="w-[3%] text-center">
                  <MCheckbox
                    checked={allPageSelected ? true : somePageSelected ? 'indeterminate' : false}
                    onCheckedChange={(v) => toggleAllPageDeliveries(v)}
                  />
                </MTableHead>
                <MTableHead>Үүссэн огноо</MTableHead>
                <MTableHead>Хүргэсэн огноо</MTableHead>
                <MTableHead>Дүүрэг</MTableHead>
                <MTableHead>Бараа</MTableHead>
                <MTableHead className="w-[72px]">Тоо</MTableHead>
                <MTableHead>Утас</MTableHead>
                <MTableHead>Хаяг</MTableHead>
                <MTableHead>Төлөв</MTableHead>
                <MTableHead>Үнэ</MTableHead>
                <MTableHead>Тайлбар</MTableHead>
                {showStaffColumns && <MTableHead>Ж/тайлбар</MTableHead>}
                {showStaffColumns && <MTableHead>Жолооч нэр</MTableHead>}
                {showStaffColumns && (
                  <MTableHead className="sticky right-0 z-20 min-w-[108px] bg-[color:var(--table-header-bg)] shadow-[-4px_0_12px_-8px_hsl(0_0%_0%/0.06)]">
                    Үйлдэл
                  </MTableHead>
                )}
              </MTableRow>
            </MTableHeader>
            <MTableBody>
              {deliveryTableRows.length === 0 ? (
                <MTableRow>
                  <MTableCell
                    colSpan={showStaffColumns ? 14 : 11}
                    className="h-24 text-center text-muted-foreground"
                  >
                    Мэдээлэл байхгүй
                  </MTableCell>
                </MTableRow>
              ) : (
                deliveryTableRows.map((record) => (
                  <MTableRow
                    key={record.key}
                    className={cn(
                      record.delivery.is_paid && 'paid-row',
                      record.delivery.is_good_back &&
                        'bg-emerald-300/72 hover:bg-emerald-300/85 dark:bg-emerald-900/35 dark:hover:bg-emerald-900/45',
                    )}
                  >
                    {record.itemIndex === 0 ? (
                      <MTableCell rowSpan={record.itemCount} className="text-center align-middle">
                        <MCheckbox
                          checked={selectedRowKeys.includes(record.delivery.id)}
                          onCheckedChange={(checked) =>
                            toggleDeliverySelection(record.delivery.id, checked)
                          }
                        />
                      </MTableCell>
                    ) : null}
                    {record.itemIndex === 0 ? (
                      <MTableCell rowSpan={record.itemCount} className="align-middle">
                        {dayjs(record.delivery.createdAt).format('YYYY-MM-DD hh:mm A')}
                      </MTableCell>
                    ) : null}
                    {record.itemIndex === 0 ? (
                      <MTableCell rowSpan={record.itemCount} className="align-middle">
                        {record.delivery.delivered_at
                          ? dayjs(record.delivery.delivered_at).format('YYYY-MM-DD hh:mm A')
                          : '-'}
                      </MTableCell>
                    ) : null}
                    {record.itemIndex === 0 ? (
                      <MTableCell
                        rowSpan={record.itemCount}
                        className="align-middle font-semibold text-[color:var(--neon-green-dim)]"
                      >
                        {districtLabel(record.delivery)}
                      </MTableCell>
                    ) : null}
                    <MTableCell>
                      {record.item?.good?.name || record.delivery.goods || (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </MTableCell>
                    <MTableCell>{record.item?.quantity ?? record.delivery.number ?? '—'}</MTableCell>
                    {record.itemIndex === 0 ? (
                      <MTableCell rowSpan={record.itemCount} className="align-middle font-medium">
                        {record.delivery.phone}
                      </MTableCell>
                    ) : null}
                    {record.itemIndex === 0 ? (
                      <MTableCell rowSpan={record.itemCount} className="align-middle whitespace-normal font-normal">
                        {record.delivery.address}
                      </MTableCell>
                    ) : null}
                    {record.itemIndex === 0 ? (
                      <MTableCell rowSpan={record.itemCount} className="align-middle">
                        <Badge style={{ backgroundColor: record.delivery.status_name?.color }} className="text-white border-0">
                          {record.delivery.status_name?.status}
                        </Badge>
                      </MTableCell>
                    ) : null}
                    {record.itemIndex === 0 ? (
                      <MTableCell rowSpan={record.itemCount} className="align-middle">
                        {record.delivery.price}
                      </MTableCell>
                    ) : null}
                    {record.itemIndex === 0 ? (
                      <MTableCell rowSpan={record.itemCount} className="align-middle">
                        {record.delivery.comment || '—'}
                      </MTableCell>
                    ) : null}
                    {showStaffColumns && record.itemIndex === 0 ? (
                      <MTableCell rowSpan={record.itemCount} className="align-middle font-normal">
                        <span
                          title={record.delivery.driver_comment || ''}
                          className={
                            record.delivery.driver_comment ? 'text-sky-400' : 'text-muted-foreground'
                          }
                        >
                          {record.delivery.driver_comment || 'Тайлбаргүй'}
                        </span>
                      </MTableCell>
                    ) : null}
                    {showStaffColumns && record.itemIndex === 0 ? (
                      <MTableCell rowSpan={record.itemCount} className="align-middle">
                        {record.delivery.driver?.username || '-'}
                      </MTableCell>
                    ) : null}
                    {showStaffColumns && record.itemIndex === 0 ? (
                      <MTableCell
                        rowSpan={record.itemCount}
                        className={cn(
                          'sticky right-0 z-10 align-middle bg-inherit shadow-[-6px_0_10px_-8px_hsl(var(--border))]',
                        )}
                      >
                        <div className="flex items-center gap-1">
                          {record.delivery.image ? (
                            <ViewButton
                              text={false}
                              size="icon-sm"
                              tooltip="Зураг"
                              onClick={() => handleViewImage(record.delivery.image!)}
                            />
                          ) : null}
                          <EditButton
                            text={false}
                            size="icon-sm"
                            onClick={() => handleEditClick(record.delivery)}
                          />
                          <HistoryButton
                            disabled={historyLoading}
                            onClick={() => handleViewHistory(record.delivery.id)}
                          />
                        </div>
                      </MTableCell>
                    ) : null}
                  </MTableRow>
                ))
              )}
            </MTableBody>
          </MTable>
          </div>
          <TableFooter
            className={cn('rounded-b-lg rounded-t-none', tableCardClass)}
            total={pagination.total}
            page={pagination.current}
            totalPages={totalPages}
            pageSize={pagination.pageSize}
            pageSizeOptions={[100, 200, 300, 500]}
            onPageSizeChange={(pageSize) =>
              setPagination((prev) => ({ ...prev, current: 1, pageSize }))
            }
            onPageChange={(page) => setPagination((prev) => ({ ...prev, current: page }))}
          />
        </div>

        <Dialog open={importErrorModalOpen} onOpenChange={setImportErrorModalOpen}>
          <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Импортын алдаа</DialogTitle>
            </DialogHeader>
            {importMissingGoodNames.length > 0 && (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">
                <p className="font-medium mb-2">Олдоогүй барааны нэр (агуулахад бүртгэгдээгүй)</p>
                <ul className="list-disc pl-5">
                  {importMissingGoodNames.map((name) => (
                    <li key={name}>
                      <strong>{name}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="text-sm">Дараах алдаануудыг зассны дараа дахин импорт хийнэ үү:</p>
            <ul className="max-h-80 overflow-auto list-disc pl-5 text-sm">
              {importErrorList.map((err, idx) => (
                <li key={`${idx}-${err}`} className="mb-1.5">
                  {err}
                </li>
              ))}
            </ul>
            <DialogFooter>
              <Button type="button" onClick={() => setImportErrorModalOpen(false)}>
                Ойлголоо
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AdminDrawer
          title="Хүргэлт үүсгэх"
          description="Хүргэлтийн үндсэн мэдээлэл оруулна уу"
          open={isDrawerVisible}
          onClose={handleCloseDrawer}
          onSubmit={() => void handleOk()}
          submitText="Үүсгэх"
        >
          <div className="space-y-5">
            <div className="rounded-lg border border-[color:var(--table-row-line)] bg-muted/30 px-3 py-2.5 text-sm">
              <span className="text-xs text-muted-foreground">Дэлгүүр</span>
              <p className="font-medium">
                {isMerchant
                  ? username
                  : (merchants.find((m) => m.id === selectedMerchantId)?.username ?? '1018')}
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-1">
                <Label htmlFor="create-phone" className="text-xs text-muted-foreground">
                  Утас
                </Label>
                <MInput
                  id="create-phone"
                  className="h-9 text-sm"
                  placeholder="Утасны дугаар"
                  value={createFields.phone}
                  onChange={(e) => setCreateFields((p) => ({ ...p, phone: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-1">
                <Label className="text-xs text-muted-foreground">Дүүрэг</Label>
                <MSelect
                  triggerClassName="h-9 text-sm"
                  placeholder="Дүүрэг сонгох"
                  value={createFields.dist_id || null}
                  onValueChange={(v) => {
                    setCreateFields((p) => ({ ...p, dist_id: v ?? '' }));
                    setIsRural(Number(v) === 7);
                  }}
                  options={districts.map((d) => ({ value: String(d.id), label: d.name }))}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="create-address" className="text-xs text-muted-foreground">
                  Хаяг
                </Label>
                <MInput
                  id="create-address"
                  className="h-9 text-sm"
                  placeholder="Бүтэн хаяг"
                  value={createFields.address}
                  onChange={(e) => setCreateFields((p) => ({ ...p, address: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="create-price" className="text-xs text-muted-foreground">
                  Үнэ
                </Label>
                <MInput
                  id="create-price"
                  className="h-9 text-sm"
                  type="number"
                  placeholder="Үнэ (₮)"
                  disabled={priceDisabled}
                  value={createFields.price}
                  onChange={(e) => setCreateFields((p) => ({ ...p, price: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="create-number" className="text-xs text-muted-foreground">
                  Тоо
                </Label>
                <MInput
                  id="create-number"
                  className="h-9 text-sm"
                  placeholder="Тоо ширхэг"
                  value={createFields.number}
                  onChange={(e) => setCreateFields((p) => ({ ...p, number: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="create-goods" className="text-xs text-muted-foreground">
                  Бараа
                </Label>
                <MInput
                  id="create-goods"
                  className="h-9 text-sm"
                  placeholder="Барааны нэр / товч тайлбар"
                  value={createFields.goods}
                  onChange={(e) => setCreateFields((p) => ({ ...p, goods: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="create-comment" className="text-xs text-muted-foreground">
                  Тайлбар
                </Label>
                <MInput
                  id="create-comment"
                  className="h-9 text-sm"
                  placeholder="Нэмэлт тайлбар"
                  value={createFields.comment}
                  onChange={(e) => setCreateFields((p) => ({ ...p, comment: e.target.value }))}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-3 rounded-lg border border-[color:var(--table-row-line)] bg-muted/20 px-3 py-3">
              <MCheckbox
                id="is-paid"
                checked={isPaid}
                onCheckedChange={(c) => handleIsPaidChange(c)}
                label="Тооцоо хийсэн"
              />
              <MCheckbox id="is-rural" checked={isRural} onCheckedChange={(c) => setIsRural(c)} label="Орон нутаг" />
              <MCheckbox
                id="pull-warehouse"
                checked={pullFromWarehouse}
                onCheckedChange={() => handleCheckboxChange()}
                label="Агуулахаас бараа татах"
              />
            </div>

            {pullFromWarehouse && (
              <div className="space-y-3 rounded-lg border border-[color:var(--table-row-line)] bg-muted/10 p-4">
                <p className="text-xs font-medium text-muted-foreground">Агуулахын бараа</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-end">
                  <div className="sm:col-span-8">
                    <MSearchableSelect
                      triggerClassName="h-9 w-full text-sm"
                      placeholder="Бараа сонгох"
                      searchPlaceholder="Бараа хайх…"
                      value={selectedProduct}
                      onValueChange={setSelectedProduct}
                      options={products.map((p) => ({ value: String(p.id), label: p.name }))}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <MInput
                      type="number"
                      className="h-9 text-sm"
                      min={1}
                      value={String(quantity)}
                      onChange={(e) => setQuantity(Number(e.target.value) || 1)}
                      placeholder="Тоо"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <MInput
                      type="number"
                      className="h-9 text-sm"
                      min={0}
                      value={String(productPrice)}
                      onChange={(e) => setProductPrice(Number(e.target.value) || 0)}
                      placeholder="Үнэ"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Button
                      type="button"
                      size="sm"
                      className="h-9 w-full bg-neon/85 text-white hover:bg-neon"
                      onClick={handleAddProduct}
                    >
                      <Plus className="mr-1 h-4 w-4" />
                      Нэмэх
                    </Button>
                  </div>
                </div>
                <ul className="divide-y divide-[color:var(--table-row-line)] rounded-md border border-[color:var(--table-row-line)] text-sm">
                  {productList.length === 0 ? (
                    <li className="p-3 text-muted-foreground">Бараа нэмэгдээгүй</li>
                  ) : (
                    productList.map((item) => (
                      <li
                        key={item.productId}
                        className="flex items-center justify-between gap-2 px-3 py-2.5"
                      >
                        <span className="text-muted-foreground">
                          <span className="font-medium text-foreground">{item.productName}</span>
                          {' · '}
                          {item.quantity} ш · {item.price.toLocaleString()} ₮
                        </span>
                        <Button
                          type="button"
                          variant="destructive"
                          size="icon"
                          className="h-8 w-8 shrink-0"
                          onClick={() => handleDeleteProduct(item.productId)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            )}
          </div>
        </AdminDrawer>
      {/* Fixed Bottom Section */}
      {hasPermission('delivery:excel_import_delivery') && (


      <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-card/95 backdrop-blur px-6 py-4 shadow-lg">
        <div className="flex flex-wrap items-center gap-2">
          <div>
            {selectedRowKeys.length} item(s) selected
          </div>
          <Button
            type="button"
            onClick={handleAllocateToDriver}
            disabled={selectedRowKeys.length === 0}
          >
            Allocate to Driver
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleDelete(); }}
            disabled={selectedRowKeys.length === 0}
          >
            Устгах
          </Button>
          <Button
            type="button"
            onClick={handleStatus}
            disabled={selectedRowKeys.length === 0}
          >
            Төлөв солих
          </Button>
          <Button
            type="button"
            variant={allSelectedGoodBack ? 'default' : 'outline'}
            className={
              allSelectedGoodBack ? 'bg-green-600 text-white hover:bg-green-700' : undefined
            }
            onClick={handleToggleGoodBack}
            disabled={!canToggleGoodBack}
          >
            Бараа авсан
          </Button>
          <Button
            type="button"
            onClick={() => setIsDistrictModal(true)}
            disabled={selectedRowKeys.length === 0}
          >
            Дүүрэг солих
          </Button>
<Button
  type="button"
  disabled={selectedRowKeys.length === 0}
  onClick={async () => {
    try {
      const selectedIds = selectedRowKeys.map((id) => Number(id));
      const itemsByDeliveryId = await fetchItemsMapForPrint(selectedIds);

      const selectedRows = deliveryData.filter((item) =>
        selectedRowKeys.includes(item.id)
      );

      const rowsWithItems = selectedRows.map((row) => ({
        ...row,
        items: itemsByDeliveryId[row.id] || [],
      }));

      // Get unique driver names
      const uniqueDrivers = [...new Set(rowsWithItems
        .map(row => row.driver?.username)
        .filter(Boolean)
      )].join(', ');

      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.write('<html><head><title>Print</title>');
        printWindow.document.write(`
          <style>
            body {
              font-family: Arial, sans-serif;
              margin: 0;
              padding: 20px;
            }
            .header {
              text-align: center;
              margin-bottom: 20px;
              border-bottom: 2px solid #333;
              padding-bottom: 10px;
            }
            .logo {
              max-width: 200px;
              height: auto;
              margin-bottom: 10px;
            }
            .driver-info {
              text-align: center;
              margin: 10px 0;
              font-weight: bold;
              font-size: 14px;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              margin-top: 20px;
              font-size: 9px;
            }
            th, td {
              border: 1px solid #ccc;
              padding: 4px 6px;
              text-align: left;
            }
            th {
              background-color: #f5f5f5;
              font-weight: bold;
            }
            .items-cell {
              max-width: 200px;
              white-space: normal;
              vertical-align: top;
              line-height: 1.35;
            }
            .qty-cell {
              vertical-align: top;
              text-align: center;
              line-height: 1.35;
              min-width: 36px;
            }
            @page {
              size: A4 portrait;
              margin: 10mm 10mm 10mm 10mm;
            }
            .page-break {
              page-break-before: always;
            }
          </style>
        `);
        printWindow.document.write('</head><body>');
        
        // Header with logo
       printWindow.document.write(`
  <div class="header" style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 20px;">
    <div style="flex: 1;">
    </div>
    ${uniqueDrivers ? `
      <div style="flex: 1; text-align: right;">
        <div style="font-weight: bold; font-size: 14px; margin-bottom: 5px;">Жолооч:</div>
        <div style="font-size: 13px;">${uniqueDrivers}</div>
      </div>
    ` : ''}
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
          const { goodsHtml, qtyHtml } = formatDeliveryLineItemsForExport(
            row.items,
            row.goods,
            row.number
          );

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
        
        // Footer with total count
        printWindow.document.write(`
          <div style="margin-top: 20px; text-align: right; font-size: 10px;">
            Нийт: ${rowsWithItems.length} хүргэлт
          </div>
        `);
        
        printWindow.document.write('</body></html>');
        printWindow.document.close();
        printWindow.print();
      }
    } catch (error) {
      console.error('Print error:', error);
      toast.error('Failed to load items for printing');
    }
  }}
>
  Print Selected
</Button>
<Button
  type="button"
  variant="outline"
  disabled={selectedRowKeys.length === 0}
  onClick={() => {
    void (async () => {
      try {
        const selectedRows = deliveryData.filter((item) =>
          selectedRowKeys.includes(item.id)
        );
        const itemsByDeliveryId = await fetchItemsMapForPrint(
          selectedRows.map((r) => r.id)
        );

        const excelData = selectedRows.map((row) => {
          const { goodsText, qtyText } = formatDeliveryLineItemsForExport(
            itemsByDeliveryId[row.id],
            row.goods,
            row.number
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
      } catch (error) {
        console.error('Excel export error:', error);
        toast.error('Excel экспортлоход алдаа гарлаа');
      }
    })();
  }}
>
  Export Excel
</Button>
        </div>
      </div>
      )}

        <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                Та {selectedRowKeys.length} ширхэг хүргэлтийг устгахдаа итгэлтэй байна уу?
              </DialogTitle>
            </DialogHeader>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDeleteDialogOpen(false)}>
                Үгүй
              </Button>
              <Button type="button" variant="destructive" onClick={() => void confirmBulkDelete()}>
                Тийм
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={isModalVisible} onOpenChange={setIsModalVisible}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Select Driver</DialogTitle>
            </DialogHeader>
            <Select
              value={selectedDriverId ? String(selectedDriverId) : undefined}
              onValueChange={(v) => handleDriverSelection(Number(v))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a driver" />
              </SelectTrigger>
              <SelectContent>
                {drivers.map((driver) => (
                  <SelectItem key={driver.id} value={String(driver.id)}>
                    {driver.username}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsModalVisible(false)}>
                Cancel
              </Button>
              <Button type="button" onClick={() => void handleSaveAllocation()}>
                Save
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog
          open={isDistrictModal}
          onOpenChange={(open) => {
            setIsDistrictModal(open);
            if (!open) setSelectDistrictId(null);
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Дүүрэг солих</DialogTitle>
            </DialogHeader>
            <Select
              value={selectDistrictId ? String(selectDistrictId) : undefined}
              onValueChange={(v) => setSelectDistrictId(Number(v))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Дүүрэг сонгох" />
              </SelectTrigger>
              <SelectContent>
                {districts.map((district) => (
                  <SelectItem key={district.id} value={String(district.id)}>
                    {district.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsDistrictModal(false)}>
                Цуцлах
              </Button>
              <Button type="button" onClick={() => void handleDistrictChange()}>
                Хадгалах
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={isStatusModal} onOpenChange={setIsStatusModal}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Select status</DialogTitle>
            </DialogHeader>
            <Select
              value={selectStatusId ? String(selectStatusId) : undefined}
              onValueChange={(v) => handleStatusSelection(Number(v))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a status" />
              </SelectTrigger>
              <SelectContent>
                {status.map((stat) => (
                  <SelectItem key={stat.id} value={String(stat.id)}>
                    {stat.status}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsStatusModal(false)}>
                Cancel
              </Button>
              <Button type="button" onClick={() => void handeStatusChange()}>
                Save
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={isHistoryModal} onOpenChange={setIsHistoryModal}>
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle>Delivery History</DialogTitle>
            </DialogHeader>
            {deliveryHistory.length === 0 ? (
              <p>No history found</p>
            ) : (
              <div className="rounded-md border border-border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Driver</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {deliveryHistory.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell>{dayjs(row.createdAt).format('YYYY-MM-DD HH:mm')}</TableCell>
                        <TableCell>
                          <Badge
                            style={{ backgroundColor: row.status_name.color }}
                            className="text-white border-0"
                          >
                            {row.status_name.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {row.driver
                            ? `${row.driver.username} (${row.driver.phone})`
                            : '-'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
            <DialogFooter>
              <Button type="button" onClick={() => setIsHistoryModal(false)}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={isImageModalVisible} onOpenChange={setIsImageModalVisible}>
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle>Хүргэлтийн зураг</DialogTitle>
            </DialogHeader>
            {selectedImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={selectedImageUrl}
                alt="Delivery"
                className="mx-auto max-h-[70vh] w-full object-contain"
              />
            ) : null}
            <DialogFooter>
              <Button type="button" onClick={handleCloseImageModal}>
                Хаах
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AdminDrawer
          title="Хүргэлт засах"
          description="Үндсэн мэдээлэл болон агуулахын барааны жагсаалт"
          open={isEditDrawerOpen}
          onClose={handleCloseEditDrawer}
          onSubmit={() => void handleEdit()}
          submitText="Хадгалах"
        >
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="edit-phone" className="text-xs text-muted-foreground">
                  Утас
                </Label>
                <MInput
                  id="edit-phone"
                  className="h-9 text-sm"
                  value={editFields.phone}
                  onChange={(e) => setEditFields((p) => ({ ...p, phone: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Дүүрэг</Label>
                <MSelect
                  triggerClassName="h-9 text-sm"
                  placeholder="Дүүрэг сонгох"
                  value={editFields.dist_id || null}
                  onValueChange={(v) => setEditFields((p) => ({ ...p, dist_id: v ?? '' }))}
                  options={districts.map((d) => ({ value: String(d.id), label: d.name }))}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="edit-address" className="text-xs text-muted-foreground">
                  Хаяг
                </Label>
                <MInput
                  id="edit-address"
                  className="h-9 text-sm"
                  value={editFields.address}
                  onChange={(e) => setEditFields((p) => ({ ...p, address: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-price" className="text-xs text-muted-foreground">
                  Үнэ
                </Label>
                <MInput
                  id="edit-price"
                  className="h-9 text-sm"
                  type="number"
                  value={editFields.price}
                  onChange={(e) => setEditFields((p) => ({ ...p, price: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-comment" className="text-xs text-muted-foreground">
                  Тайлбар
                </Label>
                <MInput
                  id="edit-comment"
                  className="h-9 text-sm"
                  value={editFields.comment}
                  onChange={(e) => setEditFields((p) => ({ ...p, comment: e.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-3 rounded-lg border border-[color:var(--table-row-line)] bg-muted/10 p-4">
              <p className="text-xs font-medium text-muted-foreground">Бараа (олон мөр)</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-end">
                  <div className="sm:col-span-8">
                    <MSearchableSelect
                      triggerClassName="h-9 w-full text-sm"
                      placeholder="Бараа сонгох"
                      searchPlaceholder="Бараа хайх…"
                      value={editSelectedProduct}
                      onValueChange={setEditSelectedProduct}
                      disabled={editProducts.length === 0}
                      options={editProducts.map((p) => ({ value: String(p.id), label: p.name }))}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <MInput
                      type="number"
                      className="h-9 text-sm"
                      min={1}
                      value={String(editQuantity)}
                      onChange={(e) => setEditQuantity(Number(e.target.value) || 1)}
                      placeholder="Тоо"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Button
                      type="button"
                      size="sm"
                      className="h-9 w-full bg-neon/85 text-white hover:bg-neon"
                      onClick={handleEditAddProduct}
                    >
                      <Plus className="mr-1 h-4 w-4" />
                      Нэмэх
                    </Button>
                  </div>
                </div>
              {editProducts.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Агуулахын бараа ачаалагдаж байна эсвэл байхгүй байна.
                </p>
              ) : null}
              <ul className="divide-y divide-[color:var(--table-row-line)] rounded-md border border-[color:var(--table-row-line)] text-sm">
                {editProductList.length === 0 ? (
                  <li className="p-3 text-muted-foreground">Барааны мөр байхгүй</li>
                ) : (
                  editProductList.map((item, index) => (
                    <li
                      key={`${item.productId || 'legacy'}-${index}`}
                      className="flex items-center justify-between gap-2 px-3 py-2"
                    >
                      <span>
                        <span className="font-medium text-foreground">{item.productName}</span>
                        <span className="text-muted-foreground"> · {item.quantity} ш</span>
                        {!item.productId ? (
                          <span className="ml-1 text-xs text-amber-600">
                            (хуучин бичлэг)
                          </span>
                        ) : null}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 shrink-0 text-destructive hover:text-destructive"
                        onClick={() => handleEditDeleteProduct(index)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </li>
                  ))
                )}
              </ul>
              {editProductList.length > 0 ? (
                <p className="text-xs text-muted-foreground">
                  Нийт тоо: {productItemsToSummary(editProductList).number} ·{' '}
                  {productItemsToSummary(editProductList).goods}
                </p>
              ) : null}
            </div>
          </div>
        </AdminDrawer>
    </div>
  );
}