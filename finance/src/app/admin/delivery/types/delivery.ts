export interface Good {
  name: string;
}

export interface Item {
  id: number;
  good_id: number;
  quantity: number;
  good?: Good;
}

export interface DeliveryHistory {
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

export interface Delivery {
  id: number;
  merchant_id?: number;
  phone: string;
  address: string;
  status: number | string;
  price: number;
  comment: string;
  goods: string;
  number: string;
  image: string | null;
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

export interface DeliveryTableRow {
  key: string;
  delivery: Delivery;
  item?: Item;
  itemIndex: number;
  itemCount: number;
}

export interface DeliveryStatus {
  id: number;
  status: string;
  color: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProductItem {
  productId: string;
  productName: string;
  quantity: number;
  price: number;
}

export type DeliveryFormFields = {
  phone: string;
  address: string;
  price: string;
  goods: string;
  number: string;
  comment: string;
  dist_id: string;
  merchantId: string;
};

export type DistrictOption = { id: number; name: string };

export type IdName = { id: number; username: string };