import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { and, gte, lte, eq } from 'drizzle-orm';
import { db } from '@/src/db/client';
import { sales } from '@/src/db/schema';
import type { OrderLineItem } from '@/src/db/schema';
import { getStartOfDay, toSQLiteDate, parseSQLiteDate } from '@/src/utils/dates';

/**
 * Genera un CSV de las ventas del mes seleccionado y lo comparte
 * mediante el menú nativo de compartir de Android/iOS.
 */
export async function exportMonthlySalesCSV(year: number, month: number) {
  const monthStart = new Date(year, month - 1, 1, 0, 0, 0, 0);
  const monthEnd = new Date(year, month, 0, 23, 59, 59, 999);

  const monthSales = await db
    .select()
    .from(sales)
    .where(
      and(
        gte(sales.timestamp, toSQLiteDate(monthStart)),
        lte(sales.timestamp, toSQLiteDate(monthEnd)),
        eq(sales.isVoided, false)
      )
    );

  if (monthSales.length === 0) {
    throw new Error('No hay ventas en este mes');
  }

  // ── CSV Headers ──
  const headers = [
    'ID',
    'Fecha',
    'Cliente',
    'Método de Pago',
    'Subtotal (sin IVA)',
    'IVA',
    'Total (con IVA)',
    'Productos',
    'Cantidad Total',
  ];

  const rows: string[][] = [];

  for (const sale of monthSales) {
    let orderLines: OrderLineItem[] = [];
    try {
      orderLines = JSON.parse(sale.orderDetailsJson) as OrderLineItem[];
    } catch {
      // Saltar ventas con JSON corrupto
      continue;
    }

    const totalItems = orderLines.reduce((sum, line) => sum + line.quantity, 0);
    const productsDesc = orderLines
      .map((line) => {
        const mods =
          line.modifiers.length > 0
            ? ` (+${line.modifiers.map((m) => m.name).join(', ')})`
            : '';
        const note = line.notes ? ` [${line.notes}]` : '';
        return `${line.productName}${mods} x${line.quantity}${note}`;
      })
      .join(' | ');

    const vatAmount = sale.totalWithVat - sale.totalWithoutVat;

    rows.push([
      sale.id.toString(),
      parseSQLiteDate(sale.timestamp).toLocaleString('es-ES'),
      sale.customerName || '',
      sale.paymentMethod === 'cash' ? 'Efectivo' : sale.paymentMethod === 'card' ? 'Tarjeta' : 'Invitación',
      sale.totalWithoutVat.toFixed(2),
      vatAmount.toFixed(2),
      sale.totalWithVat.toFixed(2),
      productsDesc,
      totalItems.toString(),
    ]);
  }

  // ── Fila de totales ──
  const totalRevenue = monthSales.reduce((sum, s) => sum + s.totalWithVat, 0);
  const totalWithoutVat = monthSales.reduce((sum, s) => sum + s.totalWithoutVat, 0);
  const totalVat = totalRevenue - totalWithoutVat;
  const totalItemsAll = monthSales.reduce((sum, s) => {
    let lines: OrderLineItem[] = [];
    try {
      lines = JSON.parse(s.orderDetailsJson);
    } catch {
      return sum;
    }
    return sum + lines.reduce((s2, l) => s2 + l.quantity, 0);
  }, 0);

  rows.push([
    '',
    'TOTALES',
    '',
    '',
    totalWithoutVat.toFixed(2),
    totalVat.toFixed(2),
    totalRevenue.toFixed(2),
    `${monthSales.length} ventas`,
    totalItemsAll.toString(),
  ]);

  // ── Construir CSV string ──
  const csvContent = [headers, ...rows]
    .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','))
    .join('\n');

  // ── Escribir archivo y compartir ──
  const monthName = new Date(year, month - 1).toLocaleString('es-ES', {
    month: 'long',
    year: 'numeric',
  });
  const fileName = `ventas_puesto_luna_${monthName.replace(/ /g, '_')}.csv`;

  const file = new File(Paths.cache, fileName);
  await file.write(csvContent);

  await shareAsync(file.uri, {
    mimeType: 'text/csv',
    dialogTitle: 'Compartir ventas del mes',
    UTI: 'public.comma-separated-values-text',
  });
}
