import type { DeliveryFormFields } from '../types/delivery';

export const emptyDeliveryForm = (): DeliveryFormFields => ({
  phone: '',
  address: '',
  price: '',
  goods: '',
  number: '',
  comment: '',
  dist_id: '',
  merchantId: '',
});