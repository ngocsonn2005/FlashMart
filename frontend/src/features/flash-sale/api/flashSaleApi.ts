import { httpClient } from '@/shared/api/httpClient';
import type {
  ActiveFlashSalesResponse,
  CreateFlashSaleRequest,
  FlashSaleDto,
  FlashSaleReservationAcceptedResponse,
  ReserveFlashSaleRequest,
  WarmupFlashSaleResponse,
} from '@/shared/types/api';

export const flashSaleApi = {
  getActive: async (): Promise<ActiveFlashSalesResponse> => {
    const res = await httpClient.get<ActiveFlashSalesResponse>('/flash-sales/active');
    return res.data;
  },

  reserveItem: async (
    flashSaleId: string,
    itemId: string,
    idempotencyKey: string,
    payload: ReserveFlashSaleRequest
  ): Promise<FlashSaleReservationAcceptedResponse> => {
    const res = await httpClient.post<FlashSaleReservationAcceptedResponse>(
      `/flash-sales/${flashSaleId}/items/${itemId}/reserve`,
      payload,
      {
        headers: {
          'Idempotency-Key': idempotencyKey,
        },
      }
    );
    return res.data;
  },

  createFlashSale: async (payload: CreateFlashSaleRequest): Promise<FlashSaleDto> => {
    const res = await httpClient.post<FlashSaleDto>('/admin/flash-sales', payload);
    return res.data;
  },

  warmupFlashSale: async (
    flashSaleId: string,
    activateNow: boolean
  ): Promise<WarmupFlashSaleResponse> => {
    const res = await httpClient.post<WarmupFlashSaleResponse>(
      `/admin/flash-sales/${flashSaleId}/warmup`,
      { activateNow }
    );
    return res.data;
  },
};
