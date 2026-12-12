/** Matches backend resolveImportDistrict names + Excel dropdown */
export const DISTRICT_OPTIONS = [
  'Баянзүрх',
  'Хан-Уул',
  'Сүхбаатар',
  'Чингэлтэй',
  'Сонгинохайрхан',
  'Баянгол',
  'Орон нутаг',
];

export function districtListValidationFormula() {
  return `"${DISTRICT_OPTIONS.join(',')}"`;
}