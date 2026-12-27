import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Archive,
  CheckCircle2,
  Flame,
  Loader2,
  Package,
  Plus,
  Save,
  Zap,
} from 'lucide-react';
import { catalogApi } from '@/features/catalog/api/catalogApi';
import { flashSaleApi } from '@/features/flash-sale/api/flashSaleApi';
import { FlashSaleStatusBadge } from '@/shared/components/StatusBadge';
import type { ProductSkuDto } from '@/shared/types/api';
import {
  extractApiErrorMessage,
  formatAttributes,
  formatDateTime,
  formatVnd,
} from '@/shared/utils/format';

type AdminTab = 'catalog' | 'flash-sales';

function toLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function AdminDashboardPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<AdminTab>('flash-sales');
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Load products (pageSize 50 for admin management)
  const productsQuery = useQuery({
    queryKey: ['admin', 'products'],
    queryFn: () => catalogApi.listProducts({ page: 1, pageSize: 50, sortBy: 'newest' }),
  });

  // Selected product slug to inspect/edit SKUs
  const [selectedSlug, setSelectedSlug] = useState<string>('');
  const selectedProductQuery = useQuery({
    queryKey: ['admin', 'product-detail', selectedSlug],
    queryFn: () => catalogApi.getProductBySlug(selectedSlug),
    enabled: Boolean(selectedSlug),
  });

  // Active & scheduled Flash Sales
  const flashSalesQuery = useQuery({
    queryKey: ['flash-sales', 'active'],
    queryFn: flashSaleApi.getActive,
  });

  // --- Product Create Form ---
  const [newProdName, setNewProdName] = useState('');
  const [newProdCategory, setNewProdCategory] = useState('Smartphones');
  const [newProdBrand, setNewProdBrand] = useState('');
  const [newProdDesc, setNewProdDesc] = useState('');
  const [newSkuCode, setNewSkuCode] = useState('');
  const [newSkuColor, setNewSkuColor] = useState('Black');
  const [newSkuPrice, setNewSkuPrice] = useState('9990000');
  const [newSkuStock, setNewSkuStock] = useState('50');

  const createProductMutation = useMutation({
    mutationFn: () =>
      catalogApi.createProduct({
        name: newProdName.trim(),
        category: newProdCategory,
        brand: newProdBrand.trim() || undefined,
        description: newProdDesc.trim() || undefined,
        status: 'active',
        skus: [
          {
            skuCode: newSkuCode.trim().toUpperCase(),
            attributes: { color: newSkuColor.trim() || 'Standard' },
            price: Number(newSkuPrice),
            stockQuantity: Number(newSkuStock),
          },
        ],
      }),
    onSuccess: (created) => {
      setErrorMsg(null);
      setNotice(`Đã tạo sản phẩm "${created.name}" (${created.slug}).`);
      setNewProdName('');
      setNewProdBrand('');
      setNewProdDesc('');
      setNewSkuCode('');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
      void queryClient.invalidateQueries({ queryKey: ['products'] });
    },
    onError: (err) => {
      setNotice(null);
      setErrorMsg(extractApiErrorMessage(err));
    },
  });

  const archiveProductMutation = useMutation({
    mutationFn: (productId: string) => catalogApi.archiveProduct(productId),
    onSuccess: () => {
      setErrorMsg(null);
      setNotice('Đã lưu trữ (soft archive) sản phẩm và xóa cache Redis.');
      setSelectedSlug('');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
      void queryClient.invalidateQueries({ queryKey: ['products'] });
    },
    onError: (err) => {
      setNotice(null);
      setErrorMsg(extractApiErrorMessage(err));
    },
  });

  // --- SKU Quick Edit ---
  const [skuEdits, setSkuEdits] = useState<Record<string, { price: string; stock: string }>>({});

  const updateSkuMutation = useMutation({
    mutationFn: (sku: ProductSkuDto) => {
      const edit = skuEdits[sku.id];
      return catalogApi.updateSku(sku.id, {
        price: edit ? Number(edit.price) : sku.price,
        stockQuantity: edit ? Number(edit.stock) : sku.stockQuantity,
        expectedVersion: sku.version,
      });
    },
    onSuccess: (updated) => {
      setErrorMsg(null);
      setNotice(`Đã cập nhật SKU ${updated.skuCode} (v${updated.version}) và xóa cache Redis.`);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'product-detail', selectedSlug] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
      void queryClient.invalidateQueries({ queryKey: ['products'] });
    },
    onError: (err) => {
      setNotice(null);
      setErrorMsg(extractApiErrorMessage(err));
    },
  });

  // --- Flash Sale Create & Warmup ---
  const [fsName, setFsName] = useState('');
  const [fsDesc, setFsDesc] = useState('');
  const [fsStartsAt, setFsStartsAt] = useState(() => toLocalDateTimeInput(new Date()));
  const [fsEndsAt, setFsEndsAt] = useState(() =>
    toLocalDateTimeInput(new Date(Date.now() + 2 * 60 * 60 * 1000))
  );
  const [fsProductSlug, setFsProductSlug] = useState<string>('');
  const [fsSkuId, setFsSkuId] = useState<string>('');
  const [fsPrice, setFsPrice] = useState('4990000');
  const [fsSaleStock, setFsSaleStock] = useState('10');
  const [fsPerUserLimit, setFsPerUserLimit] = useState('1');

  const fsProductDetailQuery = useQuery({
    queryKey: ['admin', 'fs-product-skus', fsProductSlug],
    queryFn: () => catalogApi.getProductBySlug(fsProductSlug),
    enabled: Boolean(fsProductSlug),
  });

  const createFlashSaleMutation = useMutation({
    mutationFn: () => {
      const targetSkuId = fsSkuId || fsProductDetailQuery.data?.product.skus[0]?.id || '';
      return flashSaleApi.createFlashSale({
        name: fsName.trim(),
        description: fsDesc.trim() || undefined,
        startsAt: new Date(fsStartsAt).toISOString(),
        endsAt: new Date(fsEndsAt).toISOString(),
        items: [
          {
            skuId: targetSkuId,
            flashPrice: Number(fsPrice),
            saleStock: Number(fsSaleStock),
            perUserLimit: Number(fsPerUserLimit),
          },
        ],
      });
    },
    onSuccess: (created) => {
      setErrorMsg(null);
      setNotice(`Đã tạo chiến dịch "${created.name}". Nhấn "Warmup Redis" để nạp tồn kho mở bán!`);
      setFsName('');
      setFsDesc('');
      void queryClient.invalidateQueries({ queryKey: ['flash-sales', 'active'] });
    },
    onError: (err) => {
      setNotice(null);
      setErrorMsg(extractApiErrorMessage(err));
    },
  });

  const warmupMutation = useMutation({
    mutationFn: (flashSaleId: string) => flashSaleApi.warmupFlashSale(flashSaleId, true),
    onSuccess: (res) => {
      setErrorMsg(null);
      setNotice(
        `Warmup Redis thành công (${res.warmedItemCount} item, trạng thái: ${res.status}). Khách hàng có thể săn ngay!`
      );
      void queryClient.invalidateQueries({ queryKey: ['flash-sales', 'active'] });
    },
    onError: (err) => {
      setNotice(null);
      setErrorMsg(extractApiErrorMessage(err));
    },
  });

  const handleCreateProduct = (e: FormEvent) => {
    e.preventDefault();
    createProductMutation.mutate();
  };

  const handleCreateFlashSale = (e: FormEvent) => {
    e.preventDefault();
    createFlashSaleMutation.mutate();
  };

  const fsSkus = fsProductDetailQuery.data?.product.skus ?? [];

  return (
    <div>
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-red-600">Admin Console</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-950">
            Quản trị Catalog &amp; Flash Sale
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Quản lý sản phẩm/SKU (tự động invalidate cache Redis) và tạo/warmup chiến dịch Flash Sale.
          </p>
        </div>

        <div className="inline-flex rounded-md border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setActiveTab('flash-sales')}
            className={`inline-flex items-center gap-1.5 rounded px-3.5 py-1.5 text-xs font-bold transition ${
              activeTab === 'flash-sales'
                ? 'bg-slate-900 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Flame className="h-3.5 w-3.5" />
            Flash Sales &amp; Warmup
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('catalog')}
            className={`inline-flex items-center gap-1.5 rounded px-3.5 py-1.5 text-xs font-bold transition ${
              activeTab === 'catalog'
                ? 'bg-slate-900 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Package className="h-3.5 w-3.5" />
            Products &amp; SKUs
          </button>
        </div>
      </div>

      {notice && (
        <div className="mt-5 flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}

      {errorMsg && (
        <div className="mt-5 flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* TAB 1: FLASH SALES & WARMUP */}
      {activeTab === 'flash-sales' && (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateFlashSale}
            className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-5"
          >
            <h2 className="text-base font-bold text-slate-900">Tạo chiến dịch Flash Sale</h2>
            <div className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Tên chiến dịch</label>
                <input
                  type="text"
                  required
                  value={fsName}
                  onChange={(e) => setFsName(e.target.value)}
                  placeholder="VD: Flash Sale 12H Trưa"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Mô tả</label>
                <input
                  type="text"
                  value={fsDesc}
                  onChange={(e) => setFsDesc(e.target.value)}
                  placeholder="Số lượng giới hạn, mở bán trên Redis Lua"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Bắt đầu</label>
                  <input
                    type="datetime-local"
                    required
                    value={fsStartsAt}
                    onChange={(e) => setFsStartsAt(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Kết thúc</label>
                  <input
                    type="datetime-local"
                    required
                    value={fsEndsAt}
                    onChange={(e) => setFsEndsAt(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">1. Chọn sản phẩm</label>
                <select
                  required
                  value={fsProductSlug}
                  onChange={(e) => {
                    setFsProductSlug(e.target.value);
                    setFsSkuId('');
                  }}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">-- Chọn sản phẩm --</option>
                  {productsQuery.data?.items.map((p) => (
                    <option key={p.id} value={p.slug}>
                      {p.name} ({p.category})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">2. Chọn biến thể SKU</label>
                <select
                  required
                  disabled={fsSkus.length === 0}
                  value={fsSkuId || fsSkus[0]?.id || ''}
                  onChange={(e) => setFsSkuId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100"
                >
                  {fsSkus.length === 0 ? (
                    <option value="">Chọn sản phẩm trước</option>
                  ) : (
                    fsSkus.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.skuCode} · {formatAttributes(s.attributes)} (Khả dụng: {s.availableQuantity}, Giá gốc: {formatVnd(s.price)})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Giá Flash (VND)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={fsPrice}
                    onChange={(e) => setFsPrice(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Suất bán</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={fsSaleStock}
                    onChange={(e) => setFsSaleStock(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Max/User</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    required
                    value={fsPerUserLimit}
                    onChange={(e) => setFsPerUserLimit(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={createFlashSaleMutation.isPending || fsSkus.length === 0}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {createFlashSaleMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Tạo chiến dịch Flash Sale
              </button>
            </div>
          </form>

          <section className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-7">
            <h2 className="text-base font-bold text-slate-900">
              Chiến dịch hiện tại ({flashSalesQuery.data?.flashSales.length ?? 0})
            </h2>

            {flashSalesQuery.isLoading ? (
              <div className="py-10 text-center text-sm text-slate-500">Đang tải...</div>
            ) : !flashSalesQuery.data || flashSalesQuery.data.flashSales.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">Chưa có chiến dịch nào đang mở hoặc lên lịch.</p>
            ) : (
              <div className="mt-4 space-y-4">
                {flashSalesQuery.data.flashSales.map((fs) => (
                  <div key={fs.id} className="rounded-md border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-950">{fs.name}</h3>
                          <FlashSaleStatusBadge status={fs.status} />
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {formatDateTime(fs.startsAt)} → {formatDateTime(fs.endsAt)}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={warmupMutation.isPending}
                        onClick={() => warmupMutation.mutate(fs.id)}
                        className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        <Zap className="h-3.5 w-3.5 fill-current" />
                        Warmup Redis
                      </button>
                    </div>

                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-200 text-slate-500">
                          <tr>
                            <th className="py-1.5 pr-2 font-semibold">SKU</th>
                            <th className="py-1.5 pr-2 font-semibold">Giá Flash</th>
                            <th className="py-1.5 pr-2 font-semibold">Redis Còn / Suất</th>
                            <th className="py-1.5 font-semibold">Trạng thái</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {fs.items.map((item) => (
                            <tr key={item.id}>
                              <td className="py-2 pr-2 font-mono">{item.skuCode}</td>
                              <td className="py-2 pr-2 font-bold text-red-600 tabular-nums">
                                {formatVnd(item.flashPrice)}
                              </td>
                              <td className="py-2 pr-2 tabular-nums">
                                <strong>{item.remainingStock}</strong> / {item.saleStock} (DB sold: {item.soldCount})
                              </td>
                              <td className="py-2">
                                <span
                                  className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                                    item.isWarmedUp
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-amber-50 text-amber-800'
                                  }`}
                                >
                                  {item.isWarmedUp ? 'Warmed Up' : 'Pending Warmup'}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: PRODUCTS & SKUS */}
      {activeTab === 'catalog' && (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateProduct}
            className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-5"
          >
            <h2 className="text-base font-bold text-slate-900">Thêm sản phẩm mới</h2>
            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Tên sản phẩm</label>
                <input
                  type="text"
                  required
                  value={newProdName}
                  onChange={(e) => setNewProdName(e.target.value)}
                  placeholder="VD: Apple Watch Ultra 2"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Danh mục</label>
                  <select
                    value={newProdCategory}
                    onChange={(e) => setNewProdCategory(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="Smartphones">Smartphones</option>
                    <option value="Laptops">Laptops</option>
                    <option value="Audio">Audio</option>
                    <option value="Accessories">Accessories</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Thương hiệu</label>
                  <input
                    type="text"
                    value={newProdBrand}
                    onChange={(e) => setNewProdBrand(e.target.value)}
                    placeholder="Apple"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Mô tả</label>
                <textarea
                  rows={2}
                  value={newProdDesc}
                  onChange={(e) => setNewProdDesc(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="border-t border-slate-200 pt-3">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-600">SKU khởi tạo</p>
                <div className="mt-2 grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Mã SKU</label>
                    <input
                      type="text"
                      required
                      value={newSkuCode}
                      onChange={(e) => setNewSkuCode(e.target.value)}
                      placeholder="AWU2-TI-49"
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Màu sắc</label>
                    <input
                      type="text"
                      value={newSkuColor}
                      onChange={(e) => setNewSkuColor(e.target.value)}
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Giá bán (VND)</label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={newSkuPrice}
                      onChange={(e) => setNewSkuPrice(e.target.value)}
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Tồn kho</label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={newSkuStock}
                      onChange={(e) => setNewSkuStock(e.target.value)}
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs tabular-nums"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={createProductMutation.isPending}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {createProductMutation.isPending ? 'Đang tạo...' : 'Tạo sản phẩm'}
              </button>
            </div>
          </form>

          <section className="space-y-4 lg:col-span-7">
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h2 className="text-base font-bold text-slate-900">
                Danh sách sản phẩm ({productsQuery.data?.totalCount ?? 0})
              </h2>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2 pr-3 font-semibold">Sản phẩm</th>
                      <th className="py-2 pr-3 font-semibold">Danh mục</th>
                      <th className="py-2 pr-3 font-semibold">Khả dụng</th>
                      <th className="py-2 text-right font-semibold">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {productsQuery.data?.items.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 pr-3">
                          <p className="font-semibold text-slate-900">{p.name}</p>
                          <p className="font-mono text-[11px] text-slate-500">{p.slug}</p>
                        </td>
                        <td className="py-2.5 pr-3 text-slate-600">{p.category}</td>
                        <td className="py-2.5 pr-3 font-semibold tabular-nums">
                          {p.totalAvailableStock}
                        </td>
                        <td className="py-2.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedSlug(p.slug)}
                              className="rounded border border-slate-300 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              Sửa SKU
                            </button>
                            <button
                              type="button"
                              onClick={() => archiveProductMutation.mutate(p.id)}
                              className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 font-semibold text-red-700 hover:bg-red-50"
                              title="Lưu trữ mềm (Archive)"
                            >
                              <Archive className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {selectedProductQuery.data && (
              <div className="rounded-lg border border-slate-200 bg-white p-5">
                <h3 className="text-sm font-bold text-slate-950">
                  Cập nhật SKU — {selectedProductQuery.data.product.name}
                </h3>
                <div className="mt-3 space-y-3">
                  {selectedProductQuery.data.product.skus.map((sku) => {
                    const edit = skuEdits[sku.id] ?? {
                      price: String(sku.price),
                      stock: String(sku.stockQuantity),
                    };
                    return (
                      <div
                        key={sku.id}
                        className="flex flex-wrap items-end justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 p-3"
                      >
                        <div>
                          <p className="font-mono text-xs font-bold text-slate-900">{sku.skuCode}</p>
                          <p className="text-[11px] text-slate-500">
                            {formatAttributes(sku.attributes)} · Reserved: {sku.reservedQuantity} · v{sku.version}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-end gap-2">
                          <div>
                            <label className="block text-[10px] font-semibold uppercase text-slate-500">
                              Giá (VND)
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={edit.price}
                              onChange={(e) =>
                                setSkuEdits((prev) => ({
                                  ...prev,
                                  [sku.id]: { ...edit, price: e.target.value },
                                }))
                              }
                              className="mt-0.5 w-32 rounded border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold uppercase text-slate-500">
                              Tồn kho
                            </label>
                            <input
                              type="number"
                              min={sku.reservedQuantity}
                              value={edit.stock}
                              onChange={(e) =>
                                setSkuEdits((prev) => ({
                                  ...prev,
                                  [sku.id]: { ...edit, stock: e.target.value },
                                }))
                              }
                              className="mt-0.5 w-20 rounded border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums"
                            />
                          </div>
                          <button
                            type="button"
                            disabled={updateSkuMutation.isPending}
                            onClick={() => updateSkuMutation.mutate(sku)}
                            className="inline-flex items-center gap-1 rounded bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                          >
                            <Save className="h-3.5 w-3.5" />
                            Lưu
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
