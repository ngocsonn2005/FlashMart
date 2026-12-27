import { useMemo, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Archive,
  Boxes,
  CheckCircle2,
  Flame,
  Loader2,
  Package,
  Plus,
  Save,
  SlidersHorizontal,
  X,
  Zap,
} from 'lucide-react';
import { catalogApi } from '@/features/catalog/api/catalogApi';
import { flashSaleApi } from '@/features/flash-sale/api/flashSaleApi';
import { ProductVisual } from '@/shared/components/ProductVisual';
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

  // --- Executive KPI Strip Metrics ---
  const kpiMetrics = useMemo(() => {
    const productItems = productsQuery.data?.items ?? [];
    const totalProducts = productsQuery.data?.totalCount ?? 0;
    const totalAvailableStock = productItems.reduce((sum, p) => sum + p.totalAvailableStock, 0);

    const campaigns = flashSalesQuery.data?.flashSales ?? [];
    const activeCampaignCount = campaigns.filter((c) => c.status === 'active').length;
    const allFlashItems = campaigns.flatMap((c) => c.items);
    const redisRemainingSlots = allFlashItems.reduce((sum, i) => sum + i.remainingStock, 0);
    const totalAllocatedSlots = allFlashItems.reduce((sum, i) => sum + i.saleStock, 0);
    const warmedItemsCount = allFlashItems.filter((i) => i.isWarmedUp).length;

    return {
      totalProducts,
      loadedProductsCount: productItems.length,
      totalAvailableStock,
      totalCampaigns: campaigns.length,
      activeCampaignCount,
      redisRemainingSlots,
      totalAllocatedSlots,
      warmedItemsCount,
      totalFlashItems: allFlashItems.length,
    };
  }, [productsQuery.data, flashSalesQuery.data]);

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
      setNotice(`Đã tạo sản phẩm "${created.name}" (${created.slug}) và đồng bộ danh mục.`);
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
      setNotice('Đã lưu trữ mềm (Soft Archive) sản phẩm và xóa khóa cache Redis.');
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
      setNotice(`Đã cập nhật SKU ${updated.skuCode} (v${updated.version}) và làm mới cache Redis.`);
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
      setNotice(
        `Đã tạo chiến dịch "${created.name}". Nhấn "Warmup Redis" để nạp tồn kho mở bán nguyên tử!`
      );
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
        `Warmup Redis thành công (${res.warmedItemCount} SKU, trạng thái: ${res.status}). Khách hàng có thể săn suất ngay!`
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
    <div data-enter className="space-y-6">
      {/* Executive Header & Segmented Tabs */}
      <div className="flex flex-col justify-between gap-4 border-b border-neutral-200 pb-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#D70018]">
            Admin Operations Console
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#1D1D1F] sm:text-3xl">
            Quản trị Catalog &amp; Chiến dịch Flash Sale
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            Điều phối sản phẩm, cập nhật tồn kho SKU có khóa phiên bản và nạp bộ đếm Redis Lua.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Chế độ quản trị"
          className="inline-flex self-start rounded-xl border border-neutral-200 bg-white p-1 lg:self-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'flash-sales'}
            onClick={() => setActiveTab('flash-sales')}
            className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-xs font-extrabold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F] ${
              activeTab === 'flash-sales'
                ? 'bg-[#1D1D1F] text-white'
                : 'text-neutral-700 hover:bg-[#F5F5F7]'
            }`}
          >
            <Flame className="h-4 w-4 text-[#EE4D2D]" />
            <span>Flash Sales &amp; Warmup</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${
                activeTab === 'flash-sales'
                  ? 'bg-white/20 text-white'
                  : 'bg-[#F5F5F7] text-neutral-700'
              }`}
            >
              {kpiMetrics.totalCampaigns}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'catalog'}
            onClick={() => setActiveTab('catalog')}
            className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-xs font-extrabold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F] ${
              activeTab === 'catalog'
                ? 'bg-[#1D1D1F] text-white'
                : 'text-neutral-700 hover:bg-[#F5F5F7]'
            }`}
          >
            <Package className="h-4 w-4" />
            <span>Products &amp; SKUs</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${
                activeTab === 'catalog'
                  ? 'bg-white/20 text-white'
                  : 'bg-[#F5F5F7] text-neutral-700'
              }`}
            >
              {kpiMetrics.totalProducts}
            </span>
          </button>
        </div>
      </div>

      {/* Executive 4-Card KPI Strip */}
      <section aria-label="Chỉ số vận hành hệ thống" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-neutral-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-neutral-500">
              Tổng sản phẩm
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F5F5F7] text-[#1D1D1F]">
              <Package className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-extrabold tracking-tight text-[#1D1D1F] tabular-nums">
            {kpiMetrics.totalProducts}
          </p>
          <p className="mt-1 text-xs text-neutral-500 tabular-nums">
            Đang hiển thị {kpiMetrics.loadedProductsCount} mặt hàng active
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-neutral-500">
              Tổng tồn kho khả dụng
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Boxes className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-extrabold tracking-tight text-[#1D1D1F] tabular-nums">
            {kpiMetrics.totalAvailableStock.toLocaleString('vi-VN')}
          </p>
          <p className="mt-1 text-xs text-emerald-700">
            Đơn vị sẵn sàng giữ chỗ trên PostgreSQL
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-neutral-500">
              Chiến dịch Flash Sale
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <Flame className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-extrabold tracking-tight text-[#1D1D1F] tabular-nums">
            {kpiMetrics.totalCampaigns}
          </p>
          <p className="mt-1 text-xs text-neutral-500 tabular-nums">
            {kpiMetrics.activeCampaignCount} đang diễn ra ·{' '}
            {Math.max(0, kpiMetrics.totalCampaigns - kpiMetrics.activeCampaignCount)} sắp mở
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-neutral-500">
              Suất Flash Sale trên Redis
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-[#D70018]">
              <Zap className="h-4 w-4 fill-current" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-extrabold tracking-tight text-[#D70018] tabular-nums">
            {kpiMetrics.redisRemainingSlots.toLocaleString('vi-VN')}
            <span className="ml-1.5 text-sm font-semibold text-neutral-400">
              / {kpiMetrics.totalAllocatedSlots.toLocaleString('vi-VN')}
            </span>
          </p>
          <p className="mt-1 text-xs text-neutral-500 tabular-nums">
            {kpiMetrics.warmedItemsCount}/{kpiMetrics.totalFlashItems} biến thể đã Warmup Lua
          </p>
        </div>
      </section>

      {/* Instant Feedback Alerts */}
      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span className="font-medium">{notice}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Đóng thông báo"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-emerald-700 hover:bg-emerald-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-[#D70018]"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span className="font-medium">{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            aria-label="Đóng thông báo lỗi"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#D70018] hover:bg-red-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* TAB 1: FLASH SALES & WARMUP */}
      {activeTab === 'flash-sales' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          <form
            onSubmit={handleCreateFlashSale}
            className="rounded-2xl border border-neutral-200 bg-white p-6 lg:col-span-5"
          >
            <div className="border-b border-neutral-100 pb-4">
              <h2 className="text-base font-extrabold text-[#1D1D1F]">
                Khởi tạo chiến dịch Flash Sale
              </h2>
              <p className="mt-0.5 text-xs text-neutral-500">
                Định cấu hình khung giờ, hạn mức mỗi tài khoản và mức giá Flash Sale.
              </p>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="fs-name"
                  className="block text-xs font-bold uppercase tracking-wider text-[#1D1D1F]"
                >
                  Tên chiến dịch
                </label>
                <input
                  id="fs-name"
                  type="text"
                  required
                  value={fsName}
                  onChange={(e) => setFsName(e.target.value)}
                  placeholder="Flash Sale Khung Giờ Vàng"
                  className="mt-1.5 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3.5 text-sm text-[#1D1D1F] placeholder:text-neutral-400 outline-none transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#1D1D1F]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="fs-desc"
                  className="block text-xs font-bold uppercase tracking-wider text-[#1D1D1F]"
                >
                  Ghi chú vận hành
                </label>
                <input
                  id="fs-desc"
                  type="text"
                  value={fsDesc}
                  onChange={(e) => setFsDesc(e.target.value)}
                  placeholder="Số lượng giới hạn, kiểm soát tồn kho trên Redis Lua"
                  className="mt-1.5 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3.5 text-sm text-[#1D1D1F] placeholder:text-neutral-400 outline-none transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#1D1D1F]/15"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="fs-starts-at"
                    className="block text-xs font-bold uppercase tracking-wider text-[#1D1D1F]"
                  >
                    Thời điểm mở bán
                  </label>
                  <input
                    id="fs-starts-at"
                    type="datetime-local"
                    required
                    value={fsStartsAt}
                    onChange={(e) => setFsStartsAt(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-xs text-[#1D1D1F] tabular-nums outline-none transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#1D1D1F]/15"
                  />
                </div>
                <div>
                  <label
                    htmlFor="fs-ends-at"
                    className="block text-xs font-bold uppercase tracking-wider text-[#1D1D1F]"
                  >
                    Thời điểm kết thúc
                  </label>
                  <input
                    id="fs-ends-at"
                    type="datetime-local"
                    required
                    value={fsEndsAt}
                    onChange={(e) => setFsEndsAt(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-xs text-[#1D1D1F] tabular-nums outline-none transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#1D1D1F]/15"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="fs-product-slug"
                  className="block text-xs font-bold uppercase tracking-wider text-[#1D1D1F]"
                >
                  1. Chọn sản phẩm gốc
                </label>
                <select
                  id="fs-product-slug"
                  required
                  value={fsProductSlug}
                  onChange={(e) => {
                    setFsProductSlug(e.target.value);
                    setFsSkuId('');
                  }}
                  className="mt-1.5 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3.5 text-sm text-[#1D1D1F] outline-none transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#1D1D1F]/15"
                >
                  <option value="">-- Chọn sản phẩm từ Catalog --</option>
                  {productsQuery.data?.items.map((p) => (
                    <option key={p.id} value={p.slug}>
                      {p.name} ({p.category})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="fs-sku-id"
                  className="block text-xs font-bold uppercase tracking-wider text-[#1D1D1F]"
                >
                  2. Chọn biến thể SKU
                </label>
                <select
                  id="fs-sku-id"
                  required
                  disabled={fsSkus.length === 0}
                  value={fsSkuId || fsSkus[0]?.id || ''}
                  onChange={(e) => setFsSkuId(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3.5 text-sm text-[#1D1D1F] outline-none transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#1D1D1F]/15 disabled:bg-[#F5F5F7] disabled:text-neutral-400"
                >
                  {fsSkus.length === 0 ? (
                    <option value="">Vui lòng chọn sản phẩm trước</option>
                  ) : (
                    fsSkus.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.skuCode} · {formatAttributes(s.attributes)} (Khả dụng:{' '}
                        {s.availableQuantity} · Giá gốc: {formatVnd(s.price)})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="fs-price"
                    className="block text-xs font-bold uppercase tracking-wider text-[#1D1D1F]"
                  >
                    Giá Flash
                  </label>
                  <input
                    id="fs-price"
                    type="number"
                    min={0}
                    required
                    value={fsPrice}
                    onChange={(e) => setFsPrice(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm font-semibold text-[#1D1D1F] tabular-nums outline-none transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#1D1D1F]/15"
                  />
                </div>
                <div>
                  <label
                    htmlFor="fs-sale-stock"
                    className="block text-xs font-bold uppercase tracking-wider text-[#1D1D1F]"
                  >
                    Tổng suất
                  </label>
                  <input
                    id="fs-sale-stock"
                    type="number"
                    min={1}
                    required
                    value={fsSaleStock}
                    onChange={(e) => setFsSaleStock(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm font-semibold text-[#1D1D1F] tabular-nums outline-none transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#1D1D1F]/15"
                  />
                </div>
                <div>
                  <label
                    htmlFor="fs-user-limit"
                    className="block text-xs font-bold uppercase tracking-wider text-[#1D1D1F]"
                  >
                    Giới hạn/User
                  </label>
                  <input
                    id="fs-user-limit"
                    type="number"
                    min={1}
                    max={50}
                    required
                    value={fsPerUserLimit}
                    onChange={(e) => setFsPerUserLimit(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm font-semibold text-[#1D1D1F] tabular-nums outline-none transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#1D1D1F]/15"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={createFlashSaleMutation.isPending || fsSkus.length === 0}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#1D1D1F] px-4 text-sm font-bold text-white transition hover:bg-neutral-800 active:scale-[0.99] disabled:opacity-50"
              >
                {createFlashSaleMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                <span>Tạo chiến dịch Flash Sale</span>
              </button>
            </div>
          </form>

          <section className="rounded-2xl border border-neutral-200 bg-white p-6 lg:col-span-7">
            <div className="flex items-center justify-between gap-2 border-b border-neutral-100 pb-4">
              <div>
                <h2 className="text-base font-extrabold text-[#1D1D1F]">
                  Chiến dịch hiện tại &amp; Lịch mở bán
                </h2>
                <p className="mt-0.5 text-xs text-neutral-500">
                  Nạp trước tồn kho lên Redis (Warmup) để kích hoạt cổng trừ suất Lua nguyên tử.
                </p>
              </div>
              <span className="rounded-full bg-[#F5F5F7] px-2.5 py-1 text-xs font-bold text-[#1D1D1F] tabular-nums">
                {flashSalesQuery.data?.flashSales.length ?? 0} chiến dịch
              </span>
            </div>

            {flashSalesQuery.isLoading ? (
              <div className="space-y-3 pt-4">
                {[0, 1].map((idx) => (
                  <div
                    key={idx}
                    className="h-32 animate-pulse rounded-xl border border-neutral-200 bg-[#F5F5F7]"
                  />
                ))}
              </div>
            ) : !flashSalesQuery.data || flashSalesQuery.data.flashSales.length === 0 ? (
              <div className="py-12 text-center">
                <Flame className="mx-auto h-8 w-8 text-neutral-300" />
                <p className="mt-2 text-sm font-bold text-[#1D1D1F]">
                  Chưa có chiến dịch nào đang mở hoặc lên lịch
                </p>
                <p className="mt-1 text-xs text-neutral-500">
                  Sử dụng biểu mẫu bên trái để tạo khung giờ Flash Sale mới.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                {flashSalesQuery.data.flashSales.map((fs) => (
                  <div
                    key={fs.id}
                    className="rounded-xl border border-neutral-200 bg-[#F5F5F7]/50 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-extrabold text-[#1D1D1F]">{fs.name}</h3>
                          <FlashSaleStatusBadge status={fs.status} />
                        </div>
                        <p className="mt-1 text-xs text-neutral-500 tabular-nums">
                          {formatDateTime(fs.startsAt)} → {formatDateTime(fs.endsAt)}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={warmupMutation.isPending}
                        onClick={() => warmupMutation.mutate(fs.id)}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#D70018] px-4 text-xs font-extrabold text-white transition hover:bg-[#b80014] active:scale-[0.99] disabled:opacity-50"
                      >
                        <Zap className="h-3.5 w-3.5 fill-current" />
                        <span>Warmup Redis</span>
                      </button>
                    </div>

                    <div className="mt-3.5 overflow-x-auto rounded-xl border border-neutral-200 bg-white">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-neutral-200 bg-[#F5F5F7] text-neutral-600">
                          <tr>
                            <th className="px-3.5 py-2.5 font-bold uppercase tracking-wider">
                              Sản phẩm / SKU
                            </th>
                            <th className="px-3.5 py-2.5 font-bold uppercase tracking-wider">
                              Giá Flash
                            </th>
                            <th className="px-3.5 py-2.5 font-bold uppercase tracking-wider">
                              Redis Còn / Tổng
                            </th>
                            <th className="px-3.5 py-2.5 font-bold uppercase tracking-wider">
                              Trạng thái Redis
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100">
                          {fs.items.map((item) => (
                            <tr key={item.id}>
                              <td className="px-3.5 py-3">
                                <p className="font-bold text-[#1D1D1F]">{item.productName}</p>
                                <p className="font-mono text-[11px] text-neutral-500">
                                  {item.skuCode} · Max {item.perUserLimit}/user
                                </p>
                              </td>
                              <td className="px-3.5 py-3 tabular-nums">
                                <p className="font-extrabold text-[#D70018]">
                                  {formatVnd(item.flashPrice)}
                                </p>
                                {item.originalPrice > item.flashPrice && (
                                  <p className="text-[11px] text-neutral-400 line-through">
                                    {formatVnd(item.originalPrice)}
                                  </p>
                                )}
                              </td>
                              <td className="px-3.5 py-3 tabular-nums">
                                <span className="font-extrabold text-[#1D1D1F]">
                                  {item.remainingStock}
                                </span>{' '}
                                <span className="text-neutral-500">/ {item.saleStock}</span>
                                <p className="text-[11px] text-neutral-500">
                                  DB đã chốt: {item.soldCount}
                                </p>
                              </td>
                              <td className="px-3.5 py-3">
                                <span
                                  className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-bold ${
                                    item.isWarmedUp
                                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                      : 'border-amber-200 bg-amber-50 text-amber-800'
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
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          <form
            onSubmit={handleCreateProduct}
            className="rounded-2xl border border-neutral-200 bg-white p-6 lg:col-span-5"
          >
            <div className="border-b border-neutral-100 pb-4">
              <h2 className="text-base font-extrabold text-[#1D1D1F]">Thêm sản phẩm mới</h2>
              <p className="mt-0.5 text-xs text-neutral-500">
                Khởi tạo sản phẩm kèm biến thể SKU mặc định và tự động xóa cache danh mục.
              </p>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="prod-name"
                  className="block text-xs font-bold uppercase tracking-wider text-[#1D1D1F]"
                >
                  Tên sản phẩm
                </label>
                <input
                  id="prod-name"
                  type="text"
                  required
                  value={newProdName}
                  onChange={(e) => setNewProdName(e.target.value)}
                  placeholder="Apple Watch Ultra 2 Titanium"
                  className="mt-1.5 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3.5 text-sm text-[#1D1D1F] placeholder:text-neutral-400 outline-none transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#1D1D1F]/15"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="prod-category"
                    className="block text-xs font-bold uppercase tracking-wider text-[#1D1D1F]"
                  >
                    Danh mục
                  </label>
                  <select
                    id="prod-category"
                    value={newProdCategory}
                    onChange={(e) => setNewProdCategory(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3.5 text-sm text-[#1D1D1F] outline-none transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#1D1D1F]/15"
                  >
                    <option value="Smartphones">Smartphones</option>
                    <option value="Laptops">Laptops</option>
                    <option value="Audio">Audio</option>
                    <option value="Accessories">Accessories</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="prod-brand"
                    className="block text-xs font-bold uppercase tracking-wider text-[#1D1D1F]"
                  >
                    Thương hiệu
                  </label>
                  <input
                    id="prod-brand"
                    type="text"
                    value={newProdBrand}
                    onChange={(e) => setNewProdBrand(e.target.value)}
                    placeholder="Apple"
                    className="mt-1.5 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3.5 text-sm text-[#1D1D1F] placeholder:text-neutral-400 outline-none transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#1D1D1F]/15"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="prod-desc"
                  className="block text-xs font-bold uppercase tracking-wider text-[#1D1D1F]"
                >
                  Mô tả tóm tắt
                </label>
                <textarea
                  id="prod-desc"
                  rows={2}
                  value={newProdDesc}
                  onChange={(e) => setNewProdDesc(e.target.value)}
                  placeholder="Thông số kỹ thuật nổi bật và chính sách bảo hành..."
                  className="mt-1.5 w-full rounded-xl border border-neutral-300 bg-white p-3.5 text-sm text-[#1D1D1F] placeholder:text-neutral-400 outline-none transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#1D1D1F]/15"
                />
              </div>

              <div className="rounded-xl border border-neutral-200 bg-[#F5F5F7] p-4">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#1D1D1F]">
                  Biến thể SKU khởi tạo
                </p>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="prod-sku-code"
                      className="block text-xs font-bold text-neutral-700"
                    >
                      Mã SKU
                    </label>
                    <input
                      id="prod-sku-code"
                      type="text"
                      required
                      value={newSkuCode}
                      onChange={(e) => setNewSkuCode(e.target.value)}
                      placeholder="AWU2-TI-49"
                      className="mt-1 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 font-mono text-xs text-[#1D1D1F] outline-none transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#1D1D1F]/15"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="prod-sku-color"
                      className="block text-xs font-bold text-neutral-700"
                    >
                      Phiên bản / Màu
                    </label>
                    <input
                      id="prod-sku-color"
                      type="text"
                      value={newSkuColor}
                      onChange={(e) => setNewSkuColor(e.target.value)}
                      placeholder="Natural Titanium"
                      className="mt-1 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-xs text-[#1D1D1F] outline-none transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#1D1D1F]/15"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="prod-sku-price"
                      className="block text-xs font-bold text-neutral-700"
                    >
                      Giá niêm yết (VND)
                    </label>
                    <input
                      id="prod-sku-price"
                      type="number"
                      min={0}
                      required
                      value={newSkuPrice}
                      onChange={(e) => setNewSkuPrice(e.target.value)}
                      className="mt-1 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-xs font-semibold text-[#1D1D1F] tabular-nums outline-none transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#1D1D1F]/15"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="prod-sku-stock"
                      className="block text-xs font-bold text-neutral-700"
                    >
                      Tồn kho vật lý
                    </label>
                    <input
                      id="prod-sku-stock"
                      type="number"
                      min={0}
                      required
                      value={newSkuStock}
                      onChange={(e) => setNewSkuStock(e.target.value)}
                      className="mt-1 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-xs font-semibold text-[#1D1D1F] tabular-nums outline-none transition focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#1D1D1F]/15"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={createProductMutation.isPending}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#1D1D1F] px-4 text-sm font-bold text-white transition hover:bg-neutral-800 active:scale-[0.99] disabled:opacity-50"
              >
                {createProductMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                <span>
                  {createProductMutation.isPending ? 'Đang tạo sản phẩm...' : 'Tạo sản phẩm mới'}
                </span>
              </button>
            </div>
          </form>

          <div className="space-y-6 lg:col-span-7">
            {/* SKU Quick Editor Drawer Card (shown above or alongside when selected) */}
            {selectedProductQuery.data && (
              <section className="rounded-2xl border border-[#1D1D1F] bg-white p-6 shadow-xs">
                <div className="flex items-start justify-between gap-3 border-b border-neutral-100 pb-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#D70018]">
                      Optimistic Concurrency SKU Editor
                    </p>
                    <h2 className="mt-0.5 text-base font-extrabold text-[#1D1D1F]">
                      {selectedProductQuery.data.product.name}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedSlug('')}
                    aria-label="Đóng bảng sửa SKU"
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-neutral-200 text-neutral-600 hover:bg-[#F5F5F7] hover:text-[#1D1D1F]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-4 space-y-3">
                  {selectedProductQuery.data.product.skus.map((sku) => {
                    const edit = skuEdits[sku.id] ?? {
                      price: String(sku.price),
                      stock: String(sku.stockQuantity),
                    };
                    const priceInputId = `sku-price-${sku.id}`;
                    const stockInputId = `sku-stock-${sku.id}`;

                    return (
                      <div
                        key={sku.id}
                        className="flex flex-col justify-between gap-4 rounded-xl border border-neutral-200 bg-[#F5F5F7] p-4 sm:flex-row sm:items-end"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-extrabold text-[#1D1D1F]">
                              {sku.skuCode}
                            </span>
                            <span className="rounded border border-neutral-300 bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-neutral-600 tabular-nums">
                              v{sku.version}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-neutral-600 tabular-nums">
                            {formatAttributes(sku.attributes)} · Giữ chỗ:{' '}
                            <strong>{sku.reservedQuantity}</strong> · Khả dụng:{' '}
                            <strong className="text-emerald-700">{sku.availableQuantity}</strong>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-end gap-2.5">
                          <div>
                            <label
                              htmlFor={priceInputId}
                              className="block text-[11px] font-bold uppercase tracking-wide text-neutral-600"
                            >
                              Giá bán (VND)
                            </label>
                            <input
                              id={priceInputId}
                              type="number"
                              min={0}
                              value={edit.price}
                              onChange={(e) =>
                                setSkuEdits((prev) => ({
                                  ...prev,
                                  [sku.id]: { ...edit, price: e.target.value },
                                }))
                              }
                              className="mt-1 h-11 w-36 rounded-xl border border-neutral-300 bg-white px-3 text-xs font-semibold text-[#1D1D1F] tabular-nums outline-none focus:border-[#1D1D1F]"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor={stockInputId}
                              className="block text-[11px] font-bold uppercase tracking-wide text-neutral-600"
                            >
                              Tồn vật lý
                            </label>
                            <input
                              id={stockInputId}
                              type="number"
                              min={sku.reservedQuantity}
                              value={edit.stock}
                              onChange={(e) =>
                                setSkuEdits((prev) => ({
                                  ...prev,
                                  [sku.id]: { ...edit, stock: e.target.value },
                                }))
                              }
                              className="mt-1 h-11 w-24 rounded-xl border border-neutral-300 bg-white px-3 text-xs font-semibold text-[#1D1D1F] tabular-nums outline-none focus:border-[#1D1D1F]"
                            />
                          </div>
                          <button
                            type="button"
                            disabled={updateSkuMutation.isPending}
                            onClick={() => updateSkuMutation.mutate(sku)}
                            className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#1D1D1F] px-4 text-xs font-bold text-white transition hover:bg-neutral-800 disabled:opacity-50"
                          >
                            <Save className="h-3.5 w-3.5" />
                            <span>Lưu SKU</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Products Table */}
            <section className="rounded-2xl border border-neutral-200 bg-white p-6">
              <div className="flex items-center justify-between gap-2 border-b border-neutral-100 pb-4">
                <h2 className="text-base font-extrabold text-[#1D1D1F]">
                  Danh mục sản phẩm hiện hành
                </h2>
                <span className="rounded-full bg-[#F5F5F7] px-2.5 py-1 text-xs font-bold text-[#1D1D1F] tabular-nums">
                  {productsQuery.data?.totalCount ?? 0} sản phẩm
                </span>
              </div>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-neutral-200 text-neutral-500">
                    <tr>
                      <th className="py-3 pr-3 font-bold uppercase tracking-wider">Sản phẩm</th>
                      <th className="py-3 pr-3 font-bold uppercase tracking-wider">Danh mục</th>
                      <th className="py-3 pr-3 font-bold uppercase tracking-wider">Giá từ</th>
                      <th className="py-3 pr-3 font-bold uppercase tracking-wider">Khả dụng</th>
                      <th className="py-3 text-right font-bold uppercase tracking-wider">
                        Thao tác
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {productsQuery.data?.items.map((p) => {
                      const isSelected = selectedSlug === p.slug;
                      return (
                        <tr
                          key={p.id}
                          className={isSelected ? 'bg-[#F5F5F7]/70' : 'hover:bg-[#F5F5F7]/40'}
                        >
                          <td className="py-3 pr-3">
                            <div className="flex items-center gap-3">
                              <ProductVisual
                                name={p.name}
                                category={p.category}
                                slug={p.slug}
                                brand={p.brand}
                                thumbnailUrl={p.thumbnailUrl}
                                zoomOnHover={false}
                                className="h-11 w-11 shrink-0 rounded-lg border border-neutral-200"
                              />
                              <div className="min-w-0">
                                <p className="truncate font-bold text-[#1D1D1F]">{p.name}</p>
                                <p className="truncate font-mono text-[11px] text-neutral-500">
                                  {p.slug}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 pr-3">
                            <span className="inline-flex rounded border border-neutral-200 bg-[#F5F5F7] px-2 py-0.5 font-semibold text-neutral-700">
                              {p.category}
                            </span>
                          </td>
                          <td className="py-3 pr-3 font-bold text-[#1D1D1F] tabular-nums">
                            {formatVnd(p.minPrice)}
                          </td>
                          <td className="py-3 pr-3">
                            <span
                              className={`inline-flex rounded border px-2 py-0.5 font-bold tabular-nums ${
                                p.totalAvailableStock > 0
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                  : 'border-red-200 bg-red-50 text-[#D70018]'
                              }`}
                            >
                              {p.totalAvailableStock}
                            </span>
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedSlug(p.slug)}
                                className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
                                  isSelected
                                    ? 'border-[#1D1D1F] bg-[#1D1D1F] text-white'
                                    : 'border-neutral-300 bg-white text-[#1D1D1F] hover:bg-[#F5F5F7]'
                                }`}
                              >
                                <SlidersHorizontal className="h-3.5 w-3.5" />
                                <span>Sửa SKU</span>
                              </button>
                              <button
                                type="button"
                                disabled={archiveProductMutation.isPending}
                                onClick={() => archiveProductMutation.mutate(p.id)}
                                aria-label={`Lưu trữ mềm sản phẩm ${p.name}`}
                                title="Lưu trữ mềm (Soft Archive)"
                                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-red-200 bg-white text-[#D70018] transition hover:bg-red-50 disabled:opacity-50"
                              >
                                <Archive className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
