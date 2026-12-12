import {
  CreateGoodPayload,
  Good,
  GoodDeliveriesResponse,
  GoodHistoryQuery,
  GoodHistoryResponse,
  GoodSalesReportResponse,
  GoodStockBucket,
  Ware,
} from '../types/good';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '';

function getAuthHeaders(): HeadersInit {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function fetchGoods(): Promise<Good[]> {
  const response = await fetch(`${API_URL}/api/good`, { headers: getAuthHeaders() });
  const result = await response.json();
  if (result.success) return result.data;
  throw new Error(result.message || 'Бараа ачааллахад алдаа гарлаа');
}

export async function fetchWares(): Promise<Ware[]> {
  const response = await fetch(`${API_URL}/api/ware`, { headers: getAuthHeaders() });
  const result = await response.json();
  if (result.success) return result.data;
  throw new Error(result.message || 'Агуулах ачааллахад алдаа гарлаа');
}

export async function fetchDefaultMerchantId(): Promise<number> {
  const response = await fetch(`${API_URL}/api/user/merchant`, { headers: getAuthHeaders() });
  const result = await response.json();
  if (result.success && Array.isArray(result.data) && result.data.length > 0) {
    return result.data[0].id;
  }
  throw new Error('Дэлгүүр олдсонгүй');
}

export async function createGood(payload: CreateGoodPayload): Promise<Good> {
  const response = await fetch(`${API_URL}/api/good`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  const result = await response.json();
  if (result.success) return result.data;
  throw new Error(result.message || 'Бараа үүсгэхэд алдаа гарлаа');
}

async function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Файл уншихад алдаа гарлаа'));
    reader.readAsDataURL(file);
  });
}

export async function uploadGoodImage(id: number, file: File): Promise<Good> {
  const image = await readFileAsBase64(file);
  const response = await fetch(`${API_URL}/api/good/${id}/image`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ image }),
  });
  const result = await response.json();
  if (result.success) return result.data as Good;
  throw new Error(result.message || 'Зураг байршуулахад алдаа гарлаа');
}

export async function clearGoodImage(id: number): Promise<Good> {
  const response = await fetch(`${API_URL}/api/good/${id}`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: JSON.stringify({ image_url: null }),
  });
  const result = await response.json();
  if (result.success) return result.data as Good;
  throw new Error(result.message || 'Зураг устгахад алдаа гарлаа');
}

export async function updateGoodPrice(id: number, price: number): Promise<Good> {
  const response = await fetch(`${API_URL}/api/good/${id}`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: JSON.stringify({ price }),
  });
  const result = await response.json();
  if (result.success) return result.data;
  throw new Error(result.message || 'Үнэ шинэчлэхэд алдаа гарлаа');
}

export async function deleteGood(goodId: number): Promise<void> {
  const response = await fetch(`${API_URL}/api/good/${goodId}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  const result = await response.json();
  if (!result.success && !response.ok) {
    throw new Error(result.message || 'Устгахад алдаа гарлаа');
  }
}

export async function updateStock(payload: { id: number; type: number; amount: number }): Promise<Good> {
  const response = await fetch(`${API_URL}/api/good/${payload.id}/stock`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: JSON.stringify({ id: payload.id, type: payload.type, amount: Number(payload.amount) }),
  });
  const result = await response.json();
  if (result.success) return result.data;
  throw new Error(result.message || 'Үлдэгдэл шинэчлэхэд алдаа гарлаа');
}

export async function fetchGoodHistory(goodId: number, query: GoodHistoryQuery = {}): Promise<GoodHistoryResponse> {
  const params = new URLSearchParams();
  params.set('page', String(query.page ?? 1));
  params.set('pageSize', String(query.pageSize ?? 25));
  params.set('filter', query.filter ?? 'all');
  if (query.phone?.trim()) params.set('phone', query.phone.trim());

  const response = await fetch(`${API_URL}/api/good/${goodId}/history?${params.toString()}`, {
    headers: getAuthHeaders(),
  });
  const result = await response.json();
  if (result.success) {
    return {
      data: result.data || [],
      pagination: result.pagination || {
        page: 1,
        pageSize: query.pageSize ?? 25,
        total: (result.data || []).length,
        totalPages: 1,
      },
    };
  }
  throw new Error(result.message || 'Түүх ачааллахад алдаа гарлаа');
}

export async function fetchGoodSalesReport(
  date: string,
  merchantId?: number,
): Promise<GoodSalesReportResponse> {
  const params = new URLSearchParams();
  params.set('date', date);
  if (merchantId) params.set('merchant_id', String(merchantId));

  const response = await fetch(`${API_URL}/api/good/sales-report?${params.toString()}`, {
    headers: getAuthHeaders(),
  });
  const result = await response.json();
  if (result.success) {
    return { data: result.data || [], meta: result.meta };
  }
  throw new Error(result.message || 'Барааны тайлан ачааллахад алдаа гарлаа');
}

export interface GoodImportPayload {
  name: string;
  price: number;
  stock: number;
}

export async function importGoodsBulk(
  merchantId: number,
  goods: GoodImportPayload[],
): Promise<{ inserted: number; data: Good[] }> {
  const response = await fetch(`${API_URL}/api/good/import`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ merchant_id: merchantId, goods }),
  });
  const result = await response.json();
  if (result.success) {
    return { inserted: result.inserted ?? goods.length, data: result.data || [] };
  }
  const err = new Error(result.message || 'Бараа импортлоход алдаа гарлаа') as Error & { errors?: string[] };
  if (Array.isArray(result.errors)) err.errors = result.errors;
  throw err;
}

export async function fetchGoodDeliveries(goodId: number, type: GoodStockBucket): Promise<GoodDeliveriesResponse> {
  const response = await fetch(`${API_URL}/api/good/${goodId}/deliveries?type=${encodeURIComponent(type)}`, {
    headers: getAuthHeaders(),
  });
  const result = await response.json();
  if (result.success) return { data: result.data || [], meta: result.meta };
  throw new Error(result.message || 'Хүргэлт ачааллахад алдаа гарлаа');
}
