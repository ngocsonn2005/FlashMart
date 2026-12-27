import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface CartItem {
  skuId: string;
  productId: string;
  productSlug: string;
  productName: string;
  skuCode: string;
  attributesLabel: string;
  unitPrice: number;
  originalPrice: number | null;
  quantity: number;
  maxStock: number;
}

interface CartState {
  items: CartItem[];
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  toggleDrawer: () => void;
  addItem: (item: CartItem) => void;
  updateQuantity: (skuId: string, quantity: number) => void;
  removeItem: (skuId: string) => void;
  clear: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      isDrawerOpen: false,
      openDrawer: () => set({ isDrawerOpen: true }),
      closeDrawer: () => set({ isDrawerOpen: false }),
      toggleDrawer: () => set((state) => ({ isDrawerOpen: !state.isDrawerOpen })),
      addItem: (item) =>
        set((state) => {
          const existing = state.items.find((i) => i.skuId === item.skuId);
          if (existing) {
            const nextQty = Math.min(
              Math.max(1, item.maxStock),
              existing.quantity + item.quantity
            );
            return {
              items: state.items.map((i) =>
                i.skuId === item.skuId
                  ? { ...i, quantity: nextQty, unitPrice: item.unitPrice, maxStock: item.maxStock }
                  : i
              ),
              isDrawerOpen: true,
            };
          }
          return {
            items: [...state.items, { ...item, quantity: Math.min(item.quantity, Math.max(1, item.maxStock)) }],
            isDrawerOpen: true,
          };
        }),
      updateQuantity: (skuId, quantity) =>
        set((state) => {
          if (quantity <= 0) {
            return { items: state.items.filter((i) => i.skuId !== skuId) };
          }
          return {
            items: state.items.map((i) =>
              i.skuId === skuId
                ? { ...i, quantity: Math.min(quantity, Math.max(1, i.maxStock)) }
                : i
            ),
          };
        }),
      removeItem: (skuId) =>
        set((state) => ({
          items: state.items.filter((i) => i.skuId !== skuId),
        })),
      clear: () => set({ items: [] }),
    }),
    {
      name: 'flashmart-cart',
      partialize: (state) => ({ items: state.items }),
    }
  )
);

export function selectCartSubtotal(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
}

export function selectCartCount(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}
