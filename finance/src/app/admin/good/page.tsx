'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';
import { BarChart3, DollarSign, ImageIcon } from 'lucide-react';
import { ExportButton, ImportButton } from '@/components/custom/MButtons';
import GoodSalesReportDrawer from './components/GoodSalesReportDrawer';
import { Good, GoodStockBucket, Ware } from './types/good';
import {
  fetchGoods,
  fetchWares,
  fetchDefaultMerchantId,
  createGood,
  deleteGood,
  updateGoodPrice,
  updateStock,
  importGoodsBulk,
  uploadGoodImage,
  clearGoodImage,
} from './services/good.service';
import { readXlsxFirstSheetAoa } from '../delivery/excelRead';
import {
  findDuplicateNamesInFile,
  sheetRowsToGoodImports,
} from './goodExcelImportUtils';
import GoodHistoryDrawer from './components/GoodHistoryDrawer';
import GoodDeliveriesDrawer from './components/GoodDeliveriesDrawer';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AdminPage,
  AdminToolbar,
  AdminActionButton,
  AdminSearchInput,
  AdminTable,
  AdminDrawer,
  AdminTableActions,
  AdminFilterSelect,
  AdminInput,
  AdminPagination,
} from '@/components/admin';
import type { AdminTableColumn } from '@/components/admin/AdminTable';

