import React, { useCallback } from 'react';
import { View, StyleSheet, ScrollView, Alert } from 'react-native';
import {
  Text,
  useTheme,
  Surface,
  Divider,
  Button,
  IconButton,
  Chip,
} from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { eq } from 'drizzle-orm';
import { db } from '@/src/db/client';
import { sales, products } from '@/src/db/schema';
import type { Sale, OrderLineItem } from '@/src/db/schema';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { gte } from 'drizzle-orm';
import { getStartOfDay, toSQLiteDate, parseSQLiteDate } from '@/src/utils/dates';

type TodaysTicketsProps = {
  visible: boolean;
  onDismiss: () => void;
};

export function TodaysTickets({ visible, onDismiss }: TodaysTicketsProps) {
  const theme = useTheme();
  const startOfDay = getStartOfDay(new Date());
  const startOfDayStr = toSQLiteDate(startOfDay);

  const { data: todaySales } = useLiveQuery(
    db
      .select()
      .from(sales)
      .where(gte(sales.timestamp, startOfDayStr))
  );

  const handleVoid = useCallback(
    async (sale: Sale) => {
      Alert.alert(
        'Anular Pedido',
        `¿Anular el pedido #${sale.id} por ${sale.totalWithVat.toFixed(2)} €?\nSe restaurará el stock.`,
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Anular',
            style: 'destructive',
            onPress: async () => {
              try {
                const orderLines: OrderLineItem[] = JSON.parse(
                  sale.orderDetailsJson
                ) as OrderLineItem[];

                await db.transaction(async (tx) => {
                  for (const line of orderLines) {
                    const product = await tx
                      .select()
                      .from(products)
                      .where(eq(products.id, line.productId))
                      .get();
                    if (product) {
                      const newStock = product.stock + line.quantity;
                      await tx
                        .update(products)
                        .set({ stock: newStock, updatedAt: new Date().toISOString() })
                        .where(eq(products.id, line.productId));
                    } else {
                      console.warn(
                        `[TodaysTickets] No se pudo restaurar stock de "${line.productName}" (id: ${line.productId}) — producto eliminado`
                      );
                    }
                  }

                  await tx
                    .update(sales)
                    .set({ isVoided: true })
                    .where(eq(sales.id, sale.id));
                });
              } catch (error) {
                console.error('[TodaysTickets] Error al anular:', error);
                Alert.alert('Error', 'No se pudo anular el pedido.');
              }
            },
          },
        ]
      );
    },
    []
  );

  if (!visible) return null;

  const activeSales = (todaySales ?? []).filter((s) => !s.isVoided);
  const voidedSales = (todaySales ?? []).filter((s) => s.isVoided);

  const formatTime = (timestamp: string) => {
    try {
      return parseSQLiteDate(timestamp).toLocaleTimeString('es-ES', {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  return (
    <View style={styles.overlay}>
      <Surface
        style={[styles.container, { backgroundColor: theme.colors.surface }]}
        elevation={3}
      >
        <View style={styles.header}>
          <View style={styles.headerIcon}>
            <MaterialCommunityIcons
              name="receipt-text"
              size={28}
              color={theme.colors.primary}
            />
          </View>
          <View style={styles.headerText}>
            <Text
              variant="titleLarge"
              style={{ color: theme.colors.onSurface, fontWeight: '800' }}
            >
              Tickets de Hoy
            </Text>
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              {activeSales.length} activos · {voidedSales.length} anulados
            </Text>
          </View>
          <IconButton icon="close" onPress={onDismiss} />
        </View>

        <Divider />

        <View style={{ flex: 1 }}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
          {activeSales.length === 0 && voidedSales.length === 0 ? (
            <View style={styles.emptyState}>
              <MaterialCommunityIcons
                name="receipt"
                size={48}
                color={theme.colors.outlineVariant}
              />
              <Text
                variant="bodyMedium"
                style={{ color: theme.colors.onSurfaceVariant, marginTop: 8 }}
              >
                No hay pedidos hoy
              </Text>
            </View>
          ) : (
            <>
              {activeSales.map((sale) => {
                let orderLines: OrderLineItem[] = [];
                try {
                  orderLines = JSON.parse(sale.orderDetailsJson);
                } catch {
                  // Ignorar
                }

                return (
                  <View key={sale.id} style={styles.ticketCard}>
                    <View style={styles.ticketHeader}>
                      <View style={styles.ticketInfo}>
                        <Text
                          variant="titleMedium"
                          style={{ color: theme.colors.onSurface, fontWeight: '700' }}
                        >
                          #{sale.id}
                        </Text>
                        <Text
                          variant="bodySmall"
                          style={{ color: theme.colors.onSurfaceVariant }}
                        >
                          {formatTime(sale.timestamp)}
                        </Text>
                      </View>
                      <View style={styles.ticketRight}>
                        <Chip
                          mode="outlined"
                          compact
                          style={{
                            borderColor:
                              sale.paymentMethod === 'cash'
                                ? '#2E7D32'
                                : sale.paymentMethod === 'card'
                                  ? '#1565C0'
                                  : '#D32F2F',
                          }}
                          textStyle={{
                            color:
                              sale.paymentMethod === 'cash'
                                ? '#2E7D32'
                                : sale.paymentMethod === 'card'
                                  ? '#1565C0'
                                  : '#D32F2F',
                          }}
                        >
                          {sale.paymentMethod === 'cash'
                            ? 'Efectivo'
                            : sale.paymentMethod === 'card'
                              ? 'Tarjeta'
                              : 'Invitación'}
                        </Chip>
                        <Text
                          variant="titleLarge"
                          style={{ color: theme.colors.primary, fontWeight: '800' }}
                        >
                          {sale.totalWithVat.toFixed(2)} €
                        </Text>
                      </View>
                    </View>

                    {sale.customerName && (
                      <Text
                        variant="bodySmall"
                        style={{ color: theme.colors.onSurfaceVariant, marginTop: 4 }}
                      >
                        👤 {sale.customerName}
                      </Text>
                    )}

                    <View style={styles.itemsList}>
                      {orderLines.map((line, idx) => (
                        <View key={idx} style={styles.itemRow}>
                          <Text
                            variant="bodySmall"
                            style={{ color: theme.colors.onSurface, flex: 1 }}
                          >
                            {line.quantity}x {line.productName}
                          </Text>
                          <Text
                            variant="bodySmall"
                            style={{ color: theme.colors.onSurfaceVariant }}
                          >
                            {line.lineTotal.toFixed(2)} €
                          </Text>
                        </View>
                      ))}
                    </View>

                    <Button
                      mode="outlined"
                      icon="close-circle"
                      onPress={() => handleVoid(sale)}
                      textColor={theme.colors.error}
                      style={styles.voidButton}
                      labelStyle={{ fontWeight: '700' }}
                      compact
                    >
                      Anular Pedido
                    </Button>
                  </View>
                );
              })}

              {voidedSales.length > 0 && (
                <>
                  <Text
                    variant="labelLarge"
                    style={{
                      color: theme.colors.onSurfaceVariant,
                      fontWeight: '600',
                      marginTop: 16,
                      marginBottom: 8,
                    }}
                  >
                    Anulados
                  </Text>
                  {voidedSales.map((sale) => {
                    let orderLines: OrderLineItem[] = [];
                    try {
                      orderLines = JSON.parse(sale.orderDetailsJson);
                    } catch {}

                    return (
                      <View
                        key={sale.id}
                        style={[styles.ticketCard, { opacity: 0.5 }]}
                      >
                        <View style={styles.ticketHeader}>
                          <View style={styles.ticketInfo}>
                            <Text
                              variant="titleMedium"
                              style={{
                                color: theme.colors.onSurface,
                                fontWeight: '700',
                                textDecorationLine: 'line-through',
                              }}
                            >
                              #{sale.id}
                            </Text>
                            <Text
                              variant="bodySmall"
                              style={{ color: theme.colors.onSurfaceVariant }}
                            >
                              {formatTime(sale.timestamp)}
                            </Text>
                          </View>
                          <Chip
                            mode="outlined"
                            compact
                            style={{ borderColor: theme.colors.error }}
                            textStyle={{ color: theme.colors.error }}
                          >
                            Anulado
                          </Chip>
                        </View>
                        <View style={styles.itemsList}>
                          {orderLines.map((line, idx) => (
                            <View key={idx} style={styles.itemRow}>
                              <Text
                                variant="bodySmall"
                                style={{
                                  color: theme.colors.onSurfaceVariant,
                                  flex: 1,
                                  textDecorationLine: 'line-through',
                                }}
                              >
                                {line.quantity}x {line.productName}
                              </Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    );
                  })}
                </>
              )}
            </>
          )}
        </ScrollView>
        </View>

        <Divider />

        <Button
          mode="contained"
          onPress={onDismiss}
          style={styles.closeButton}
          labelStyle={{ fontWeight: '700' }}
          contentStyle={{ height: 48 }}
        >
          Cerrar
        </Button>
      </Surface>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
    padding: 16,
  },
  container: {
    borderRadius: 20,
    overflow: 'hidden',
    width: '100%',
    maxWidth: 500,
    maxHeight: '80%',
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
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
  scrollContent: {
    padding: 16,
    gap: 12,
    paddingBottom: 24,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  ticketCard: {
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    gap: 8,
    backgroundColor: '#FAFAFA',
  },
  ticketHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  ticketInfo: {
    gap: 2,
  },
  ticketRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  itemsList: {
    gap: 4,
    paddingLeft: 8,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  voidButton: {
    borderColor: '#D32F2F',
    marginTop: 4,
  },
  closeButton: {
    margin: 16,
    borderRadius: 14,
  },
});
