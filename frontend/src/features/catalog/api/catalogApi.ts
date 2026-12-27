import { httpClient } from '@/shared/api/httpClient';
import type {
  CreateProductRequest,
  CreateSkuRequest,
  PagedResult,
  ProductDetailDto,
  ProductListQuery,
  ProductSkuDto,
  ProductSummaryDto,
  UpdateProductRequest,
  UpdateSkuRequest,
} from '@/shared/types/api';

export interface ProductDetailWithCache {
  product: ProductDetailDto;
  cacheStatus: string | null;
}

export const catalogApi = {
  listProducts: async (query: ProductListQuery): Promise<PagedResult<ProductSummaryDto>> => {
    const res = await httpClient.get<PagedResult<ProductSummaryDto>>('/products', {
      params: {
        search: query.search || undefined,
        category: query.category || undefined,
        sortBy: query.sortBy || 'newest',
        page: query.page ?? 1,
        pageSize: query.pageSize ?? 12,
      },
    });
    return res.data;
  },

  getProductBySlug: async (slug: string): Promise<ProductDetailWithCache> => {
    const res = await httpClient.get<ProductDetailDto>(`/products/${encodeURIComponent(slug)}`);
    const rawHeader = res.headers['x-cache'];
    return {
      product: res.data,
      cacheStatus: typeof rawHeader === 'string' ? rawHeader : null,
    };
  },

  createProduct: async (payload: CreateProductRequest): Promise<ProductDetailDto> => {
    const res = await httpClient.post<ProductDetailDto>('/admin/products', payload);
    return res.data;
  },

  updateProduct: async (id: string, payload: UpdateProductRequest): Promise<ProductDetailDto> => {
    const res = await httpClient.put<ProductDetailDto>(`/admin/products/${id}`, payload);
    return res.data;
  },

  archiveProduct: async (id: string): Promise<void> => {
    await httpClient.delete(`/admin/products/${id}`);
  },

  createSku: async (productId: string, payload: CreateSkuRequest): Promise<ProductSkuDto> => {
    const res = await httpClient.post<ProductSkuDto>(`/admin/products/${productId}/skus`, payload);
    return res.data;
  },

  updateSku: async (skuId: string, payload: UpdateSkuRequest): Promise<ProductSkuDto> => {
    const res = await httpClient.put<ProductSkuDto>(`/admin/skus/${skuId}`, payload);
    return res.data;
  },
};