export default function GoodPage() {
  const [goods, setGoods] = useState<Good[]>([]);
  const [filteredGoods, setFilteredGoods] = useState<Good[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [wares, setWares] = useState<Ware[]>([]);
  const [merchantId, setMerchantId] = useState<number | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createPrice, setCreatePrice] = useState('');
  const [createStock, setCreateStock] = useState('0');
  const [createWareId, setCreateWareId] = useState('');

  const [stockOpen, setStockOpen] = useState(false);
  const [stockType, setStockType] = useState('');
  const [stockAmount, setStockAmount] = useState('');

  const [priceOpen, setPriceOpen] = useState(false);
  const [priceValue, setPriceValue] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<Good | null>(null);

  const [selectedGood, setSelectedGood] = useState<Good | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [deliveriesOpen, setDeliveriesOpen] = useState(false);
  const [deliveriesType, setDeliveriesType] = useState<GoodStockBucket | null>(null);
  const [salesReportOpen, setSalesReportOpen] = useState(false);

  const [pagination, setPagination] = useState({ current: 1, pageSize: 100 });
  const [permissions, setPermissions] = useState<string[]>([]);
  const [importErrorList, setImportErrorList] = useState<string[]>([]);
  const [importErrorOpen, setImportErrorOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const goodImageInputRef = useRef<HTMLInputElement>(null);

  const [imageOpen, setImageOpen] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const hasPermission = (perm: string) => permissions.includes(perm);

  const loadData = async () => {
    setLoading(true);
    try {
      const [goodsData, waresData, mid] = await Promise.all([
        fetchGoods(),
        fetchWares(),
        fetchDefaultMerchantId(),
      ]);
      setGoods(goodsData);
      setFilteredGoods(goodsData);
      setWares(waresData);
      setMerchantId(mid);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Өгөгдөл ачааллахад алдаа гарлаа');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    document.title = 'Агуулахын бараа';
    loadData();
    if (typeof window !== 'undefined') {
      try {
        const stored = window.localStorage.getItem('permissions');
        setPermissions(stored ? JSON.parse(stored) : []);
      } catch {
        setPermissions([]);
      }
    }
  }, []);

  useEffect(() => {
    let list = goods;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase().trim();
      list = list.filter((g) => g.name.toLowerCase().includes(q));
    }
    setFilteredGoods(list);
    setPagination((p) => ({ ...p, current: 1 }));
  }, [searchTerm, goods]);

  const pageData = useMemo(() => {
    const start = (pagination.current - 1) * pagination.pageSize;
    return filteredGoods.slice(start, start + pagination.pageSize);
  }, [filteredGoods, pagination]);

  const resetCreateForm = () => {
    setCreateName('');
    setCreatePrice('');
    setCreateStock('0');
    setCreateWareId('');
  };

  const openStock = (good: Good) => {
    setSelectedGood(good);
    setStockType('');
    setStockAmount('');
    setStockOpen(true);
  };

  const openPrice = (good: Good) => {
    setSelectedGood(good);
    setPriceValue(String(Number(good.price) || 0));
    setPriceOpen(true);
  };

  const openImage = (good: Good) => {
    setSelectedGood(good);
    setImagePreview(good.image_url ?? null);
    setImageOpen(true);
  };

  const replaceGoodInList = (updated: Good) => {
    setGoods((prev) => prev.map((g) => (g.id === updated.id ? { ...g, ...updated } : g)));
  };

  const handleGoodImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedGood) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Зөвхөн зураг файл сонгоно уу');
      return;
    }
    setImageUploading(true);
    try {
      const updated = await uploadGoodImage(selectedGood.id, file);
      replaceGoodInList(updated);
      setSelectedGood(updated);
      setImagePreview(updated.image_url ?? null);
      toast.success('Зураг Cloudinary-д хадгалагдлаа');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Зураг байршуулахад алдаа гарлаа');
    } finally {
      setImageUploading(false);
      if (goodImageInputRef.current) goodImageInputRef.current.value = '';
    }
  };

  const handleRemoveGoodImage = async () => {
    if (!selectedGood) return;
    setImageUploading(true);
    try {
      const updated = await clearGoodImage(selectedGood.id);
      replaceGoodInList(updated);
      setSelectedGood(updated);
      setImagePreview(null);
      toast.success('Зураг устгагдлаа');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Алдаа гарлаа');
    } finally {
      setImageUploading(false);
    }
  };

  const openDeliveries = (good: Good, type: GoodStockBucket) => {
    setSelectedGood(good);
    setDeliveriesType(type);
    setDeliveriesOpen(true);
  };

  const handleCreate = async () => {
    if (!merchantId) {
      toast.error('Дэлгүүр тодорхойгүй');
      return;
    }
    if (!createName.trim() || !createPrice || !createWareId) {
      toast.error('Бүх заавал талбарыг бөглөнө үү');
      return;
    }
    try {
      const payload = {
        name: createName.trim(),
        merchant_id: merchantId,
        stock: Number(createStock) || 0,
        price: Number(createPrice) || 0,
        ware_id: Number(createWareId),
      };
      const created = await createGood(payload);
      const wareMeta = wares.find((w) => w.id === payload.ware_id);
      setGoods((prev) => [
        ...prev,
        {
          ...created,
          ware:
            created.ware ??
            (wareMeta ? { id: wareMeta.id, name: wareMeta.name } : created.ware),
        },
      ]);
      toast.success('Бараа амжилттай үүсгэгдлээ');
      setCreateOpen(false);
      resetCreateForm();
    } catch (err: unknown) {
      if (err instanceof Error && err.message) toast.error(err.message);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteGood(deleteTarget.id);
      setGoods((prev) => prev.filter((g) => g.id !== deleteTarget.id));
      toast.success('Устгагдлаа');
      setDeleteTarget(null);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Устгахад алдаа гарлаа');
    }
  };

  const handleStockSave = async () => {
    if (!selectedGood) return;
    if (!stockType || !stockAmount) {
      toast.error('Төрөл болон тоо оруулна уу');
      return;
    }
    try {
      const type = Number(stockType) as 1 | 2;
      const amount = Number(stockAmount);
      const updated = await updateStock({
        id: selectedGood.id,
        type,
        amount,
      });
      setGoods((prev) =>
        prev.map((g) =>
          g.id === selectedGood.id
            ? {
                ...g,
                stock: updated.stock,
                in_delivery: updated.in_delivery,
                delivered: updated.delivered,
              }
            : g,
        ),
      );
      toast.success(type === 1 ? 'Амжилттай орлогодолоо' : 'Амжилттай зарлагадлаа');
      setStockOpen(false);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Алдаа гарлаа');
    }
  };

  const downloadGoodImportTemplate = () => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([
      ['Барааны нэр', 'Үнэ', 'Үлдэгдэл'],
      ['Жишээ бараа', 10000, 5],
    ]);
    ws['!cols'] = [{ wch: 28 }, { wch: 12 }, { wch: 10 }];
    XLSX.utils.book_append_sheet(wb, ws, 'Бараа');
    XLSX.writeFile(wb, 'good_import_template.xlsx');
  };

  const processGoodImportFile = async (file: File) => {
    if (!merchantId) {
      toast.error('Дэлгүүр тодорхойгүй');
      return;
    }
    setImporting(true);
    try {
      const aoa = await readXlsxFirstSheetAoa(file);
      const { rows, errors: parseErrors } = sheetRowsToGoodImports(aoa);
      const fileDupes = findDuplicateNamesInFile(rows);
      const errors = [...parseErrors];
      for (const name of fileDupes) {
        errors.push(`Ижил нэр файлд давтагдсан — "${name}"`);
      }

      if (rows.length === 0 && errors.length === 0) {
        toast.error('Импортлох мөр олдсонгүй');
        return;
      }
      if (errors.length > 0) {
        setImportErrorList(errors);
        setImportErrorOpen(true);
        toast.error(`Импорт амжилтгүй (${errors.length} алдаа)`);
        return;
      }

      const result = await importGoodsBulk(merchantId, rows);
      setGoods((prev) => {
        const byId = new Map(prev.map((g) => [g.id, g]));
        for (const g of result.data) byId.set(g.id, g);
        return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, 'mn'));
      });
      toast.success(`${result.inserted} бараа амжилттай импортлогдлоо (агуулах: 1018)`);
    } catch (err: unknown) {
      const e = err as Error & { errors?: string[] };
      if (Array.isArray(e.errors) && e.errors.length > 0) {
        setImportErrorList(e.errors);
        setImportErrorOpen(true);
        toast.error(e.message);
      } else {
        toast.error(e.message || 'Импорт хийхэд алдаа гарлаа');
      }
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleGoodExcelImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && /\.xlsx?$/i.test(file.name)) {
      void processGoodImportFile(file);
    } else if (file) {
      toast.error('Зөвхөн .xlsx файл сонгоно уу');
    }
  };

  const handlePriceSave = async () => {
    if (!selectedGood) return;
    const price = Number(priceValue);
    if (Number.isNaN(price)) {
      toast.error('Үнэ оруулна уу');
      return;
    }
    try {
      const updated = await updateGoodPrice(selectedGood.id, price);
      setGoods((prev) =>
        prev.map((g) =>
          g.id === selectedGood.id ? { ...g, price: Number(updated.price ?? price) } : g,
        ),
      );
      toast.success('Үнэ шинэчлэгдлээ');
      setPriceOpen(false);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Алдаа гарлаа');
    }
  };

  const CountLink: React.FC<{ value: number; onClick?: () => void }> = ({ value, onClick }) => {
    const n = Number(value) || 0;
    if (!onClick || n <= 0) return <span>{n}</span>;
    return (
      <Button
        type="button"
        variant="link"
        className="h-auto p-0 text-[length:inherit] font-semibold"
        onClick={onClick}
      >
        {n}
      </Button>
    );
  };

  const columns: AdminTableColumn<Good>[] = [
    {
      key: 'ware',
      title: 'Агуулах',
      render: (row) => row.ware?.name ?? '—',
    },
    { key: 'name', title: 'Барааны нэр', dataIndex: 'name' },
    {
      key: 'image',
      title: 'Зураг',
      className: 'w-16',
      render: (row) => (
        <button
          type="button"
          onClick={() => openImage(row)}
          className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-md border border-border bg-muted/40 transition hover:ring-2 hover:ring-ring"
          title="Зураг тохируулах"
        >
          {row.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={row.image_url} alt="" className="h-full w-full object-cover" />
          ) : (
            <ImageIcon className="h-5 w-5 text-muted-foreground" />
          )}
        </button>
      ),
    },
    {
      key: 'price',
      title: 'Үнэ',
      render: (row) => (
        <Button
          type="button"
          variant="link"
          className="h-auto p-0 gap-1 text-[length:inherit] font-medium text-foreground"
          onClick={() => openPrice(row)}
        >
          <DollarSign className="h-4 w-4" />
          {`${Number(row.price || 0).toLocaleString()} ₮`}
        </Button>
      ),
    },
    { key: 'stock', title: 'Үлдэгдэл', render: (row) => row.stock || 0 },
    {
      key: 'in_delivery',
      title: 'Хүргэлтэнд',
      render: (row) => (
        <CountLink value={row.in_delivery} onClick={() => openDeliveries(row, 'in_delivery')} />
      ),
    },
    { key: 'delivered', title: 'Хүргэгдсэн', render: (row) => row.delivered || 0 },
    {
      key: 'actions',
      title: 'Үйлдэл',
      className: 'w-[120px]',
      render: (row) => (
        <AdminTableActions
          onEdit={() => openStock(row)}
          onDelete={() => setDeleteTarget(row)}
          onHistory={() => {
            setSelectedGood(row);
            setHistoryOpen(true);
          }}
        />
      ),
    },
  ];

  return (
    <AdminPage title="Агуулахын бараа" className="admin-good-page space-y-5">
      <AdminToolbar
        className="gap-3 py-1"
        filters={
          <AdminSearchInput
            inputSize="default"
            containerClassName="w-[min(100%,14rem)] shrink-0 sm:w-60"
            placeholder="Барааны нэрээр хайх..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        }
        actions={
          <>
            {(hasPermission('good:excel_import_good') || hasPermission('good:create_good')) && (
              <>
                <ImportButton
                  type="button"
                  text="Импорт"
                  tooltip={false}
                  disabled={importing}
                  onClick={() => fileInputRef.current?.click()}
                />
                <ExportButton
                  text="Template"
                  tooltip={false}
                  onClick={downloadGoodImportTemplate}
                />
              </>
            )}
            <Button type="button" variant="outline" onClick={() => setSalesReportOpen(true)}>
              <BarChart3 className="h-4 w-4 mr-2" />
              Барааны тайлан
            </Button>
            <AdminActionButton onClick={() => setCreateOpen(true)}>+ Бараа үүсгэх</AdminActionButton>
          </>
        }
      />

      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls"
        className="hidden"
        onChange={handleGoodExcelImport}
      />

      <AdminTable rowKey="id" loading={loading || importing} columns={columns} data={pageData} />

      <AdminPagination
        current={pagination.current}
        pageSize={pagination.pageSize}
        total={filteredGoods.length}
        pageSizeOptions={[50, 100, 200, 500]}
        onChange={(current, pageSize) => setPagination({ current, pageSize })}
      />

      <AdminDrawer
        title="Бараа үүсгэх"
        widthClass="sm:max-w-md"
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          resetCreateForm();
        }}
        onSubmit={handleCreate}
        submitText="Хадгалах"
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="good-name">Барааны нэр</Label>
            <AdminInput id="good-name" value={createName} onChange={(e) => setCreateName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="good-price">Үнэ (₮)</Label>
            <AdminInput
              id="good-price"
              type="number"
              min={0}
              value={createPrice}
              onChange={(e) => setCreatePrice(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="good-stock">Үлдэгдэл</Label>
            <AdminInput
              id="good-stock"
              type="number"
              min={0}
              value={createStock}
              onChange={(e) => setCreateStock(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Агуулах</Label>
            <AdminFilterSelect
              placeholder="Агуулах сонгох"
              value={createWareId}
              onValueChange={setCreateWareId}
              options={wares.map((w) => ({ value: String(w.id), label: w.name }))}
            />
          </div>
        </div>
      </AdminDrawer>

      <Dialog open={stockOpen} onOpenChange={(open) => !open && setStockOpen(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Орлого эсвэл Зарлага</DialogTitle>
          </DialogHeader>
          <p className="text-sm">
            <strong>Бараа:</strong> {selectedGood?.name}
          </p>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Төрөл</Label>
              <AdminFilterSelect
                placeholder="Төрөл сонгох"
                value={stockType}
                onValueChange={setStockType}
                options={[
                  { value: '1', label: 'Орлого' },
                  { value: '2', label: 'Зарлага' },
                ]}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="stock-amount">Тоо хэмжээ</Label>
              <AdminInput
                id="stock-amount"
                type="number"
                min={1}
                value={stockAmount}
                onChange={(e) => setStockAmount(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setStockOpen(false)}>
              Болих
            </Button>
            <Button type="button" onClick={() => void handleStockSave()}>
              Хадгалах
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <input
        ref={goodImageInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={(e) => void handleGoodImageFile(e)}
      />

      <Dialog
        open={imageOpen}
        onOpenChange={(open) => {
          if (!open) {
            setImageOpen(false);
            setImagePreview(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Барааны зураг</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-foreground">
            <strong>{selectedGood?.name}</strong>
          </p>
          <div className="flex flex-col items-center gap-3 py-2">
            <div className="flex h-40 w-40 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/30">
              {imagePreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={imagePreview} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="px-2 text-center text-xs text-muted-foreground">Зураг байхгүй</span>
              )}
            </div>
            <p className="text-center text-xs text-muted-foreground">
              Нэг зураг (Cloudinary). Импортолсон бараанд анхдагч зураггүй.
            </p>
          </div>
          <DialogFooter className="flex-col gap-2 sm:flex-row">
            {imagePreview ? (
              <Button
                type="button"
                variant="outline"
                disabled={imageUploading}
                onClick={() => void handleRemoveGoodImage()}
              >
                Зураг устгах
              </Button>
            ) : null}
            <Button
              type="button"
              disabled={imageUploading}
              onClick={() => goodImageInputRef.current?.click()}
            >
              {imageUploading ? 'Хадгалж байна…' : imagePreview ? 'Солих' : 'Зураг нэмэх'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={priceOpen} onOpenChange={(open) => !open && setPriceOpen(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Үнэ засах</DialogTitle>
          </DialogHeader>
          <p className="text-sm">
            <strong>Бараа:</strong> {selectedGood?.name}
          </p>
          <div className="space-y-2 py-2">
            <Label htmlFor="edit-price">Үнэ (₮)</Label>
            <AdminInput
              id="edit-price"
              type="number"
              min={0}
              value={priceValue}
              onChange={(e) => setPriceValue(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setPriceOpen(false)}>
              Болих
            </Button>
            <Button type="button" onClick={() => void handlePriceSave()}>
              Хадгалах
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={importErrorOpen} onOpenChange={(open) => !open && setImportErrorOpen(false)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Импортын алдаа</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-foreground">
            Дараах алдаануудыг зассны дараа дахин импорт хийнэ үү. Ижил нэртэй бараа системд эсвэл файлд
            аль хэдийн байвал импорт хийхгүй.
          </p>
          <ul className="max-h-80 list-disc space-y-1 overflow-auto pl-5 text-sm text-foreground">
            {importErrorList.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <DialogFooter>
            <Button type="button" onClick={() => setImportErrorOpen(false)}>
              Ойлголоо
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Бараа устгах</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Та &quot;{deleteTarget?.name}&quot; барааг устгахдаа итгэлтэй байна уу?
          </p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)}>
              Цуцлах
            </Button>
            <Button type="button" variant="destructive" onClick={() => void confirmDelete()}>
              Устгах
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <GoodSalesReportDrawer
        open={salesReportOpen}
        onClose={() => setSalesReportOpen(false)}
        merchantId={merchantId}
      />
      <GoodHistoryDrawer open={historyOpen} onClose={() => setHistoryOpen(false)} good={selectedGood} />
      <GoodDeliveriesDrawer
        open={deliveriesOpen}
        onClose={() => {
          setDeliveriesOpen(false);
          setDeliveriesType(null);
        }}
        good={selectedGood}
        type={deliveriesType}
      />
    </AdminPage>
  );
}