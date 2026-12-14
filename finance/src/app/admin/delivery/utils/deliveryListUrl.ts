export type DeliveryListFilterOpts = {
  page: number;
  pageSize: number;
  isMerchant: boolean;
  merchantId?: number | null;
  driverFilter: number | null;
  districtFilter: number | null;
  searchFilter: string;
  goodsNotTakenFilter: boolean;
  selectedStatuses: number[];
  dateRange: [string, string];
};

export function appendDeliveryListFilters(
  url: string,
  opts: {
    isMerchant: boolean;
    merchantId?: number;
    driverFilter: number | null;
    districtFilter: number | null;
  },
): string {
  let next = url;
  if (opts.isMerchant && opts.merchantId) {
    next += `&merchant_id=${opts.merchantId}`;
  }
  if (opts.driverFilter) {
    next += `&driver_id=${opts.driverFilter}`;
  }
  if (opts.districtFilter) {
    next += `&dist_id=${opts.districtFilter}`;
  }
  return next;
}

export function buildDeliveryListUrl(baseUrl: string, opts: DeliveryListFilterOpts): string {
  let url = `${baseUrl}/api/delivery?page=${opts.page}&limit=${opts.pageSize}`;

  if (opts.isMerchant && opts.merchantId) {
    url += `&merchant_id=${opts.merchantId}`;
  }
  if (opts.districtFilter) {
    url += `&dist_id=${opts.districtFilter}`;
  }
  if (opts.driverFilter) {
    url += `&driver_id=${opts.driverFilter}`;
  }
  if (opts.searchFilter.trim()) {
    url += `&q=${encodeURIComponent(opts.searchFilter.trim())}`;
  }

  const ignoreDates = Boolean(opts.searchFilter.trim()) || opts.goodsNotTakenFilter;

  if (opts.goodsNotTakenFilter) {
    url += '&pending_goods_return=true';
  } else if (opts.selectedStatuses.length > 0) {
    url += `&status_ids=${opts.selectedStatuses.join(',')}`;
  }

  if (!ignoreDates && opts.dateRange[0] && opts.dateRange[1]) {
    url += `&start_date=${opts.dateRange[0]}`;
    url += `&end_date=${opts.dateRange[1]}`;
  }

  return url;
}