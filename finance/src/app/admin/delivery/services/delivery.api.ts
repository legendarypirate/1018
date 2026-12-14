import type { Item } from '../types/delivery';

export const deliveryApiBase = () => process.env.NEXT_PUBLIC_API_URL ?? '';

export function getApiAuthHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function fetchDeliveryItems(deliveryId: number): Promise<Item[]> {
  try {
    const response = await fetch(`${deliveryApiBase()}/api/delivery/${deliveryId}/items`);
    if (!response.ok) {
      throw new Error(`Error fetching items: ${response.statusText}`);
    }
    const data = await response.json();
    if (data.success && Array.isArray(data.data)) {
      return data.data;
    }
    throw new Error('Invalid data format received');
  } catch (error) {
    console.error(error);
    return [];
  }
}

export async function fetchItemsMapForPrint(deliveryIds: number[]): Promise<Record<number, Item[]>> {
  const unique = [...new Set(deliveryIds)];
  if (unique.length === 0) return {};
  const results = await Promise.all(unique.map((id) => fetchDeliveryItems(id)));
  const map: Record<number, Item[]> = {};
  unique.forEach((id, index) => {
    map[id] = results[index];
  });
  return map;
}

export async function fetchWarehouseProducts(merchantId: number): Promise<{ id: string; name: string }[]> {
  const res = await fetch(`${deliveryApiBase()}/api/good?merchant_id=${merchantId}`);
  const json = await res.json();
  if (json.success) {
    return json.data.map((item: { id: number; name: string }) => ({
      id: item.id.toString(),
      name: item.name,
    }));
  }
  return [];
}