const API_URL = process.env.NEXT_PUBLIC_API_URL || '';

function getAuthHeaders(): HeadersInit {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export interface DriverReportCashEntry {
  driverId: number;
  driverName: string | null;
  cash: number;
}

export async function fetchDriverReportCash(
  startDate: string,
  endDate: string
): Promise<DriverReportCashEntry[]> {
  const params = new URLSearchParams({
    start_date: startDate,
    end_date: endDate,
  });
  const response = await fetch(`${API_URL}/api/report/driver-cash?${params}`, {
    headers: getAuthHeaders(),
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Failed to fetch driver report cash');
  }
  return (result.data || []) as DriverReportCashEntry[];
}

export async function saveDriverReportCash(payload: {
  driver_id: number;
  start_date: string;
  end_date: string;
  cash: number;
}): Promise<void> {
  const response = await fetch(`${API_URL}/api/report/driver-cash`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Failed to save driver report cash');
  }
}

export async function markDeliveriesPaid(
  deliveryIds: number[],
  isPaid: boolean = true
): Promise<void> {
  const response = await fetch(`${API_URL}/api/delivery/mark-paid`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ delivery_ids: deliveryIds, is_paid: isPaid }),
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Failed to update delivery settlement status');
  }
}