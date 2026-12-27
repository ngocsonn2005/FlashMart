import { httpClient } from '@/shared/api/httpClient';
import type {
  CreateOrderRequest,
  OrderDto,
  PagedResult,
  PaymentIntentResponse,
  WebhookProcessResponse,
} from '@/shared/types/api';

export const orderApi = {
  createOrder: async (payload: CreateOrderRequest, idempotencyKey: string): Promise<OrderDto> => {
    const res = await httpClient.post<OrderDto>('/orders', payload, {
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
    });
    return res.data;
  },

  listMyOrders: async (page = 1, pageSize = 10): Promise<PagedResult<OrderDto>> => {
    const res = await httpClient.get<PagedResult<OrderDto>>('/orders', {
      params: { page, pageSize },
    });
    return res.data;
  },

  getOrderById: async (orderId: string): Promise<OrderDto> => {
    const res = await httpClient.get<OrderDto>(`/orders/${orderId}`);
    return res.data;
  },

  getOrderByIdempotencyKey: async (idempotencyKey: string): Promise<OrderDto> => {
    const res = await httpClient.get<OrderDto>(
      `/orders/by-idempotency/${encodeURIComponent(idempotencyKey)}`
    );
    return res.data;
  },

  cancelOrder: async (orderId: string, reason?: string): Promise<OrderDto> => {
    const res = await httpClient.post<OrderDto>(`/orders/${orderId}/cancel`, {
      reason: reason || undefined,
    });
    return res.data;
  },

  createPaymentIntent: async (
    orderId: string,
    idempotencyKey: string,
    provider = 'mock_pay'
  ): Promise<PaymentIntentResponse> => {
    const res = await httpClient.post<PaymentIntentResponse>(
      `/orders/${orderId}/payments/intent`,
      { provider, idempotencyKey },
      {
        headers: {
          'Idempotency-Key': idempotencyKey,
        },
      }
    );
    return res.data;
  },

  sendSignedWebhook: async (
    rawBody: string,
    signatureHex: string
  ): Promise<WebhookProcessResponse> => {
    const res = await httpClient.post<WebhookProcessResponse>('/payments/webhook', rawBody, {
      headers: {
        'Content-Type': 'application/json',
        'X-Signature': `sha256=${signatureHex}`,
      },
      transformRequest: [(data: string) => data],
    });
    return res.data;
  },
};
