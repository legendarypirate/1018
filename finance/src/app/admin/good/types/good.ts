export interface Good {
  id: number;
  stock: number;
  in_delivery: number;
  delivered: number;
  name: string;
  price: number;
  image_url?: string | null;
  merchant_id: number;
  ware_id: number;
  createdAt: string;
  updatedAt: string;
  merchant: { id: number; username: string };
  ware: { id: number; name: string };
}

export interface GoodHistory {
  id: number;
  good_id: number;
  type: number;
  amount: number;
  stock_after?: number | null;
  in_delivery_after?: number | null;
  delivered_after?: number | null;
  delivery_status?: number | null;
  delivery_id: number | null;
  user_id: number | null;
  comment: string | null;
  createdAt: string;
  updatedAt: string;
  user?: { id: number; username: string } | null;
  delivery?: {
    id: number;
    delivery_id: string;
    phone?: string | null;
    address?: string | null;
    status: number;
    is_deleted?: boolean;
    status_name?: { id: number; status: string; color: string } | null;
    driver?: { id: number; username: string } | null;
  } | null;
}

export interface Ware { id: number; name: string }

export interface CreateGoodPayload {
  name: string;
  stock: number;
  merchant_id: number;
  ware_id: number;
  price: number;
}

export type GoodHistoryFilter = 'all' | 'create' | 'return' | 'delivered' | 'admin' | 'deleted';

export interface GoodHistoryQuery {
  page?: number;
  pageSize?: number;
  filter?: GoodHistoryFilter;
  phone?: string;
}

export interface GoodHistoryResponse {
  data: GoodHistory[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export type GoodStockBucket = 'stock' | 'in_delivery' | 'delivered';

export interface GoodDeliveryRow {
  id: number;
  delivery_id: string;
  phone: string;
  address: string;
  status: number;
  quantity: number;
  createdAt: string;
  delivery_date?: string | null;
  driver?: { id: number; username: string } | null;
  status_name?: { id: number; status: string; color: string } | null;
}

export interface GoodDeliveriesResponse {
  data: GoodDeliveryRow[];
  meta?: { total_quantity: number; count: number };
}

export interface GoodSalesReportRow {
  good_id: number;
  name: string;
  ware_name: string | null;
  price: number;
  quantity_sold: number;
  line_total: number;
}

export interface GoodSalesReportResponse {
  data: GoodSalesReportRow[];
  meta: {
    date: string;
    totals: { quantity_sold: number; line_total: number };
    item_count: number;
  };
}
