'use client';

import React from 'react';
import dayjs from 'dayjs';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  tableCardClass,
  CreateButton,
  EditButton,
  ExportButton,
  HistoryButton,
  ImportButton,
  MCheckbox,
  MInput,
  MSelect,
  MSearchableSelect,
  MFilters,
  MTable,
  TableFooter,
  Tabs,
  MTableBody,
  MTableCell,
  MTableHead,
  MTableHeader,
  MTableRow,
  ViewButton,
} from '@/components/custom';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { AdminDrawer } from '@/components/admin';
import { districtLabel } from '../utils/district';
import { productItemsToSummary } from '../utils/productLines';
import { exportSelectedDeliveriesToExcel, printSelectedDeliveries } from '../utils/deliveryPrintExport';
import type { DeliveryAdminVM } from '../hooks/useDeliveryAdmin';

type Props = { vm: DeliveryAdminVM };

export function DeliveryAdminView({ vm }: Props) {
  const {
    fileInputRef,
    selectedRowKeys,
    setSelectedRowKeys,
    isModalVisible,
    setIsModalVisible,
    createFields,
    setCreateFields,
    editFields,
    setEditFields,
    deleteDialogOpen,
    setDeleteDialogOpen,
    isDrawerVisible,
    merchants,
    deliveryData,
    drivers,
    selectedDriverId,
    pagination,
    setPagination,
    pullFromWarehouse,
    products,
    productList,
    selectedProduct,
    setSelectedProduct,
    quantity,
    setQuantity,
    productPrice,
    setProductPrice,
    goodsNotTakenFilter,
    setGoodsNotTakenFilter,
    goodsNotTakenCount,
    isHistoryModal,
    setIsHistoryModal,
    deliveryHistory,
    historyLoading,
    selectStatusId,
    status,
    permissions,
    isMerchant,
    username,
    importErrorModalOpen,
    setImportErrorModalOpen,
    importErrorList,
    importMissingGoodNames,
    isPaid,
    isRural,
    setIsRural,
    priceDisabled,
    isStatusModal,
    setIsStatusModal,
    isDistrictModal,
    setIsDistrictModal,
    selectDistrictId,
    setSelectDistrictId,
    isEditDrawerOpen,
    editProductList,
    editProducts,
    editSelectedProduct,
    setEditSelectedProduct,
    editQuantity,
    setEditQuantity,
    isImageModalVisible,
    setIsImageModalVisible,
    selectedImageUrl,
    districts,
    setDistrictFilter,
    setFilterDraft,
    statusList,
    selectedStatuses,
    selectedMerchantId,
    setDriverFilter,
    filterDraft,
    listTab,
    setListTab,
    deliveryTableRows,
    deliveryFilterFields,
    hasActiveListFilters,
    showStaffColumns,
    allPageSelected,
    somePageSelected,
    totalPages,
    canToggleGoodBack,
    allSelectedGoodBack,
    hasPermission,
    handleEditClick,
    handleViewImage,
    handleCloseImageModal,
    handleEditAddProduct,
    handleEditDeleteProduct,
    handleEdit,
    handleCloseEditDrawer,
    handleViewHistory,
    handleStatus,
    handeStatusChange,
    handleDistrictChange,
    handleDelete,
    confirmBulkDelete,
    applyFilterDraft,
    handleListFilterChange,
    clearListFilters,
    toggleAllPageDeliveries,
    toggleDeliverySelection,
    handleDeliveryButton,
    handleCheckboxChange,
    handleAddProduct,
    handleOk,
    handleDeleteProduct,
    toggleStatus,
    handleExcelImport,
    handleCloseDrawer,
    handleAllocateToDriver,
    handleDriverSelection,
    handleStatusSelection,
    handleToggleGoodBack,
    handleSaveAllocation,
    handleIsPaidChange,
    fetchDriver,
  } = vm;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 pb-20" onFocusCapture={() => void fetchDriver()}>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-lg font-semibold tracking-tight">Хүргэлт</h1>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
          {hasPermission('delivery:excel_import_delivery') && (
            <ImportButton type="button" text="Импорт" tooltip={false} onClick={() => fileInputRef.current?.click()} />
          )}
          {hasPermission('delivery:excel_import_delivery') && (
            <ExportButton
              text="Template"
              tooltip={false}
              onClick={() => {
                window.location.href = '/delivery_import_template.xlsx';
              }}
            />
          )}
          <CreateButton text="Хүргэлт нэмэх" tooltip={false} onClick={handleDeliveryButton} />
        </div>
      </div>

      <Tabs
        tabs={[{ id: 'list', label: 'Жагсаалт' }]}
        activeTab={listTab}
        onChange={setListTab}
      />

      <MFilters
        dense
        liveSearch
        className="delivery-admin-filters border-[color:var(--neon-green)]/35 bg-neon/[0.06]"
        fields={deliveryFilterFields}
        values={filterDraft}
        onChange={handleListFilterChange}
        onSearch={applyFilterDraft}
        onClear={clearListFilters}
        hasActiveFilters={hasActiveListFilters}
      >
        {statusList.length > 0 ? (
          <>
            <span className="shrink-0 text-[11px] font-medium text-muted-foreground">Төлөв:</span>
            {statusList.map((status) => (
              <button
                key={status.id}
                type="button"
                onClick={() => {
                  toggleStatus(status.id);
                  setPagination((p) => ({ ...p, current: 1 }));
                }}
                className="shrink-0 rounded-full focus-visible:ring-2 focus-visible:ring-neon/40"
              >
                <Badge
                  style={{ backgroundColor: status.color }}
                  className={cn(
                    'inline-flex cursor-pointer select-none items-center rounded-full border px-2.5 py-0.5 text-xs text-white',
                    selectedStatuses.includes(status.id) ? 'border-neon ring-1 ring-neon/50' : 'border-transparent',
                  )}
                >
                  {status.status}
                </Badge>
              </button>
            ))}
            <Button
              type="button"
              size="sm"
              variant={goodsNotTakenFilter ? 'default' : 'outline'}
              className={cn(
                'h-7 shrink-0 rounded-full text-xs',
                goodsNotTakenFilter && 'bg-amber-600 text-white hover:bg-amber-700',
              )}
              onClick={() => {
                setGoodsNotTakenFilter((prev) => {
                  const next = !prev;
                  if (next) {
                    setDriverFilter(null);
                    setDistrictFilter(null);
                    setFilterDraft((d) => ({
                      ...d,
                      driverId: null,
                      districtId: null,
                    }));
                  }
                  return next;
                });
                setSelectedRowKeys([]);
                setPagination((p) => ({ ...p, current: 1 }));
              }}
            >
              Аваагүй бараа
              {typeof goodsNotTakenCount === 'number' ? ` (${goodsNotTakenCount})` : ''}
            </Button>
          </>
        ) : null}
      </MFilters>

        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx, .xls"
          className="hidden"
          onChange={handleExcelImport}
        />

        <div className="flex min-h-0 flex-1 flex-col">
          <div className={cn('min-h-[320px] flex-1 overflow-auto', tableCardClass, 'rounded-b-none border-b-0')}>
          <MTable>
            <MTableHeader className="sticky top-0 z-20">
              <MTableRow>
                <MTableHead className="w-[3%] text-center">
                  <MCheckbox
                    checked={allPageSelected ? true : somePageSelected ? 'indeterminate' : false}
                    onCheckedChange={(v) => toggleAllPageDeliveries(v)}
                  />
                </MTableHead>
                <MTableHead>Үүссэн огноо</MTableHead>
                <MTableHead>Хүргэсэн огноо</MTableHead>
                <MTableHead>Дүүрэг</MTableHead>
                <MTableHead>Бараа</MTableHead>
                <MTableHead className="w-[72px]">Тоо</MTableHead>
                <MTableHead>Утас</MTableHead>
                <MTableHead>Хаяг</MTableHead>
                <MTableHead>Төлөв</MTableHead>
                <MTableHead>Үнэ</MTableHead>
                <MTableHead>Тайлбар</MTableHead>
                {showStaffColumns && <MTableHead>Ж/тайлбар</MTableHead>}
                {showStaffColumns && <MTableHead>Жолооч нэр</MTableHead>}
                {showStaffColumns && (
                  <MTableHead className="sticky right-0 z-20 min-w-[108px] bg-[color:var(--table-header-bg)] shadow-[-4px_0_12px_-8px_hsl(0_0%_0%/0.06)]">
                    Үйлдэл
                  </MTableHead>
                )}
              </MTableRow>
            </MTableHeader>
            <MTableBody>
              {deliveryTableRows.length === 0 ? (
                <MTableRow>
                  <MTableCell
                    colSpan={showStaffColumns ? 14 : 11}
                    className="h-24 text-center text-muted-foreground"
                  >
                    Мэдээлэл байхгүй
                  </MTableCell>
                </MTableRow>
              ) : (
                deliveryTableRows.map((record) => (
                  <MTableRow
                    key={record.key}
                    className={cn(
                      record.delivery.is_paid && 'paid-row',
                      record.delivery.is_good_back &&
                        'bg-emerald-300/72 hover:bg-emerald-300/85 dark:bg-emerald-900/35 dark:hover:bg-emerald-900/45',
                    )}
                  >
                    {record.itemIndex === 0 ? (
                      <MTableCell rowSpan={record.itemCount} className="text-center align-middle">
                        <MCheckbox
                          checked={selectedRowKeys.includes(record.delivery.id)}
                          onCheckedChange={(checked) =>
                            toggleDeliverySelection(record.delivery.id, checked)
                          }
                        />
                      </MTableCell>
                    ) : null}
                    {record.itemIndex === 0 ? (
                      <MTableCell rowSpan={record.itemCount} className="align-middle">
                        {dayjs(record.delivery.createdAt).format('YYYY-MM-DD hh:mm A')}
                      </MTableCell>
                    ) : null}
                    {record.itemIndex === 0 ? (
                      <MTableCell rowSpan={record.itemCount} className="align-middle">
                        {record.delivery.delivered_at
                          ? dayjs(record.delivery.delivered_at).format('YYYY-MM-DD hh:mm A')
                          : '-'}
                      </MTableCell>
                    ) : null}
                    {record.itemIndex === 0 ? (
                      <MTableCell
                        rowSpan={record.itemCount}
                        className="align-middle font-semibold text-[color:var(--neon-green-dim)]"
                      >
                        {districtLabel(record.delivery)}
                      </MTableCell>
                    ) : null}
                    <MTableCell>
                      {record.item?.good?.name || record.delivery.goods || (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </MTableCell>
                    <MTableCell>{record.item?.quantity ?? record.delivery.number ?? '—'}</MTableCell>
                    {record.itemIndex === 0 ? (
                      <MTableCell rowSpan={record.itemCount} className="align-middle font-medium">
                        {record.delivery.phone}
                      </MTableCell>
                    ) : null}
                    {record.itemIndex === 0 ? (
                      <MTableCell rowSpan={record.itemCount} className="align-middle whitespace-normal font-normal">
                        {record.delivery.address}
                      </MTableCell>
                    ) : null}
                    {record.itemIndex === 0 ? (
                      <MTableCell rowSpan={record.itemCount} className="align-middle">
                        <Badge style={{ backgroundColor: record.delivery.status_name?.color }} className="text-white border-0">
                          {record.delivery.status_name?.status}
                        </Badge>
                      </MTableCell>
                    ) : null}
                    {record.itemIndex === 0 ? (
                      <MTableCell rowSpan={record.itemCount} className="align-middle">
                        {record.delivery.price}
                      </MTableCell>
                    ) : null}
                    {record.itemIndex === 0 ? (
                      <MTableCell rowSpan={record.itemCount} className="align-middle">
                        {record.delivery.comment || '—'}
                      </MTableCell>
                    ) : null}
                    {showStaffColumns && record.itemIndex === 0 ? (
                      <MTableCell rowSpan={record.itemCount} className="align-middle font-normal">
                        <span
                          title={record.delivery.driver_comment || ''}
                          className={
                            record.delivery.driver_comment ? 'text-sky-400' : 'text-muted-foreground'
                          }
                        >
                          {record.delivery.driver_comment || 'Тайлбаргүй'}
                        </span>
                      </MTableCell>
                    ) : null}
                    {showStaffColumns && record.itemIndex === 0 ? (
                      <MTableCell rowSpan={record.itemCount} className="align-middle">
                        {record.delivery.driver?.username || '-'}
                      </MTableCell>
                    ) : null}
                    {showStaffColumns && record.itemIndex === 0 ? (
                      <MTableCell
                        rowSpan={record.itemCount}
                        className={cn(
                          'sticky right-0 z-10 align-middle bg-inherit shadow-[-6px_0_10px_-8px_hsl(var(--border))]',
                        )}
                      >
                        <div className="flex items-center gap-1">
                          {record.delivery.image ? (
                            <ViewButton
                              text={false}
                              size="icon-sm"
                              tooltip="Зураг"
                              onClick={() => handleViewImage(record.delivery.image!)}
                            />
                          ) : null}
                          <EditButton
                            text={false}
                            size="icon-sm"
                            onClick={() => handleEditClick(record.delivery)}
                          />
                          <HistoryButton
                            disabled={historyLoading}
                            onClick={() => handleViewHistory(record.delivery.id)}
                          />
                        </div>
                      </MTableCell>
                    ) : null}
                  </MTableRow>
                ))
              )}
            </MTableBody>
          </MTable>
          </div>
          <TableFooter
            className={cn('rounded-b-lg rounded-t-none', tableCardClass)}
            total={pagination.total}
            page={pagination.current}
            totalPages={totalPages}
            pageSize={pagination.pageSize}
            pageSizeOptions={[100, 200, 300, 500]}
            onPageSizeChange={(pageSize) =>
              setPagination((prev) => ({ ...prev, current: 1, pageSize }))
            }
            onPageChange={(page) => setPagination((prev) => ({ ...prev, current: page }))}
          />
        </div>

        <Dialog open={importErrorModalOpen} onOpenChange={setImportErrorModalOpen}>
          <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Импортын алдаа</DialogTitle>
            </DialogHeader>
            {importMissingGoodNames.length > 0 && (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">
                <p className="font-medium mb-2">Олдоогүй барааны нэр (агуулахад бүртгэгдээгүй)</p>
                <ul className="list-disc pl-5">
                  {importMissingGoodNames.map((name) => (
                    <li key={name}>
                      <strong>{name}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="text-sm">Дараах алдаануудыг зассны дараа дахин импорт хийнэ үү:</p>
            <ul className="max-h-80 overflow-auto list-disc pl-5 text-sm">
              {importErrorList.map((err, idx) => (
                <li key={`${idx}-${err}`} className="mb-1.5">
                  {err}
                </li>
              ))}
            </ul>
            <DialogFooter>
              <Button type="button" onClick={() => setImportErrorModalOpen(false)}>
                Ойлголоо
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AdminDrawer
          title="Хүргэлт үүсгэх"
          description="Хүргэлтийн үндсэн мэдээлэл оруулна уу"
          open={isDrawerVisible}
          onClose={handleCloseDrawer}
          onSubmit={() => void handleOk()}
          submitText="Үүсгэх"
        >
          <div className="space-y-5">
            <div className="rounded-lg border border-[color:var(--table-row-line)] bg-muted/30 px-3 py-2.5 text-sm">
              <span className="text-xs text-muted-foreground">Дэлгүүр</span>
              <p className="font-medium">
                {isMerchant
                  ? username
                  : (merchants.find((m) => m.id === selectedMerchantId)?.username ?? '1018')}
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-1">
                <Label htmlFor="create-phone" className="text-xs text-muted-foreground">
                  Утас
                </Label>
                <MInput
                  id="create-phone"
                  className="h-9 text-sm"
                  placeholder="Утасны дугаар"
                  value={createFields.phone}
                  onChange={(e) => setCreateFields((p) => ({ ...p, phone: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-1">
                <Label className="text-xs text-muted-foreground">Дүүрэг</Label>
                <MSelect
                  triggerClassName="h-9 text-sm"
                  placeholder="Дүүрэг сонгох"
                  value={createFields.dist_id || null}
                  onValueChange={(v) => {
                    setCreateFields((p) => ({ ...p, dist_id: v ?? '' }));
                    setIsRural(Number(v) === 7);
                  }}
                  options={districts.map((d) => ({ value: String(d.id), label: d.name }))}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="create-address" className="text-xs text-muted-foreground">
                  Хаяг
                </Label>
                <MInput
                  id="create-address"
                  className="h-9 text-sm"
                  placeholder="Бүтэн хаяг"
                  value={createFields.address}
                  onChange={(e) => setCreateFields((p) => ({ ...p, address: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="create-price" className="text-xs text-muted-foreground">
                  Үнэ
                </Label>
                <MInput
                  id="create-price"
                  className="h-9 text-sm"
                  type="number"
                  placeholder="Үнэ (₮)"
                  disabled={priceDisabled}
                  value={createFields.price}
                  onChange={(e) => setCreateFields((p) => ({ ...p, price: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="create-number" className="text-xs text-muted-foreground">
                  Тоо
                </Label>
                <MInput
                  id="create-number"
                  className="h-9 text-sm"
                  placeholder="Тоо ширхэг"
                  value={createFields.number}
                  onChange={(e) => setCreateFields((p) => ({ ...p, number: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="create-goods" className="text-xs text-muted-foreground">
                  Бараа
                </Label>
                <MInput
                  id="create-goods"
                  className="h-9 text-sm"
                  placeholder="Барааны нэр / товч тайлбар"
                  value={createFields.goods}
                  onChange={(e) => setCreateFields((p) => ({ ...p, goods: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="create-comment" className="text-xs text-muted-foreground">
                  Тайлбар
                </Label>
                <MInput
                  id="create-comment"
                  className="h-9 text-sm"
                  placeholder="Нэмэлт тайлбар"
                  value={createFields.comment}
                  onChange={(e) => setCreateFields((p) => ({ ...p, comment: e.target.value }))}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-3 rounded-lg border border-[color:var(--table-row-line)] bg-muted/20 px-3 py-3">
              <MCheckbox
                id="is-paid"
                checked={isPaid}
                onCheckedChange={(c) => handleIsPaidChange(c)}
                label="Тооцоо хийсэн"
              />
              <MCheckbox id="is-rural" checked={isRural} onCheckedChange={(c) => setIsRural(c)} label="Орон нутаг" />
              <MCheckbox
                id="pull-warehouse"
                checked={pullFromWarehouse}
                onCheckedChange={() => handleCheckboxChange()}
                label="Агуулахаас бараа татах"
              />
            </div>

            {pullFromWarehouse && (
              <div className="space-y-3 rounded-lg border border-[color:var(--table-row-line)] bg-muted/10 p-4">
                <p className="text-xs font-medium text-muted-foreground">Агуулахын бараа</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-end">
                  <div className="sm:col-span-8">
                    <MSearchableSelect
                      triggerClassName="h-9 w-full text-sm"
                      placeholder="Бараа сонгох"
                      searchPlaceholder="Бараа хайх…"
                      value={selectedProduct}
                      onValueChange={setSelectedProduct}
                      options={products.map((p) => ({ value: String(p.id), label: p.name }))}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <MInput
                      type="number"
                      className="h-9 text-sm"
                      min={1}
                      value={String(quantity)}
                      onChange={(e) => setQuantity(Number(e.target.value) || 1)}
                      placeholder="Тоо"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <MInput
                      type="number"
                      className="h-9 text-sm"
                      min={0}
                      value={String(productPrice)}
                      onChange={(e) => setProductPrice(Number(e.target.value) || 0)}
                      placeholder="Үнэ"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Button
                      type="button"
                      size="sm"
                      className="h-9 w-full bg-neon/85 text-white hover:bg-neon"
                      onClick={handleAddProduct}
                    >
                      <Plus className="mr-1 h-4 w-4" />
                      Нэмэх
                    </Button>
                  </div>
                </div>
                <ul className="divide-y divide-[color:var(--table-row-line)] rounded-md border border-[color:var(--table-row-line)] text-sm">
                  {productList.length === 0 ? (
                    <li className="p-3 text-muted-foreground">Бараа нэмэгдээгүй</li>
                  ) : (
                    productList.map((item) => (
                      <li
                        key={item.productId}
                        className="flex items-center justify-between gap-2 px-3 py-2.5"
                      >
                        <span className="text-muted-foreground">
                          <span className="font-medium text-foreground">{item.productName}</span>
                          {' · '}
                          {item.quantity} ш · {item.price.toLocaleString()} ₮
                        </span>
                        <Button
                          type="button"
                          variant="destructive"
                          size="icon"
                          className="h-8 w-8 shrink-0"
                          onClick={() => handleDeleteProduct(item.productId)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            )}
          </div>
        </AdminDrawer>
      {/* Fixed Bottom Section */}
      {hasPermission('delivery:excel_import_delivery') && (


      <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-card/95 backdrop-blur px-6 py-4 shadow-lg">
        <div className="flex flex-wrap items-center gap-2">
          <div>
            {selectedRowKeys.length} item(s) selected
          </div>
          <Button
            type="button"
            onClick={handleAllocateToDriver}
            disabled={selectedRowKeys.length === 0}
          >
            Allocate to Driver
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleDelete(); }}
            disabled={selectedRowKeys.length === 0}
          >
            Устгах
          </Button>
          <Button
            type="button"
            onClick={handleStatus}
            disabled={selectedRowKeys.length === 0}
          >
            Төлөв солих
          </Button>
          <Button
            type="button"
            variant={allSelectedGoodBack ? 'default' : 'outline'}
            className={
              allSelectedGoodBack ? 'bg-green-600 text-white hover:bg-green-700' : undefined
            }
            onClick={handleToggleGoodBack}
            disabled={!canToggleGoodBack}
          >
            Бараа авсан
          </Button>
          <Button
            type="button"
            onClick={() => setIsDistrictModal(true)}
            disabled={selectedRowKeys.length === 0}
          >
            Дүүрэг солих
          </Button>
<Button
  type="button"
  disabled={selectedRowKeys.length === 0}
  onClick={() => {
    void printSelectedDeliveries(deliveryData, selectedRowKeys).catch((error) => {
      console.error('Print error:', error);
      toast.error('Failed to load items for printing');
    });
  }}
>
  Print Selected
</Button>
<Button
  type="button"
  variant="outline"
  disabled={selectedRowKeys.length === 0}
  onClick={() => {
    void exportSelectedDeliveriesToExcel(deliveryData, selectedRowKeys).catch((error) => {
      console.error('Excel export error:', error);
      toast.error('Excel экспортлоход алдаа гарлаа');
    });
  }}
>
  Export Excel
</Button>
        </div>
      </div>
      )}

        <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                Та {selectedRowKeys.length} ширхэг хүргэлтийг устгахдаа итгэлтэй байна уу?
              </DialogTitle>
            </DialogHeader>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDeleteDialogOpen(false)}>
                Үгүй
              </Button>
              <Button type="button" variant="destructive" onClick={() => void confirmBulkDelete()}>
                Тийм
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={isModalVisible} onOpenChange={setIsModalVisible}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Select Driver</DialogTitle>
            </DialogHeader>
            <Select
              value={selectedDriverId ? String(selectedDriverId) : undefined}
              onValueChange={(v) => handleDriverSelection(Number(v))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a driver" />
              </SelectTrigger>
              <SelectContent>
                {drivers.map((driver) => (
                  <SelectItem key={driver.id} value={String(driver.id)}>
                    {driver.username}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsModalVisible(false)}>
                Cancel
              </Button>
              <Button type="button" onClick={() => void handleSaveAllocation()}>
                Save
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog
          open={isDistrictModal}
          onOpenChange={(open) => {
            setIsDistrictModal(open);
            if (!open) setSelectDistrictId(null);
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Дүүрэг солих</DialogTitle>
            </DialogHeader>
            <Select
              value={selectDistrictId ? String(selectDistrictId) : undefined}
              onValueChange={(v) => setSelectDistrictId(Number(v))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Дүүрэг сонгох" />
              </SelectTrigger>
              <SelectContent>
                {districts.map((district) => (
                  <SelectItem key={district.id} value={String(district.id)}>
                    {district.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsDistrictModal(false)}>
                Цуцлах
              </Button>
              <Button type="button" onClick={() => void handleDistrictChange()}>
                Хадгалах
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={isStatusModal} onOpenChange={setIsStatusModal}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Select status</DialogTitle>
            </DialogHeader>
            <Select
              value={selectStatusId ? String(selectStatusId) : undefined}
              onValueChange={(v) => handleStatusSelection(Number(v))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a status" />
              </SelectTrigger>
              <SelectContent>
                {status.map((stat) => (
                  <SelectItem key={stat.id} value={String(stat.id)}>
                    {stat.status}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsStatusModal(false)}>
                Cancel
              </Button>
              <Button type="button" onClick={() => void handeStatusChange()}>
                Save
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={isHistoryModal} onOpenChange={setIsHistoryModal}>
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle>Delivery History</DialogTitle>
            </DialogHeader>
            {deliveryHistory.length === 0 ? (
              <p>No history found</p>
            ) : (
              <div className="rounded-md border border-border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Driver</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {deliveryHistory.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell>{dayjs(row.createdAt).format('YYYY-MM-DD HH:mm')}</TableCell>
                        <TableCell>
                          <Badge
                            style={{ backgroundColor: row.status_name.color }}
                            className="text-white border-0"
                          >
                            {row.status_name.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {row.driver
                            ? `${row.driver.username} (${row.driver.phone})`
                            : '-'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
            <DialogFooter>
              <Button type="button" onClick={() => setIsHistoryModal(false)}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={isImageModalVisible} onOpenChange={setIsImageModalVisible}>
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle>Хүргэлтийн зураг</DialogTitle>
            </DialogHeader>
            {selectedImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={selectedImageUrl}
                alt="Delivery"
                className="mx-auto max-h-[70vh] w-full object-contain"
              />
            ) : null}
            <DialogFooter>
              <Button type="button" onClick={handleCloseImageModal}>
                Хаах
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AdminDrawer
          title="Хүргэлт засах"
          description="Үндсэн мэдээлэл болон агуулахын барааны жагсаалт"
          open={isEditDrawerOpen}
          onClose={handleCloseEditDrawer}
          onSubmit={() => void handleEdit()}
          submitText="Хадгалах"
        >
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="edit-phone" className="text-xs text-muted-foreground">
                  Утас
                </Label>
                <MInput
                  id="edit-phone"
                  className="h-9 text-sm"
                  value={editFields.phone}
                  onChange={(e) => setEditFields((p) => ({ ...p, phone: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Дүүрэг</Label>
                <MSelect
                  triggerClassName="h-9 text-sm"
                  placeholder="Дүүрэг сонгох"
                  value={editFields.dist_id || null}
                  onValueChange={(v) => setEditFields((p) => ({ ...p, dist_id: v ?? '' }))}
                  options={districts.map((d) => ({ value: String(d.id), label: d.name }))}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="edit-address" className="text-xs text-muted-foreground">
                  Хаяг
                </Label>
                <MInput
                  id="edit-address"
                  className="h-9 text-sm"
                  value={editFields.address}
                  onChange={(e) => setEditFields((p) => ({ ...p, address: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-price" className="text-xs text-muted-foreground">
                  Үнэ
                </Label>
                <MInput
                  id="edit-price"
                  className="h-9 text-sm"
                  type="number"
                  value={editFields.price}
                  onChange={(e) => setEditFields((p) => ({ ...p, price: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-comment" className="text-xs text-muted-foreground">
                  Тайлбар
                </Label>
                <MInput
                  id="edit-comment"
                  className="h-9 text-sm"
                  value={editFields.comment}
                  onChange={(e) => setEditFields((p) => ({ ...p, comment: e.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-3 rounded-lg border border-[color:var(--table-row-line)] bg-muted/10 p-4">
              <p className="text-xs font-medium text-muted-foreground">Бараа (олон мөр)</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-end">
                  <div className="sm:col-span-8">
                    <MSearchableSelect
                      triggerClassName="h-9 w-full text-sm"
                      placeholder="Бараа сонгох"
                      searchPlaceholder="Бараа хайх…"
                      value={editSelectedProduct}
                      onValueChange={setEditSelectedProduct}
                      disabled={editProducts.length === 0}
                      options={editProducts.map((p) => ({ value: String(p.id), label: p.name }))}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <MInput
                      type="number"
                      className="h-9 text-sm"
                      min={1}
                      value={String(editQuantity)}
                      onChange={(e) => setEditQuantity(Number(e.target.value) || 1)}
                      placeholder="Тоо"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Button
                      type="button"
                      size="sm"
                      className="h-9 w-full bg-neon/85 text-white hover:bg-neon"
                      onClick={handleEditAddProduct}
                    >
                      <Plus className="mr-1 h-4 w-4" />
                      Нэмэх
                    </Button>
                  </div>
                </div>
              {editProducts.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Агуулахын бараа ачаалагдаж байна эсвэл байхгүй байна.
                </p>
              ) : null}
              <ul className="divide-y divide-[color:var(--table-row-line)] rounded-md border border-[color:var(--table-row-line)] text-sm">
                {editProductList.length === 0 ? (
                  <li className="p-3 text-muted-foreground">Барааны мөр байхгүй</li>
                ) : (
                  editProductList.map((item, index) => (
                    <li
                      key={`${item.productId || 'legacy'}-${index}`}
                      className="flex items-center justify-between gap-2 px-3 py-2"
                    >
                      <span>
                        <span className="font-medium text-foreground">{item.productName}</span>
                        <span className="text-muted-foreground"> · {item.quantity} ш</span>
                        {!item.productId ? (
                          <span className="ml-1 text-xs text-amber-600">
                            (хуучин бичлэг)
                          </span>
                        ) : null}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 shrink-0 text-destructive hover:text-destructive"
                        onClick={() => handleEditDeleteProduct(index)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </li>
                  ))
                )}
              </ul>
              {editProductList.length > 0 ? (
                <p className="text-xs text-muted-foreground">
                  Нийт тоо: {productItemsToSummary(editProductList).number} ·{' '}
                  {productItemsToSummary(editProductList).goods}
                </p>
              ) : null}
            </div>
          </div>
        </AdminDrawer>
    </div>
  );

}
