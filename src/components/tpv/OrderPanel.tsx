import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  Pressable,
  Alert,
} from 'react-native';
import {
  Text,
  useTheme,
  Divider,
  Button,
  Surface,
  TextInput,
} from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useCartStore } from '@/src/store/cartStore';
import type { CartItem, DiscountType } from '@/src/store/cartStore';
import type { Product } from '@/src/db/schema';

type OrderPanelProps = {
  onConfirmOrder: () => void;
  isConfirming: boolean;
  total: number;
  allProducts: Product[];
  onShowWarning?: (msg: string) => void;
};

type OrderLineProps = {
  item: CartItem;
  canIncrement: boolean;
  onRemove: (id: string) => void;
  onIncrement: (id: string) => void;
  onDecrement: (id: string) => void;
  onSetNote: (id: string, note: string) => void;
};

function OrderLineItem({ item, canIncrement, onRemove, onIncrement, onDecrement, onSetNote }: OrderLineProps) {
  const theme = useTheme();
  const hasModifiers = item.modifiers.length > 0;
  const [showNote, setShowNote] = useState(!!item.notes);

  return (
    <View style={[styles.lineItem, { borderBottomColor: theme.colors.outlineVariant }]}>
      <View style={styles.lineMain}>
        <View style={styles.lineInfo}>
          <View style={styles.nameRow}>
            <Text
              variant="bodyLarge"
              style={{ color: theme.colors.onSurface, fontWeight: '600', flex: 1 }}
              numberOfLines={1}
            >
              {item.productName}
            </Text>
            <Pressable
              onPress={() => setShowNote((v) => !v)}
              style={[
                styles.noteToggle,
                {
                  backgroundColor: item.notes
                    ? theme.colors.primaryContainer
                    : 'transparent',
                },
              ]}
            >
              <MaterialCommunityIcons
                name="note-edit-outline"
                size={16}
                color={item.notes ? theme.colors.primary : theme.colors.onSurfaceVariant}
              />
            </Pressable>
          </View>
          {hasModifiers && (
            <Text
              variant="bodySmall"
              style={{ color: theme.colors.onSurfaceVariant }}
              numberOfLines={2}
            >
              + {item.modifiers.map((m) => m.name).join(', ')}
            </Text>
          )}
          <Text
            variant="bodySmall"
            style={{ color: theme.colors.onSurfaceVariant }}
          >
            {item.unitPrice.toFixed(2)} € / ud.
          </Text>
        </View>

        <Text
          variant="titleMedium"
          style={{ color: theme.colors.primary, fontWeight: '800' }}
        >
          {item.lineTotal.toFixed(2)} €
        </Text>
      </View>

      {showNote && (
        <TextInput
          value={item.notes}
          onChangeText={(text) => onSetNote(item.cartItemId, text)}
          placeholder="Nota (ej: SIN CACAHUETES, Bien hecho...)"
          mode="outlined"
          dense
          multiline
          maxLength={100}
          style={styles.noteInput}
          outlineColor={theme.colors.outline}
          activeOutlineColor={theme.colors.primary}
          right={
            item.notes ? (
              <TextInput.Icon
                icon="close-circle"
                onPress={() => onSetNote(item.cartItemId, '')}
              />
            ) : undefined
          }
        />
      )}

      <View style={styles.quantityRow}>
        <Pressable
          onPress={() => onRemove(item.cartItemId)}
          style={({ pressed }) => [
            styles.deleteButton,
            {
              backgroundColor: pressed
                ? theme.colors.errorContainer
                : 'transparent',
            },
          ]}
        >
          <MaterialCommunityIcons
            name="delete-outline"
            size={22}
            color={theme.colors.error}
          />
        </Pressable>
        <View style={styles.quantityControls}>
          <Pressable
            onPress={() => onDecrement(item.cartItemId)}
            style={({ pressed }) => [
              styles.qtyButton,
              {
                backgroundColor: pressed
                  ? theme.colors.surfaceVariant
                  : theme.colors.surfaceVariant,
                transform: [{ scale: pressed ? 0.9 : 1 }],
              },
            ]}
          >
            <MaterialCommunityIcons
              name="minus"
              size={20}
              color={theme.colors.onSurfaceVariant}
            />
          </Pressable>
          <Text
            variant="titleMedium"
            style={{
              color: theme.colors.onSurface,
              fontWeight: '700',
              minWidth: 32,
              textAlign: 'center',
            }}
          >
            {item.quantity}
          </Text>
          <Pressable
            onPress={() => canIncrement && onIncrement(item.cartItemId)}
            disabled={!canIncrement}
            style={({ pressed }) => [
              styles.qtyButton,
              {
                backgroundColor: !canIncrement
                  ? theme.colors.surfaceVariant
                  : pressed
                  ? theme.colors.primary
                  : theme.colors.primaryContainer,
                transform: [{ scale: pressed && canIncrement ? 0.9 : 1 }],
                opacity: !canIncrement ? 0.5 : 1,
              },
            ]}
          >
            <MaterialCommunityIcons
              name="plus"
              size={20}
              color={!canIncrement ? theme.colors.onSurfaceVariant : theme.colors.onPrimaryContainer}
            />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

/**
 * Panel lateral derecho del TPV que muestra el pedido actual.
 * Incluye lista de items, controles de cantidad, resumen de precios
 * y botón de confirmar pedido.
 */
export function OrderPanel({ onConfirmOrder, isConfirming, total, allProducts, onShowWarning }: OrderPanelProps) {
  const theme = useTheme();
  const items = useCartStore((s) => s.items);
  const vatRate = useCartStore((s) => s.vatRate);
  const incrementItem = useCartStore((s) => s.incrementItem);
  const decrementItem = useCartStore((s) => s.decrementItem);
  const removeItem = useCartStore((s) => s.removeItem);
  const clearCart = useCartStore((s) => s.clearCart);
  const getSubtotal = useCartStore((s) => s.getSubtotal);
  const getVatAmount = useCartStore((s) => s.getVatAmount);
  const getTotal = useCartStore((s) => s.getTotal);
  const getTotalItems = useCartStore((s) => s.getTotalItems);
  const setNote = useCartStore((s) => s.setNote);
  const discountType = useCartStore((s) => s.discountType);
  const discountValue = useCartStore((s) => s.discountValue);
  const getDiscountAmount = useCartStore((s) => s.getDiscountAmount);
  const setDiscount = useCartStore((s) => s.setDiscount);
  const clearDiscount = useCartStore((s) => s.clearDiscount);
  const getDiscountedSubtotal = useCartStore((s) => s.getDiscountedSubtotal);

  const subtotal = getSubtotal();
  const discountAmount = getDiscountAmount();
  const discountedSubtotal = getDiscountedSubtotal();
  const vatAmount = getVatAmount();
  const calculatedTotal = getTotal();
  const totalItems = getTotalItems();
  const isEmpty = items.length === 0;
  const [customDiscountText, setCustomDiscountText] = useState('');

  function handleIncrement(cartItemId: string) {
    const currentItems = useCartStore.getState().items;
    const item = currentItems.find((i) => i.cartItemId === cartItemId);
    if (!item) return;

    const product = allProducts.find((p) => p.id === item.productId);
    if (!product) return;

    const qtyInCart = currentItems
      .filter((i) => i.productId === item.productId)
      .reduce((sum, i) => sum + i.quantity, 0);

    if (qtyInCart >= product.stock) {
      if (onShowWarning) {
        onShowWarning(`⚠️ Sin stock suficiente de ${product.name}`);
      }
      return;
    }

    incrementItem(cartItemId);
  }

  function renderOrderLine({ item }: { item: CartItem }) {
    const product = allProducts.find((p) => p.id === item.productId);
    const qtyInCart = items
      .filter((i) => i.productId === item.productId)
      .reduce((sum, i) => sum + i.quantity, 0);
    const canIncrement = product ? qtyInCart < product.stock : false;

    return (
      <OrderLineItem
        item={item}
        canIncrement={canIncrement}
        onRemove={removeItem}
        onIncrement={handleIncrement}
        onDecrement={decrementItem}
        onSetNote={setNote}
      />
    );
  }

  return (
    <Surface
      style={[styles.container, { backgroundColor: theme.colors.surface }]}
      elevation={2}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTitle}>
          <MaterialCommunityIcons
            name="receipt"
            size={22}
            color={theme.colors.primary}
          />
          <Text
            variant="titleMedium"
            style={{ color: theme.colors.onSurface, fontWeight: '700' }}
          >
            Pedido actual
          </Text>
          {totalItems > 0 && (
            <View
              style={[
                styles.itemCount,
                { backgroundColor: theme.colors.primaryContainer },
              ]}
            >
              <Text
                variant="labelSmall"
                style={{ color: theme.colors.onPrimaryContainer, fontWeight: '700' }}
              >
                {totalItems}
              </Text>
            </View>
          )}
        </View>
        {!isEmpty && (
          <Pressable
            onPress={() => {
              Alert.alert(
                'Vaciar pedido',
                '¿Eliminar todos los productos del pedido?',
                [
                  { text: 'Cancelar', style: 'cancel' },
                  { text: 'Vaciar', style: 'destructive', onPress: clearCart },
                ]
              );
            }}
            style={({ pressed }) => [
              styles.clearButton,
              {
                backgroundColor: pressed
                  ? theme.colors.errorContainer
                  : 'transparent',
              },
            ]}
          >
            <MaterialCommunityIcons
              name="delete-sweep"
              size={22}
              color={theme.colors.error}
            />
            <Text
              variant="labelLarge"
              style={{ color: theme.colors.error, fontWeight: '700' }}
            >
              Vaciar
            </Text>
          </Pressable>
        )}
      </View>

      <Divider />

      {/* Lista de items o empty state */}
      {isEmpty ? (
        <View style={styles.emptyState}>
          <MaterialCommunityIcons
            name="cart-outline"
            size={48}
            color={theme.colors.outlineVariant}
          />
          <Text
            variant="bodyMedium"
            style={{ color: theme.colors.onSurfaceVariant, textAlign: 'center', marginTop: 8 }}
          >
            Toca un producto{'\n'}para añadirlo al pedido
          </Text>
        </View>
      ) : (
        <>
          <FlatList
            data={items}
            keyExtractor={(item) => item.cartItemId}
            renderItem={renderOrderLine}
            style={styles.list}
            showsVerticalScrollIndicator={false}
          />

          {/* Footer fijo: descuentos, resumen y botón cobrar */}
          <View style={styles.footer}>
            <Divider />

            {/* Descuentos */}
            <View style={styles.discountSection}>
              <Text
                variant="labelLarge"
                style={{ color: theme.colors.onSurfaceVariant, fontWeight: '600' }}
              >
                Descuento
              </Text>
              <View style={styles.discountButtons}>
                <Pressable
                  onPress={() => setDiscount('percentage', 10)}
                  style={[
                    styles.discountChip,
                    {
                      backgroundColor: discountType === 'percentage' && discountValue === 10
                        ? theme.colors.primary
                        : theme.colors.surfaceVariant,
                    },
                  ]}
                >
                  <Text
                    variant="labelMedium"
                    style={{
                      color: discountType === 'percentage' && discountValue === 10
                        ? theme.colors.onPrimary
                        : theme.colors.onSurfaceVariant,
                      fontWeight: '700',
                    }}
                  >
                    -10%
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setDiscount('percentage', 20)}
                  style={[
                    styles.discountChip,
                    {
                      backgroundColor: discountType === 'percentage' && discountValue === 20
                        ? theme.colors.primary
                        : theme.colors.surfaceVariant,
                    },
                  ]}
                >
                  <Text
                    variant="labelMedium"
                    style={{
                      color: discountType === 'percentage' && discountValue === 20
                        ? theme.colors.onPrimary
                        : theme.colors.onSurfaceVariant,
                      fontWeight: '700',
                    }}
                  >
                    -20%
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setDiscount('percentage', 50)}
                  style={[
                    styles.discountChip,
                    {
                      backgroundColor: discountType === 'percentage' && discountValue === 50
                        ? theme.colors.primary
                        : theme.colors.surfaceVariant,
                    },
                  ]}
                >
                  <Text
                    variant="labelMedium"
                    style={{
                      color: discountType === 'percentage' && discountValue === 50
                        ? theme.colors.onPrimary
                        : theme.colors.onSurfaceVariant,
                      fontWeight: '700',
                    }}
                  >
                    -50%
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setDiscount('free', 0)}
                  style={[
                    styles.discountChip,
                    {
                      backgroundColor: discountType === 'free'
                        ? '#D32F2F'
                        : theme.colors.surfaceVariant,
                    },
                  ]}
                >
                  <Text
                    variant="labelMedium"
                    style={{
                      color: discountType === 'free'
                        ? '#FFF'
                        : theme.colors.onSurfaceVariant,
                      fontWeight: '700',
                    }}
                  >
                    Invitación
                  </Text>
                </Pressable>
              </View>

              {/* Descuento personalizado en € */}
              <View style={styles.customDiscountRow}>
                <TextInput
                  value={customDiscountText}
                  onChangeText={(text) => {
                    setCustomDiscountText(text);
                    const val = parseFloat(text.replace(',', '.'));
                    if (!isNaN(val) && val > 0) {
                      setDiscount('fixed', val);
                    }
                  }}
                  placeholder="-€2.00"
                  mode="outlined"
                  dense
                  keyboardType="decimal-pad"
                  style={styles.customDiscountInput}
                  outlineColor={theme.colors.outline}
                  activeOutlineColor={discountType === 'fixed' ? theme.colors.primary : theme.colors.outline}
                  left={<TextInput.Icon icon="minus-circle" />}
                  right={
                    discountType === 'fixed' ? (
                      <TextInput.Icon
                        icon="close-circle"
                        onPress={() => {
                          clearDiscount();
                          setCustomDiscountText('');
                        }}
                      />
                    ) : undefined
                  }
                />
                {discountType !== 'none' && discountType !== 'fixed' && (
                  <Pressable
                    onPress={() => {
                      clearDiscount();
                      setCustomDiscountText('');
                    }}
                    style={styles.clearDiscountBtn}
                  >
                    <MaterialCommunityIcons
                      name="close-circle"
                      size={20}
                      color={theme.colors.onSurfaceVariant}
                    />
                  </Pressable>
                )}
              </View>

              {discountType !== 'none' && (
                <Text
                  variant="labelSmall"
                  style={{ color: theme.colors.primary, fontWeight: '600' }}
                >
                  Descuento aplicado: -{discountAmount.toFixed(2)} €
                  {discountType === 'percentage' && ` (${discountValue}%)`}
                  {discountType === 'free' && ' (100%)'}
                </Text>
              )}
            </View>

            <Divider />
            <View style={styles.summary}>
              <View style={styles.summaryRow}>
                <Text
                  variant="bodyMedium"
                  style={{ color: theme.colors.onSurfaceVariant }}
                >
                  Subtotal (IVA incl.)
                </Text>
                <Text
                  variant="bodyMedium"
                  style={{ color: theme.colors.onSurface }}
                >
                  {subtotal.toFixed(2)} €
                </Text>
              </View>
              {discountType !== 'none' && (
                <View style={styles.summaryRow}>
                  <Text
                    variant="bodyMedium"
                    style={{ color: '#D32F2F', fontWeight: '600' }}
                  >
                    Descuento
                  </Text>
                  <Text
                    variant="bodyMedium"
                    style={{ color: '#D32F2F', fontWeight: '700' }}
                  >
                    -{discountAmount.toFixed(2)} €
                  </Text>
                </View>
              )}
              <View style={styles.summaryRow}>
                <Text
                  variant="bodyMedium"
                  style={{ color: theme.colors.onSurfaceVariant }}
                >
                  IVA incluido ({vatRate}%)
                </Text>
                <Text
                  variant="bodyMedium"
                  style={{ color: theme.colors.onSurface }}
                >
                  {vatAmount.toFixed(2)} €
                </Text>
              </View>
              <Divider style={{ marginVertical: 6 }} />
              <View style={styles.summaryRow}>
                <Text
                  variant="titleLarge"
                  style={{ color: theme.colors.onSurface, fontWeight: '800' }}
                >
                  TOTAL
                </Text>
                <Text
                  variant="titleLarge"
                  style={{ color: theme.colors.primary, fontWeight: '800' }}
                >
                  {calculatedTotal.toFixed(2)} €
                </Text>
              </View>
            </View>

            {/* Botón confirmar */}
            <View style={styles.confirmContainer}>
              <Button
                mode="contained"
                icon="cash-fast"
                onPress={onConfirmOrder}
                loading={isConfirming}
                disabled={isConfirming}
                style={[
                  styles.confirmButton,
                  { backgroundColor: theme.colors.primary },
                ]}
                labelStyle={styles.confirmLabel}
                contentStyle={styles.confirmContent}
              >
                Cobrar {total.toFixed(2)} €
              </Button>
            </View>
          </View>
        </>
      )}
    </Surface>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexShrink: 1,
    flexDirection: 'column',
    borderRadius: 16,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingLeft: 16,
    paddingRight: 4,
    paddingVertical: 10,
  },
  headerTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  itemCount: {
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  clearButton: {
    margin: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    minHeight: 44,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  list: {
    flex: 1,
    flexShrink: 1,
  },
  footer: {
    flexShrink: 0,
  },
  lineItem: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 0.5,
    gap: 6,
  },
  lineMain: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  lineInfo: {
    flex: 1,
    gap: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  noteToggle: {
    width: 32,
    height: 32,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  noteInput: {
    marginTop: 6,
    marginBottom: 4,
  },
  quantityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 6,
  },
  deleteButton: {
    width: 44,
    height: 44,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quantityControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  qtyButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  discountSection: {
    padding: 12,
    gap: 8,
  },
  discountButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  discountChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    minHeight: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  customDiscountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  customDiscountInput: {
    flex: 1,
  },
  clearDiscountBtn: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  summary: {
    padding: 14,
    gap: 4,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  confirmContainer: {
    padding: 12,
    paddingTop: 0,
  },
  confirmButton: {
    borderRadius: 14,
  },
  confirmContent: {
    height: 50,
  },
  confirmLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
});
