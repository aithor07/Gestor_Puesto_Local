import { useMemo } from 'react';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { and, gte, eq } from 'drizzle-orm';
import { db } from '@/src/db/client';
import { sales } from '@/src/db/schema';
import type { Sale, OrderLineItem, OrderModifier } from '@/src/db/schema';
import { getStartOfDay, toSQLiteDate, parseSQLiteDate } from '@/src/utils/dates';

// ─────────────────────────────────────────────
// Tipos
// ─────────────────────────────────────────────

export type TimePeriod = 'daily' | 'weekly' | 'monthly';

export type TopProduct = {
  productId: number;
  productName: string;
  totalQuantity: number;
  totalRevenue: number;
};

export type TopModifier = {
  modifierId: number;
  name: string;
  totalCount: number;
  totalRevenue: number;
};

export type DashboardData = {
  /** Total de ingresos con IVA en el período */
  totalRevenue: number;
  /** Total de ingresos sin IVA */
  totalRevenueWithoutVat: number;
  /** Total de IVA recaudado */
  totalVat: number;
  /** Número de pedidos en el período */
  totalOrders: number;
  /** Ticket medio (ingresos / pedidos) */
  averageTicket: number;
  /** Total de unidades vendidas */
  totalItemsSold: number;
  /** Top 10 productos más vendidos */
  topProducts: TopProduct[];
  /** Top 10 modificadores/extras más vendidos */
  topModifiers: TopModifier[];
  /** Datos de ingresos por día (para la mini-gráfica) */
  revenueByDay: { date: string; revenue: number }[];
  /** Está cargando */
  isLoading: boolean;
};

// ─────────────────────────────────────────────
// Helpers de fecha
// ─────────────────────────────────────────────

function getStartDate(period: TimePeriod): Date {
  const now = new Date();
  switch (period) {
    case 'daily':
      return getStartOfDay(now);
    case 'weekly': {
      const d = getStartOfDay(now);
      d.setDate(d.getDate() - 6);
      return d;
    }
    case 'monthly': {
      const d = getStartOfDay(now);
      d.setDate(d.getDate() - 29);
      return d;
    }
  }
}

function formatDateKey(dateStr: string): string {
  try {
    const d = parseSQLiteDate(dateStr);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  } catch {
    return 'unknown';
  }
}

function formatShortDate(dateKey: string): string {
  try {
    const d = new Date(dateKey + 'T00:00:00');
    return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
  } catch {
    return dateKey;
  }
}

// ─────────────────────────────────────────────
// Hook principal
// ─────────────────────────────────────────────

export function useDashboardData(period: TimePeriod): DashboardData {
  const startDate = getStartDate(period);
  const startDateStr = toSQLiteDate(startDate);

  // Query reactiva: todas las ventas no anuladas desde startDate
  const { data: allSales } = useLiveQuery(
    db
      .select()
      .from(sales)
      .where(
        and(
          gte(sales.timestamp, startDateStr),
          eq(sales.isVoided, false)
        )
      )
  );

  // Track loading based on whether data is undefined (initial load)
  const isLoading = allSales === undefined;

  // Calcular métricas derivadas
  return useMemo(() => {
    const salesData = allSales ?? [];

    if (salesData.length === 0) {
      return {
        totalRevenue: 0,
        totalRevenueWithoutVat: 0,
        totalVat: 0,
        totalOrders: 0,
        averageTicket: 0,
        totalItemsSold: 0,
        topProducts: [],
        topModifiers: [],
        revenueByDay: [],
        isLoading,
      };
    }

    // ── Métricas básicas ──
    let totalRevenue = 0;
    let totalRevenueWithoutVat = 0;
    let totalItemsSold = 0;

    // ── Acumuladores para tops ──
    const productMap = new Map<number, TopProduct>();
    const modifierMap = new Map<number, TopModifier>();
    const dayMap = new Map<string, number>();

    for (const sale of salesData) {
      totalRevenue += sale.totalWithVat;
      totalRevenueWithoutVat += sale.totalWithoutVat;

      // Agrupar ingresos por día
      const dayKey = formatDateKey(sale.timestamp);
      dayMap.set(dayKey, (dayMap.get(dayKey) ?? 0) + sale.totalWithVat);

      // Parsear detalles del pedido
      let orderLines: OrderLineItem[] = [];
      try {
        orderLines = JSON.parse(sale.orderDetailsJson) as OrderLineItem[];
      } catch {
        continue;
      }

      for (const line of orderLines) {
        totalItemsSold += line.quantity;

        // Acumular producto
        const existing = productMap.get(line.productId);
        if (existing) {
          existing.totalQuantity += line.quantity;
          existing.totalRevenue += line.lineTotal;
        } else {
          productMap.set(line.productId, {
            productId: line.productId,
            productName: line.productName,
            totalQuantity: line.quantity,
            totalRevenue: line.lineTotal,
          });
        }

        // Acumular modificadores
        for (const mod of line.modifiers) {
          const existingMod = modifierMap.get(mod.modifierId);
          if (existingMod) {
            existingMod.totalCount += line.quantity;
            existingMod.totalRevenue += mod.price * line.quantity;
          } else {
            modifierMap.set(mod.modifierId, {
              modifierId: mod.modifierId,
              name: mod.name,
              totalCount: line.quantity,
              totalRevenue: mod.price * line.quantity,
            });
          }
        }
      }
    }

    // ── Ordenar tops ──
    const topProducts = Array.from(productMap.values())
      .sort((a, b) => b.totalQuantity - a.totalQuantity)
      .slice(0, 10);

    const topModifiers = Array.from(modifierMap.values())
      .sort((a, b) => b.totalCount - a.totalCount)
      .slice(0, 10);

    // ── Revenue por día (ordenado) ──
    const revenueByDay = Array.from(dayMap.entries())
      .map(([date, revenue]) => ({ date: formatShortDate(date), revenue }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const totalVat = totalRevenue - totalRevenueWithoutVat;
    const totalOrders = salesData.length;
    const averageTicket = totalOrders > 0 ? totalRevenue / totalOrders : 0;

    return {
      totalRevenue,
      totalRevenueWithoutVat,
      totalVat,
      totalOrders,
      averageTicket,
      totalItemsSold,
      topProducts,
      topModifiers,
      revenueByDay,
      isLoading,
    };
  }, [allSales, isLoading]);
}
