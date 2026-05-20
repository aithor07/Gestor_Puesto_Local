import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { OrderModifier } from '@/src/db/schema';

// ─────────────────────────────────────────────
// Tipos del carrito
// ─────────────────────────────────────────────

/** Línea individual en el carrito (producto + modificadores seleccionados) */
export type CartItem = {
  /** ID único de la línea del carrito (para diferenciar el mismo producto con distintos mods) */
  cartItemId: string;
  productId: number;
  productName: string;
  basePrice: number;
  imageUri: string | null;
  quantity: number;
  modifiers: OrderModifier[];
  /** Nota opcional para la línea (ej: "SIN CACAHUETES", "Bien hecho") */
  notes: string;
  /** Precio de una unidad = basePrice + sum(modifier.price) */
  unitPrice: number;
  /** Total de la línea = unitPrice * quantity */
  lineTotal: number;
};

export type DiscountType = 'none' | 'percentage' | 'fixed' | 'free';

export type CartState = {
  items: CartItem[];
  /** Tipo de IVA en porcentaje para desglose informativo (ej. 10 = 10%) */
  vatRate: number;
  /** Tipo de descuento aplicado */
  discountType: DiscountType;
  /** Valor del descuento (porcentaje o cantidad fija en €) */
  discountValue: number;
};

export type CartActions = {
  /** Añadir un producto al carrito (con o sin modificadores) */
  addItem: (params: {
    productId: number;
    productName: string;
    basePrice: number;
    imageUri: string | null;
    modifiers: OrderModifier[];
  }) => void;

  /** Incrementar cantidad de una línea */
  incrementItem: (cartItemId: string) => void;

  /** Decrementar cantidad de una línea (si llega a 0, se elimina) */
  decrementItem: (cartItemId: string) => void;

  /** Eliminar una línea completa del carrito */
  removeItem: (cartItemId: string) => void;

  /** Establecer una nota en una línea del carrito */
  setNote: (cartItemId: string, note: string) => void;

  /** Vaciar todo el carrito */
  clearCart: () => void;

  /** Cambiar el tipo de IVA */
  setVatRate: (rate: number) => void;

  /** Aplicar un descuento al pedido */
  setDiscount: (type: DiscountType, value: number) => void;

  /** Eliminar el descuento */
  clearDiscount: () => void;

  // ── Getters calculados ──
  /** Subtotal con IVA incluido */
  getSubtotal: () => number;
  /** Importe del descuento en € */
  getDiscountAmount: () => number;
  /** Subtotal después del descuento (con IVA incluido) */
  getDiscountedSubtotal: () => number;
  /** Importe del IVA extraído del precio (los precios ya incluyen IVA) */
  getVatAmount: () => number;
  /** Total (IVA ya incluido en los precios) */
  getTotal: () => number;
  /** Número total de artículos */
  getTotalItems: () => number;
};

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────

/** Genera una clave única para agrupar items con los mismos modificadores */
function generateCartItemId(productId: number, modifiers: OrderModifier[]): string {
  const modKey = modifiers
    .map((m) => m.modifierId)
    .sort((a, b) => a - b)
    .join('-');
  return `${productId}::${modKey}`;
}

/** Calcula el precio unitario (base + mods) */
function calcUnitPrice(basePrice: number, modifiers: OrderModifier[]): number {
  return basePrice + modifiers.reduce((sum, m) => sum + m.price, 0);
}

// ─────────────────────────────────────────────
// Store
// ─────────────────────────────────────────────

export const useCartStore = create<CartState & CartActions>()(
  persist(
    (set, get) => ({
  items: [],
  vatRate: 10, // IVA por defecto 10%
  discountType: 'none',
  discountValue: 0,

  addItem: ({ productId, productName, basePrice, imageUri, modifiers }) => {
    const cartItemId = generateCartItemId(productId, modifiers);
    const unitPrice = calcUnitPrice(basePrice, modifiers);

    set((state) => {
      const existingIndex = state.items.findIndex((i) => i.cartItemId === cartItemId);

      if (existingIndex >= 0) {
        // Ya existe → incrementar cantidad
        const updatedItems = [...state.items];
        const existing = updatedItems[existingIndex];
        const newQty = existing.quantity + 1;
        updatedItems[existingIndex] = {
          ...existing,
          quantity: newQty,
          lineTotal: unitPrice * newQty,
        };
        return { items: updatedItems };
      }

      // Nuevo item
      return {
        items: [
          ...state.items,
          {
            cartItemId,
            productId,
            productName,
            basePrice,
            imageUri,
            quantity: 1,
            modifiers,
            notes: '',
            unitPrice,
            lineTotal: unitPrice,
          },
        ],
      };
    });
  },

  incrementItem: (cartItemId) => {
    set((state) => ({
      items: state.items.map((item) => {
        if (item.cartItemId !== cartItemId) return item;
        const newQty = item.quantity + 1;
        return { ...item, quantity: newQty, lineTotal: item.unitPrice * newQty };
      }),
    }));
  },

  decrementItem: (cartItemId) => {
    set((state) => {
      const updated = state.items
        .map((item) => {
          if (item.cartItemId !== cartItemId) return item;
          const newQty = item.quantity - 1;
          if (newQty <= 0) return null;
          return { ...item, quantity: newQty, lineTotal: item.unitPrice * newQty };
        })
        .filter(Boolean) as CartItem[];
      return { items: updated };
    });
  },

  removeItem: (cartItemId) => {
    set((state) => ({
      items: state.items.filter((i) => i.cartItemId !== cartItemId),
    }));
  },

  setNote: (cartItemId, note) => {
    set((state) => ({
      items: state.items.map((item) =>
        item.cartItemId === cartItemId ? { ...item, notes: note } : item
      ),
    }));
  },

  clearCart: () => set({ items: [], discountType: 'none', discountValue: 0 }),

  setVatRate: (rate) => set({ vatRate: rate }),

  setDiscount: (type, value) => set({ discountType: type, discountValue: value }),

  clearDiscount: () => set({ discountType: 'none', discountValue: 0 }),

  getSubtotal: () => {
    return get().items.reduce((sum, item) => sum + item.lineTotal, 0);
  },

  getDiscountAmount: () => {
    const { discountType, discountValue } = get();
    const subtotal = get().getSubtotal();

    if (discountType === 'free') return subtotal;
    if (discountType === 'percentage') return subtotal * (discountValue / 100);
    if (discountType === 'fixed') return Math.min(discountValue, subtotal);
    return 0;
  },

  getDiscountedSubtotal: () => {
    return get().getSubtotal() - get().getDiscountAmount();
  },

  getVatAmount: () => {
    const discountedSubtotal = get().getDiscountedSubtotal();
    // Prices already include IVA, so we extract the IVA portion
    return discountedSubtotal - (discountedSubtotal / (1 + get().vatRate / 100));
  },

  getTotal: () => {
    // Prices already include IVA, so total equals the discounted subtotal
    return get().getDiscountedSubtotal();
  },

  getTotalItems: () => {
    return get().items.reduce((sum, item) => sum + item.quantity, 0);
  },
    }),
    {
      name: 'cart-storage',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        items: state.items,
        vatRate: state.vatRate,
        discountType: state.discountType,
        discountValue: state.discountValue,
      }),
    }
  )
);
