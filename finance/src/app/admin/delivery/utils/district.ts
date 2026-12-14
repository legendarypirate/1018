import { DISTRICT_NAMES } from '../constants/districts';
import type { Delivery } from '../types/delivery';

export function districtLabel(record: { dist_id?: number | null; is_rural?: boolean }): string {
  const id = Number(record.dist_id);
  if (DISTRICT_NAMES[id]) return DISTRICT_NAMES[id];
  return 'Орон нутаг';
}

export function districtAddress(record: Delivery): string {
  const name = districtLabel(record);
  const address = String(record.address || '').trim();
  return address ? `${name} · ${address}` : name;
}