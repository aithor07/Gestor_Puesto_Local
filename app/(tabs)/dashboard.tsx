import React, { useState, useCallback } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View, Modal, Alert } from 'react-native';
import {
  Appbar,
  SegmentedButtons,
  Text,
  useTheme,
  IconButton,
  Menu,
} from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  CierreDeCaja,
  MetricCard,
  RevenueChart,
  TodaysTickets,
  TopItemsList,
} from '@/src/components/dashboard';
import {
  useDashboardData,
  type TimePeriod,
} from '@/src/hooks/useDashboardData';
import { useTodaySales } from '@/src/hooks/useTodaySales';
import { exportMonthlySalesCSV } from '@/src/utils/exportCSV';

/**
 * Pantalla de Dashboard / Métricas.
 * Muestra resumen de ganancias, métricas clave, gráfica de ingresos,
 * top productos y top extras, filtrable por período (Diario, Semanal, Mensual).
 */
export default function DashboardScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isPhone = width < 600;
  const isTablet = width >= 600;

  const [period, setPeriod] = useState<TimePeriod>('daily');
  const data = useDashboardData(period);
  const todaySummary = useTodaySales();
  const [showCierreDeCaja, setShowCierreDeCaja] = useState(false);
  const [showTodaysTickets, setShowTodaysTickets] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const handleExportCSV = useCallback(
    async (monthOffset: number) => {
      setShowExportMenu(false);
      setIsExporting(true);
      try {
        const now = new Date();
        const targetDate = new Date(now.getFullYear(), now.getMonth() - monthOffset, 1);
        const year = targetDate.getFullYear();
        const month = targetDate.getMonth() + 1;

        await exportMonthlySalesCSV(year, month);
      } catch (error) {
        if (error instanceof Error && error.message === 'cancel') return;
        Alert.alert(
          'Error',
          error instanceof Error ? error.message : 'No se pudo exportar el CSV.'
        );
      } finally {
        setIsExporting(false);
      }
    },
    []
  );

  // Labels para el período
  const periodLabels: Record<TimePeriod, string> = {
    daily: 'Hoy',
    weekly: 'Últimos 7 días',
    monthly: 'Últimos 30 días',
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Header */}
      <Appbar.Header style={{ backgroundColor: theme.colors.surface }} elevated>
        <Appbar.Content title="Dashboard" titleStyle={{ fontWeight: '700' }} />
        <Appbar.Action
          icon="receipt-text"
          onPress={() => setShowTodaysTickets(true)}
        />
        <Appbar.Action
          icon="cash-check"
          onPress={() => setShowCierreDeCaja(true)}
        />
        <Menu
          visible={showExportMenu}
          onDismiss={() => setShowExportMenu(false)}
          anchor={
            <Appbar.Action
              icon="download"
              onPress={() => setShowExportMenu(true)}
            />
          }
        >
          <Menu.Item
            onPress={() => handleExportCSV(0)}
            title="Este mes"
            leadingIcon="calendar-today"
            disabled={isExporting}
          />
          <Menu.Item
            onPress={() => handleExportCSV(1)}
            title="Mes anterior"
            leadingIcon="calendar-month"
            disabled={isExporting}
          />
          <Menu.Item
            onPress={() => handleExportCSV(2)}
            title="Hace 2 meses"
            leadingIcon="calendar-range"
            disabled={isExporting}
          />
        </Menu>
      </Appbar.Header>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: 24 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Selector de período ── */}
        <View style={styles.periodSection}>
          <SegmentedButtons
            value={period}
            onValueChange={(val) => setPeriod(val as TimePeriod)}
            buttons={[
              {
                value: 'daily',
                label: 'Hoy',
                icon: 'calendar-today',
              },
              {
                value: 'weekly',
                label: 'Semanal',
                icon: 'calendar-week',
              },
              {
                value: 'monthly',
                label: 'Mensual',
                icon: 'calendar-month',
              },
            ]}
            style={styles.segmentedButtons}
          />
          <Text
            variant="bodySmall"
            style={{ color: theme.colors.onSurfaceVariant, textAlign: 'center', marginTop: 4 }}
          >
            Mostrando datos de: {periodLabels[period]}
          </Text>
        </View>

        {/* ── Tarjetas de métricas ── */}
        <View style={[styles.metricsGrid, isPhone && styles.metricsGridPhone, isTablet && styles.metricsGridTablet]}>
          <MetricCard
            icon="cash-multiple"
            label="Ingresos totales"
            value={`${data.totalRevenue.toFixed(2)} €`}
            subtitle={`Base sin IVA: ${data.totalRevenueWithoutVat.toFixed(2)} €`}
            iconColor="#2E7D32"
            iconBackgroundColor="#E8F5E9"
          />
          <MetricCard
            icon="receipt"
            label="Pedidos"
            value={data.totalOrders.toString()}
            subtitle={`${data.totalItemsSold} unidades vendidas`}
            iconColor="#1565C0"
            iconBackgroundColor="#E3F2FD"
          />
          <MetricCard
            icon="tag-outline"
            label="Ticket medio"
            value={`${data.averageTicket.toFixed(2)} €`}
            subtitle="Por pedido (con IVA)"
            iconColor="#6A1B9A"
            iconBackgroundColor="#F3E5F5"
          />
          <MetricCard
            icon="percent"
            label="IVA recaudado"
            value={`${data.totalVat.toFixed(2)} €`}
            subtitle="Total período"
            iconColor="#E65100"
            iconBackgroundColor="#FFF3E0"
          />
        </View>

        {/* ── Gráfica de ingresos por día (solo semanal/mensual) ── */}
        {period !== 'daily' && data.revenueByDay.length > 0 && (
          <RevenueChart data={data.revenueByDay} />
        )}

        {/* ── Tops en layout responsive ── */}
        <View style={[styles.topsContainer, isTablet && styles.topsContainerTablet]}>
          {/* Top Productos */}
          <TopItemsList
            title="Productos más vendidos"
            icon="trophy"
            items={data.topProducts.map((p) => ({
              name: p.productName,
              count: p.totalQuantity,
              revenue: p.totalRevenue,
            }))}
            emptyMessage="Aún no hay ventas en este período"
          />

          {/* Top Extras */}
          <TopItemsList
            title="Extras más populares"
            icon="star"
            items={data.topModifiers.map((m) => ({
              name: m.name,
              count: m.totalCount,
              revenue: m.totalRevenue,
            }))}
            emptyMessage="Aún no hay extras vendidos en este período"
          />
        </View>

        {/* ── Estado vacío global ── */}
        {data.totalOrders === 0 && (
          <View style={styles.emptyGlobal}>
            <Text style={{ fontSize: 64 }}>📊</Text>
            <Text
              variant="titleMedium"
              style={{ color: theme.colors.onSurfaceVariant, marginTop: 12 }}
            >
              Sin ventas en este período
            </Text>
            <Text
              variant="bodyMedium"
              style={{
                color: theme.colors.onSurfaceVariant,
                textAlign: 'center',
                marginTop: 4,
              }}
            >
              Haz tu primer pedido en la pestaña TPV{'\n'}y las métricas aparecerán aquí.
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Modal de Cierre de Caja */}
      <Modal
        visible={showCierreDeCaja}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCierreDeCaja(false)}
      >
        <View style={styles.modalOverlay}>
          <CierreDeCaja
            summary={todaySummary}
            onDismiss={() => setShowCierreDeCaja(false)}
          />
        </View>
      </Modal>

      {/* Modal de Tickets de Hoy */}
      <TodaysTickets
        visible={showTodaysTickets}
        onDismiss={() => setShowTodaysTickets(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 16,
    gap: 16,
  },
  // ── Período ──
  periodSection: {
    paddingHorizontal: 4,
  },
  segmentedButtons: {
    // Los SegmentedButtons de Paper ya tienen buen estilo
  },
  // ── Métricas ──
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  metricsGridPhone: {
    gap: 8,
  },
  metricsGridTablet: {
    flexWrap: 'nowrap',
  },
  // ── Tops ──
  topsContainer: {
    gap: 16,
  },
  topsContainerTablet: {
    flexDirection: 'row',
    gap: 16,
  },
  // ── Empty ──
  emptyGlobal: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
