export type UserRole = 'customer' | 'admin';

export type ProductStatus = 'draft' | 'active' | 'archived';

export type FlashSaleStatus = 'draft' | 'scheduled' | 'active' | 'ended' | 'cancelled';

export type OrderStatus = 'pending_payment' | 'paid' | 'cancelled' | 'expired';

export type PaymentStatus = 'pending' | 'succeeded' | 'failed' | 'refunded';

export type AttributeValue = string | number | boolean | null;

export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface ApiProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  errorCode?: string;
  traceId?: string;
  errors?: Record<string, string[]>;
}

// --- Auth ---
export interface UserDto {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
  user: UserDto;
}

export interface RegisterRequest {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

// --- Catalog ---
export interface ProductListQuery {
  search?: string;
  category?: string;
  sortBy?: 'newest' | 'price_asc' | 'price_desc' | 'name_asc';
  page?: number;
  pageSize?: number;
}

export interface ProductSummaryDto {
  id: string;
  name: string;
  slug: string;
  category: string;
  brand: string | null;
  thumbnailUrl: string | null;
  status: ProductStatus;
  minPrice: number;
  maxPrice: number;
  totalAvailableStock: number;
  createdAt: string;
}

export interface ProductSkuDto {
  id: string;
  productId: string;
  skuCode: string;
  attributes: Record<string, AttributeValue>;
  price: number;
  originalPrice: number | null;
  stockQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  version: number;
  isActive: boolean;
}

export interface ProductDetailDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  category: string;
  brand: string | null;
  thumbnailUrl: string | null;
  status: ProductStatus;
  createdAt: string;
  updatedAt: string;
  skus: ProductSkuDto[];
}

export interface CreateSkuRequest {
  skuCode: string;
  attributes?: Record<string, AttributeValue>;
  price: number;
  originalPrice?: number | null;
  stockQuantity: number;
  isActive?: boolean;
}

export interface CreateProductRequest {
  name: string;
  slug?: string;
  description?: string;
  category: string;
  brand?: string;
  thumbnailUrl?: string;
  status?: ProductStatus;
  skus?: CreateSkuRequest[];
}

export interface UpdateProductRequest {
  name: string;
  slug?: string;
  description?: string;
  category: string;
  brand?: string;
  thumbnailUrl?: string;
  status: ProductStatus;
}

export interface UpdateSkuRequest {
  skuCode?: string;
  attributes?: Record<string, AttributeValue>;
  price?: number;
  originalPrice?: number | null;
  stockQuantity?: number;
  isActive?: boolean;
  expectedVersion?: number;
}

// --- Orders ---
export interface ShippingAddressDto {
  recipientName: string;
  phone: string;
  street: string;
  ward: string;
  district: string;
  city: string;
}

export interface CreateOrderItemRequest {
  skuId: string;
  quantity: number;
}

export interface CreateOrderRequest {
  items: CreateOrderItemRequest[];
  shippingAddress: ShippingAddressDto;
  idempotencyKey?: string;
}

export interface OrderItemDto {
  id: string;
  skuId: string;
  flashSaleItemId: string | null;
  productNameSnapshot: string;
  skuCodeSnapshot: string;
  attributesSnapshot: Record<string, AttributeValue>;
  unitPrice: number;
  originalUnitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface OrderPaymentSummaryDto {
  id: string;
  provider: string;
  providerTransactionId: string | null;
  amount: number;
  currency: string;
  status: PaymentStatus;
  processedAt: string | null;
  createdAt: string;
}

export interface OrderDto {
  id: string;
  orderNumber: string;
  userId: string;
  status: OrderStatus;
  totalAmount: number;
  currency: string;
  idempotencyKey: string;
  shippingAddress: ShippingAddressDto | null;
  expiresAt: string;
  paidAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  version: number;
  createdAt: string;
  items: OrderItemDto[];
  payments: OrderPaymentSummaryDto[];
}

// --- Payments ---
export interface CreatePaymentIntentRequest {
  provider?: string;
  idempotencyKey?: string;
}

export interface PaymentIntentResponse {
  paymentId: string;
  orderId: string;
  orderNumber: string;
  provider: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  idempotencyKey: string;
  expiresAt: string;
  mockCheckoutUrl: string;
  suggestedProviderTransactionId: string;
}

export interface PaymentWebhookPayload {
  provider: string;
  providerTransactionId: string;
  orderId: string;
  paymentId: string | null;
  eventStatus: 'succeeded' | 'failed';
  amount: number;
  currency: string;
}

export interface WebhookProcessResponse {
  processed: boolean;
  alreadyProcessed: boolean;
  orderId: string;
  providerTransactionId: string;
  status: string;
  message: string;
}

// --- Flash Sales ---
export interface FlashSaleItemDto {
  id: string;
  flashSaleId: string;
  skuId: string;
  productId: string;
  productName: string;
  productSlug: string;
  productThumbnailUrl: string | null;
  skuCode: string;
  attributes: Record<string, AttributeValue>;
  originalPrice: number;
  flashPrice: number;
  saleStock: number;
  soldCount: number;
  remainingStock: number;
  perUserLimit: number;
  isWarmedUp: boolean;
}

export interface FlashSaleDto {
  id: string;
  name: string;
  description: string | null;
  startsAt: string;
  endsAt: string;
  status: FlashSaleStatus;
  items: FlashSaleItemDto[];
}

export interface ActiveFlashSalesResponse {
  serverTimeUtc: string;
  flashSales: FlashSaleDto[];
}

export interface CreateFlashSaleItemRequest {
  skuId: string;
  flashPrice: number;
  saleStock: number;
  perUserLimit: number;
}

export interface CreateFlashSaleRequest {
  name: string;
  description?: string;
  startsAt: string;
  endsAt: string;
  items: CreateFlashSaleItemRequest[];
}

export interface WarmupFlashSaleResponse {
  flashSaleId: string;
  status: FlashSaleStatus;
  startsAt: string;
  endsAt: string;
  warmedItemCount: number;
  items: Array<{
    flashSaleItemId: string;
    skuId: string;
    warmedStock: number;
    perUserLimit: number;
  }>;
}

export interface ReserveFlashSaleRequest {
  quantity: number;
  shippingAddress: ShippingAddressDto;
  idempotencyKey?: string;
}

export interface FlashSaleReservationAcceptedResponse {
  reservationId: string;
  flashSaleId: string;
  flashSaleItemId: string;
  idempotencyKey: string;
  status: string;
  quantity: number;
  remainingStock: number;
  alreadyReserved: boolean;
  checkOrderUrl: string;
}
