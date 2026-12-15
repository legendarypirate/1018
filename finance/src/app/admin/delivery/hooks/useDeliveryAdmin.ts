'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { toast } from 'sonner';
import { useSearchParams } from 'next/navigation';
import dayjs from 'dayjs';
import isSameOrAfter from 'dayjs/plugin/isSameOrAfter';
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore';
import type { FilterField } from '@/components/custom';
import { DEFAULT_DISTRICT_OPTIONS } from '../constants/districts';
import { emptyDeliveryForm } from '../utils/deliveryForm';
import { buildDeliveryTableRows } from '../utils/deliveryTable';
import { defaultMerchantId } from '../utils/merchant';
import { isPendingGoodsReturnStatus } from '../utils/deliveryStatus';
import { appendDeliveryListFilters, buildDeliveryListUrl } from '../utils/deliveryListUrl';
import {
  itemsToProductLines,
  legacyGoodsProductLine,
  productItemsToSummary,
  resolveEditLineItems,
} from '../utils/productLines';
import { fetchDeliveryItems, fetchWarehouseProducts } from '../services/delivery.api';
import { importDeliveriesFromExcelFile } from '../services/deliveryImport.service';
import type { Delivery, DeliveryHistory, DeliveryStatus, Item, ProductItem } from '../types/delivery';

dayjs.extend(isSameOrAfter);
dayjs.extend(isSameOrBefore);

