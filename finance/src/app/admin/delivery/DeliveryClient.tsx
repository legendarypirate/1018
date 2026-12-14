'use client';

import { DeliveryAdminView } from './components/DeliveryAdminView';
import { useDeliveryAdmin } from './hooks/useDeliveryAdmin';

export default function DeliveryClient() {
  const vm = useDeliveryAdmin();
  return <DeliveryAdminView vm={vm} />;
}
