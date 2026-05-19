import { useMemo } from 'react';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { and, gte, eq } from 'drizzle-orm';
import { db } from '@/src/db/client';
import { sales } from '@/src/db/schema';
import type { Sale } from '@/src/db/schema';

export type TodaySalesSummary = {
  totalRevenue: number;
  totalOrders: number;
  cashRevenue: number;
  cardRevenue: number;
  freeRevenue: number;
  cashOrders: number;
  cardOrders: number;
  freeOrders: number;
  isLoading: boolean;
};

function getStartOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function toSQLiteDate(date: Date): string {
  return date.toISOString().replace('T', ' ').replace('.000Z', '').replace('Z', '');
}

/**
 * Hook que devuelve un resumen exclusivo de las ventas de hoy,
 * desglosadas por método de pago (efectivo vs tarjeta).
 */
export function useTodaySales(): TodaySalesSummary {
  const startOfDay = getStartOfDay(new Date());
  const startOfDayStr = toSQLiteDate(startOfDay);

  const { data: todaySales } = useLiveQuery(
    db
      .select()
      .from(sales)
      .where(
        and(
          gte(sales.timestamp, startOfDayStr),
          eq(sales.isVoided, false)
        )
      )
  );

  return useMemo(() => {
    const salesData = todaySales ?? [];

    if (salesData.length === 0) {
      return {
        totalRevenue: 0,
        totalOrders: 0,
        cashRevenue: 0,
        cardRevenue: 0,
        freeRevenue: 0,
        cashOrders: 0,
        cardOrders: 0,
        freeOrders: 0,
        isLoading: false,
      };
    }

    let totalRevenue = 0;
    let cashRevenue = 0;
    let cardRevenue = 0;
    let freeRevenue = 0;
    let cashOrders = 0;
    let cardOrders = 0;
    let freeOrders = 0;

    for (const sale of salesData) {
      totalRevenue += sale.totalWithVat;
      if (sale.paymentMethod === 'cash') {
        cashRevenue += sale.totalWithVat;
        cashOrders += 1;
      } else if (sale.paymentMethod === 'card') {
        cardRevenue += sale.totalWithVat;
        cardOrders += 1;
      } else if (sale.paymentMethod === 'free') {
        freeRevenue += sale.totalWithVat;
        freeOrders += 1;
      }
    }

    return {
      totalRevenue,
      totalOrders: salesData.length,
      cashRevenue,
      cardRevenue,
      freeRevenue,
      cashOrders,
      cardOrders,
      freeOrders,
      isLoading: false,
    };
  }, [todaySales]);
}