export function useDeliveryAdmin() {
  const [selectedRowKeys, setSelectedRowKeys] = useState<number[]>([]);
  const [dateRange, setDateRange] = useState<[string, string]>(['', '']);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [createFields, setCreateFields] = useState(emptyDeliveryForm);
  const [editFields, setEditFields] = useState(emptyDeliveryForm);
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
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [products, setProducts] = useState<{ id: string; name: string }[]>([]);
  const [permissions, setPermissions] = useState<string[]>([]);

  const userData = typeof window !== 'undefined' ? localStorage.getItem('user') : null;
  const user = userData ? JSON.parse(userData) : null;
  const isMerchant = user?.role === 2;
  const username = typeof window !== 'undefined' ? localStorage.getItem('username') : null;

  const [expandedItems, setExpandedItems] = React.useState<Record<number, Item[] | null>>({});
    const [importErrorModalOpen, setImportErrorModalOpen] = useState(false);
  const [importErrorList, setImportErrorList] = useState<string[]>([]);
  const [importMissingGoodNames, setImportMissingGoodNames] = useState<string[]>([]);
  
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
const districts = DEFAULT_DISTRICT_OPTIONS;

const [districtFilter, setDistrictFilter] = useState<number | null>(null);

  const loadEditWarehouseProducts = async (merchantId: number) => {
    try {
      setEditProducts(await fetchWarehouseProducts(merchantId));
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
        const loaded = await fetchDeliveryItems(record.id);
        if (loaded.length > 0) {
          lineItems = itemsToProductLines(loaded);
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
        setIsStatusModal(false);
        setSelectedStatusId(null);
        setSelectedRowKeys([]);
        toast.success('Deliveries status changed successfully.');
        setRefreshKey((prev) => prev + 1);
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

      setRefreshKey((prev) => prev + 1);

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
  
        const url = buildDeliveryListUrl(process.env.NEXT_PUBLIC_API_URL ?? '', {
          page: pagination.current,
          pageSize: pagination.pageSize,
          isMerchant: userIsMerchant,
          merchantId,
          driverFilter,
          districtFilter,
          searchFilter,
          goodsNotTakenFilter,
          selectedStatuses,
          dateRange,
        });
  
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
  
  
  const deliveryTableRows = useMemo(
    () => buildDeliveryTableRows(deliveryData, expandedItems),
    [deliveryData, expandedItems],
  );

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

    if (key === 'search') {
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
      searchDebounceRef.current = setTimeout(() => {
        setSearchFilter(String(value ?? '').trim());
        resetListPage();
      }, 350);
      return;
    }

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

  
  const processExcelFile = async (file: File) => {
    try {
      const result = await importDeliveriesFromExcelFile(file);
      if (!result.ok) {
        if (result.kind === 'empty') {
          toast.error('Импортлох мөр олдсонгүй');
          return;
        }
        if (result.kind === 'errors') {
          setImportErrorList(result.errors);
          setImportMissingGoodNames(result.missingGoodNames);
          setImportErrorModalOpen(true);
          if (result.missingGoodNames.length > 0) {
            toast.error(`Олдоогүй барааны нэр: ${result.missingGoodNames.join(', ')}`);
          } else {
            toast.error(result.message || 'Импорт амжилтгүй');
          }
          return;
        }
        throw new Error(result.message);
      }
      toast.success(`${result.inserted} хүргэлт амжилттай импортлогдлоо`);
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
      void processExcelFile(file);
    }
  };

  const handleExcelImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.name.endsWith('.xlsx')) {
      void processExcelFile(file);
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
  const canToggleGoodBack =
    selectedDeliveriesForActions.length > 0 &&
    selectedDeliveriesForActions.every((d) =>
      isPendingGoodsReturnStatus(Number(d.status)),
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
        'Зөвхөн шинэ, хуваарилсан, хүргэсэн бус төлөвт Бараа авсан гэж тэмдэглэнэ',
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
      setSelectedRowKeys([]);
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
        setIsModalVisible(false);
        setSelectedDriverId(null);
        setSelectedRowKeys([]);
        toast.success('Deliveries allocated to the driver successfully.');
        setRefreshKey((prev) => prev + 1);
      } else {
        alert('Failed to allocate deliveries.');
      }
    } catch (error) {
      console.error('Error allocating deliveries:', error);
    }
  };

  const totalPages = Math.max(1, Math.ceil(pagination.total / pagination.pageSize) || 1);

  return {
    fileInputRef,
    selectedRowKeys,
    setSelectedRowKeys,
    dateRange,
    setDateRange,
    isModalVisible,
    setIsModalVisible,
    createFields,
    setCreateFields,
    editFields,
    setEditFields,
    deleteDialogOpen,
    setDeleteDialogOpen,
    isDrawerVisible,
    setIsDrawerVisible,
    merchants,
    deliveryData,
    drivers,
    selectedDriverId,
    setSelectedDriverId,
    pagination,
    setPagination,
    pullFromWarehouse,
    setPullFromWarehouse,
    productList,
    setProductList,
    selectedProduct,
    setSelectedProduct,
    quantity,
    setQuantity,
    productPrice,
    setProductPrice,
    refreshKey,
    setRefreshKey,
    goodsNotTakenFilter,
    setGoodsNotTakenFilter,
    goodsNotTakenCount,
    realdriver,
    isHistoryModal,
    setIsHistoryModal,
    deliveryHistory,
    historyLoading,
    selectStatusId,
    setSelectedStatusId,
    status,
    products,
    permissions,
    user,
    isMerchant,
    username,
    expandedItems,
    setExpandedItems,
    importErrorModalOpen,
    setImportErrorModalOpen,
    importErrorList,
    importMissingGoodNames,
    isPaid,
    setIsPaid,
    isRural,
    setIsRural,
    priceDisabled,
    isStatusModal,
    setIsStatusModal,
    isDistrictModal,
    setIsDistrictModal,
    selectDistrictId,
    setSelectDistrictId,
    selectedDelivery,
    isEditDrawerOpen,
    setIsEditDrawerOpen,
    editProductList,
    setEditProductList,
    editProducts,
    editSelectedProduct,
    setEditSelectedProduct,
    editQuantity,
    setEditQuantity,
    isImageModalVisible,
    setIsImageModalVisible,
    selectedImageUrl,
    districts,
    districtFilter,
  setDistrictFilter,
    statusList,
    selectedStatuses,
    setSelectedStatuses,
    selectedMerchantId,
    setSelectedMerchantId,
    driverFilter,
    setDriverFilter,
    searchFilter,
    filterDraft,
    setFilterDraft,
    listTab,
    setListTab,
    deliveryTableRows,
    deliveryFilterFields,
    hasActiveListFilters,
    showStaffColumns,
    allPageSelected,
    somePageSelected,
    totalPages,
    canToggleGoodBack,
    allSelectedGoodBack,
    selectedDeliveriesForActions,
    hasPermission,
    handleEditClick,
    handleViewImage,
    handleCloseImageModal,
    handleEditAddProduct,
    handleEditDeleteProduct,
    handleEdit,
    handleCloseEditDrawer,
    handleViewHistory,
    handleStatus,
    handeStatusChange,
    handleDistrictChange,
    handleDistrictFilterChange,
    handleDelete,
    confirmBulkDelete,
    applyFilterDraft,
    handleListFilterChange,
    clearListFilters,
    toggleAllPageDeliveries,
    toggleDeliverySelection,
    handleDeliveryButton,
    handleCheckboxChange,
    handleAddProduct,
    handleOk,
    handleDeleteProduct,
    toggleStatus,
    handleDrop,
    handleExcelImport,
    handleCloseDrawer,
    handleAllocateToDriver,
    handleDriverSelection,
    handleStatusSelection,
    handleToggleGoodBack,
    handleSaveAllocation,
    handleIsPaidChange,
    fetchDriver,
    handleRealDriverFilterChange,
  };
}

export type DeliveryAdminVM = ReturnType<typeof useDeliveryAdmin>;
