'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { BarChart3, DollarSign } from 'lucide-react';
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
} from './services/good.service';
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
      <Button type="button" variant="link" className="h-auto p-0 font-semibold" onClick={onClick}>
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
      key: 'price',
      title: 'Үнэ',
      render: (row) => (
        <Button
          type="button"
          variant="link"
          className="h-auto p-0 gap-1"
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
    <AdminPage title="Агуулахын бараа">
      <AdminToolbar
        filters={
          <AdminSearchInput
            placeholder="Барааны нэрээр хайх..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        }
        actions={
          <>
            <Button type="button" variant="outline" onClick={() => setSalesReportOpen(true)}>
              <BarChart3 className="h-4 w-4 mr-2" />
              Барааны тайлан
            </Button>
            <AdminActionButton onClick={() => setCreateOpen(true)}>+ Бараа үүсгэх</AdminActionButton>
          </>
        }
      />

      <AdminTable rowKey="id" loading={loading} columns={columns} data={pageData} compact />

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