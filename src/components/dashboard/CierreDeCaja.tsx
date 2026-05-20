import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text, useTheme, Surface, Divider, Button } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { TodaySalesSummary } from '@/src/hooks/useTodaySales';

type CierreDeCajaProps = {
  summary: TodaySalesSummary;
  onDismiss: () => void;
};

/**
 * Modal de "Cierre de Caja" — resumen exclusivo de hoy.
 * Muestra total de ingresos, nº de tickets, y desglose efectivo vs tarjeta.
 */
export function CierreDeCaja({ summary, onDismiss }: CierreDeCajaProps) {
  const theme = useTheme();
  const { totalRevenue, totalOrders, cashRevenue, cardRevenue, freeRevenue, cashOrders, cardOrders, freeOrders } = summary;

  return (
    <Surface
      style={[styles.container, { backgroundColor: theme.colors.surface }]}
      elevation={3}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <MaterialCommunityIcons
            name="cash-check"
            size={28}
            color={theme.colors.primary}
          />
        </View>
        <View style={styles.headerText}>
          <Text
            variant="titleMedium"
            numberOfLines={1}
            style={{ color: theme.colors.onSurface, fontWeight: '800' }}
          >
            Cierre de Caja — Hoy
          </Text>
          <Text
            variant="bodySmall"
            numberOfLines={1}
            style={{ color: theme.colors.onSurfaceVariant }}
          >
            {new Date().toLocaleDateString('es-ES', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </Text>
        </View>
      </View>

      <Divider />

      {/* Total destacado */}
      <View style={[styles.totalBanner, { backgroundColor: theme.colors.primaryContainer }]}>
        <Text
          variant="labelLarge"
          style={{ color: theme.colors.onPrimaryContainer, fontWeight: '600' }}
        >
          TOTAL RECAUDADO
        </Text>
        <Text
          variant="displaySmall"
          style={{ color: theme.colors.primary, fontWeight: '900' }}
        >
          {totalRevenue.toFixed(2)} €
        </Text>
        <Text
          variant="bodyMedium"
          style={{ color: theme.colors.onPrimaryContainer }}
        >
          {totalOrders} {totalOrders === 1 ? 'ticket' : 'tickets'} vendidos
        </Text>
      </View>

      <Divider />

      {/* Desglose por método de pago */}
      <View style={styles.breakdown}>
        <Text
          variant="titleMedium"
          style={{ color: theme.colors.onSurface, fontWeight: '700', marginBottom: 12 }}
        >
          Desglose por método de pago
        </Text>

        {/* Efectivo */}
        <View style={[styles.paymentRow, { backgroundColor: theme.colors.surfaceVariant }]}>
          <View style={styles.paymentInfo}>
            <MaterialCommunityIcons
              name="cash"
              size={24}
              color="#2E7D32"
            />
            <View style={styles.paymentTexts}>
              <Text
                variant="bodyLarge"
                style={{ color: theme.colors.onSurface, fontWeight: '700' }}
              >
                Efectivo
              </Text>
              <Text
                variant="bodySmall"
                style={{ color: theme.colors.onSurfaceVariant }}
              >
                {cashOrders} {cashOrders === 1 ? 'ticket' : 'tickets'}
              </Text>
            </View>
          </View>
          <Text
            variant="titleLarge"
            style={{ color: '#2E7D32', fontWeight: '800' }}
          >
            {cashRevenue.toFixed(2)} €
          </Text>
        </View>

        {/* Tarjeta */}
        <View style={[styles.paymentRow, { backgroundColor: theme.colors.surfaceVariant }]}>
          <View style={styles.paymentInfo}>
            <MaterialCommunityIcons
              name="credit-card"
              size={24}
              color="#1565C0"
            />
            <View style={styles.paymentTexts}>
              <Text
                variant="bodyLarge"
                style={{ color: theme.colors.onSurface, fontWeight: '700' }}
              >
                Tarjeta
              </Text>
              <Text
                variant="bodySmall"
                style={{ color: theme.colors.onSurfaceVariant }}
              >
                {cardOrders} {cardOrders === 1 ? 'ticket' : 'tickets'}
              </Text>
            </View>
          </View>
          <Text
            variant="titleLarge"
            style={{ color: '#1565C0', fontWeight: '800' }}
          >
            {cardRevenue.toFixed(2)} €
          </Text>
        </View>

        {/* Invitación */}
        {freeOrders > 0 && (
          <View style={[styles.paymentRow, { backgroundColor: theme.colors.surfaceVariant }]}>
            <View style={styles.paymentInfo}>
              <MaterialCommunityIcons
                name="gift"
                size={24}
                color="#D32F2F"
              />
              <View style={styles.paymentTexts}>
                <Text
                  variant="bodyLarge"
                  style={{ color: theme.colors.onSurface, fontWeight: '700' }}
                >
                  Invitación
                </Text>
                <Text
                  variant="bodySmall"
                  style={{ color: theme.colors.onSurfaceVariant }}
                >
                  {freeOrders} {freeOrders === 1 ? 'ticket' : 'tickets'}
                </Text>
              </View>
            </View>
            <Text
              variant="titleLarge"
              style={{ color: '#D32F2F', fontWeight: '800' }}
            >
              {freeRevenue.toFixed(2)} €
            </Text>
          </View>
        )}

        {/* Verificación */}
        <View style={styles.verificationRow}>
          <Text
            variant="bodyMedium"
            style={{ color: theme.colors.onSurfaceVariant }}
          >
            Suma del desglose:
          </Text>
          <Text
            variant="bodyLarge"
            style={{
              color:
                Math.abs(cashRevenue + cardRevenue + freeRevenue - totalRevenue) < 0.01
                  ? theme.colors.primary
                  : theme.colors.error,
              fontWeight: '700',
            }}
          >
            {(cashRevenue + cardRevenue + freeRevenue).toFixed(2)} €
            {Math.abs(cashRevenue + cardRevenue + freeRevenue - totalRevenue) < 0.01
              ? ' ✓'
              : ' ✗'}
          </Text>
        </View>
      </View>

      {/* Botón cerrar */}
      <Button
        mode="contained"
        onPress={onDismiss}
        icon="close"
        style={[styles.closeButton, { backgroundColor: theme.colors.primary }]}
        labelStyle={{ fontWeight: '700' }}
        contentStyle={{ height: 48 }}
      >
        Cerrar
      </Button>
    </Surface>
  );
}

const styles = StyleSheet.create({
  container: {
    margin: 16,
    borderRadius: 20,
    overflow: 'hidden',
    padding: 4,
    maxWidth: 500,
    width: '100%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 10,
  },
  headerIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(139, 94, 60, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerText: {
    flex: 1,
  },
  totalBanner: {
    padding: 20,
    alignItems: 'center',
    gap: 4,
  },
  breakdown: {
    padding: 16,
  },
  paymentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  paymentInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  paymentTexts: {
    gap: 2,
  },
  verificationRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
  },
  closeButton: {
    margin: 16,
    marginTop: 8,
    borderRadius: 14,
  },
});
