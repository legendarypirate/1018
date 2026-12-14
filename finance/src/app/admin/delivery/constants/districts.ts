import type { DistrictOption } from '../types/delivery';

export const DISTRICT_NAMES: Record<number, string> = {
  1: 'Баянзүрх',
  2: 'Хан-Уул',
  3: 'Сүхбаатар',
  4: 'Чингэлтэй',
  5: 'Сонгинохайрхан',
  6: 'Баянгол',
  7: 'Орон нутаг',
};

export const DEFAULT_DISTRICT_OPTIONS: DistrictOption[] = [
  { id: 1, name: 'Баянзүрх' },
  { id: 2, name: 'Хан-Уул' },
  { id: 3, name: 'Сүхбаатар' },
  { id: 4, name: 'Чингэлтэй' },
  { id: 5, name: 'Сонгинохайрхан' },
  { id: 6, name: 'Баянгол' },
  { id: 7, name: 'Орон нутаг' },
];