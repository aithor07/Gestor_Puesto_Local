import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
  useWindowDimensions,
} from 'react-native';
import {
  Modal,
  Portal,
  Text,
  useTheme,
  Button,
  TextInput,
  Divider,
  SegmentedButtons,
} from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { Product, Modifier } from '@/src/db/schema';
import type { CartItem } from '@/src/store/cartStore';

type PaymentMethod = 'cash' | 'card' | 'free';

type CheckoutModalProps = {
  visible: boolean;
  total: number;
  customerName: string;
  paymentMethod: PaymentMethod;
  cartItems: CartItem[];
  allProducts: Product[];
  allModifiers: Modifier[];
  onCustomerNameChange: (name: string) => void;
  onPaymentMethodChange: (method: PaymentMethod) => void;
  onConfirm: () => void;
  onDismiss: () => void;
  isConfirming: boolean;
};

type AllergyMatch = {
  itemName: string;
  matchedAllergens: string[];
};

function normalizeAllergen(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function allergensMatch(a: string, b: string): boolean {
  const na = normalizeAllergen(a);
  const nb = normalizeAllergen(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.includes(nb) || nb.includes(na)) return true;
  const wordsA = na.split(/\s+/);
  const wordsB = nb.split(/\s+/);
  for (const wa of wordsA) {
    if (wa.length < 3) continue;
    for (const wb of wordsB) {
      if (wb.length < 3) continue;
      if (wa.includes(wb) || wb.includes(wa)) return true;
    }
  }
  return false;
}

function findAllergyMatches(
  customerAllergies: string,
  cartItems: CartItem[],
  allProducts: Product[],
  allModifiers: Modifier[]
): AllergyMatch[] {
  if (!customerAllergies.trim()) return [];

  const customerAllergenList = customerAllergies
    .split(',')
    .map((a) => a.trim())
    .filter(Boolean);

  if (customerAllergenList.length === 0) return [];

  const productMap = new Map<number, Product>();
  for (const p of allProducts) productMap.set(p.id, p);

  const modifierMap = new Map<number, Modifier>();
  for (const m of allModifiers) modifierMap.set(m.id, m);

  const matches: AllergyMatch[] = [];

  for (const item of cartItems) {
    const product = productMap.get(item.productId);
    const matchedAllergens: string[] = [];

    if (product?.allergens) {
      const productAllergenList = product.allergens
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean);
      for (const pa of productAllergenList) {
        if (customerAllergenList.some((ca) => allergensMatch(ca, pa))) {
          if (!matchedAllergens.includes(pa)) {
            matchedAllergens.push(pa);
          }
        }
      }
    }

    for (const mod of item.modifiers) {
      const modifier = modifierMap.get(mod.modifierId);
      if (modifier?.allergens) {
        const modAllergenList = modifier.allergens
          .split(',')
          .map((a) => a.trim())
          .filter(Boolean);
        for (const ma of modAllergenList) {
          if (customerAllergenList.some((ca) => allergensMatch(ca, ma))) {
            if (!matchedAllergens.includes(ma)) {
              matchedAllergens.push(ma);
            }
          }
        }
      }
    }

    if (matchedAllergens.length > 0) {
      const modsText =
        item.modifiers.length > 0
          ? ` (+${item.modifiers.map((m) => m.name).join(', ')})`
          : '';
      matches.push({
        itemName: `${item.productName}${modsText}`,
        matchedAllergens,
      });
    }
  }

  return matches;
}

const QUICK_CASH_AMOUNTS = [5, 10, 20, 50, 100];

/**
 * Modal de checkout con:
 * - Selector de método de pago (Efectivo / Tarjeta)
 * - Campo opcional de nombre del cliente
 * - Calculadora de cambio para pagos en efectivo con botones rápidos
 */
export function CheckoutModal({
  visible,
  total,
  customerName,
  paymentMethod,
  cartItems,
  allProducts,
  allModifiers,
  onCustomerNameChange,
  onPaymentMethodChange,
  onConfirm,
  onDismiss,
  isConfirming,
}: CheckoutModalProps) {
  const theme = useTheme();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const isPhone = screenWidth < 600;
  const [amountGiven, setAmountGiven] = useState<string>('');
  const [customerAllergies, setCustomerAllergies] = useState('');

  const modalHeight = screenHeight * (isPhone ? 0.85 : 0.8);

  const allergyMatches = useMemo(
    () => findAllergyMatches(customerAllergies, cartItems, allProducts, allModifiers),
    [customerAllergies, cartItems, allProducts, allModifiers]
  );

  const amountGivenNum = parseFloat(amountGiven) || 0;
  const change = paymentMethod === 'cash' && amountGivenNum >= total
    ? amountGivenNum - total
    : 0;

  const [pressedQuickAmount, setPressedQuickAmount] = useState<number | null>(null);

  const handleQuickAmount = useCallback((amount: number) => {
    setAmountGiven(amount.toString());
    setPressedQuickAmount(amount);
  }, []);

  const handleExactAmount = useCallback(() => {
    setAmountGiven(total.toFixed(2));
    setPressedQuickAmount(-1);
  }, [total]);

  const handleConfirm = useCallback(() => {
    onConfirm();
    setAmountGiven('');
    setPressedQuickAmount(null);
    setCustomerAllergies('');
  }, [onConfirm]);

  const handleDismiss = useCallback(() => {
    setAmountGiven('');
    setPressedQuickAmount(null);
    setCustomerAllergies('');
    onDismiss();
  }, [onDismiss]);

  const canConfirm = paymentMethod === 'card' || paymentMethod === 'free' || amountGivenNum >= total;

  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={handleDismiss}
        contentContainerStyle={[
          styles.modalContainer,
          { 
            backgroundColor: theme.colors.surface,
            height: modalHeight,
          },
        ]}
      >
        <View style={styles.header}>
          <MaterialCommunityIcons
            name="cash-register"
            size={28}
            color={theme.colors.primary}
          />
          <Text
            variant="headlineSmall"
            style={{ color: theme.colors.onSurface, fontWeight: '800' }}
          >
            Cobrar Pedido
          </Text>
        </View>

        <View style={[styles.totalBanner, { backgroundColor: paymentMethod === 'free' ? '#FFCDD2' : theme.colors.primaryContainer }]}>
          <Text
            variant="labelLarge"
            style={{ color: paymentMethod === 'free' ? '#D32F2F' : theme.colors.onPrimaryContainer, fontWeight: '600' }}
          >
            {paymentMethod === 'free' ? 'INVITACIÓN' : 'TOTAL A COBRAR'}
          </Text>
          <Text
            variant="displaySmall"
            style={{ color: paymentMethod === 'free' ? '#D32F2F' : theme.colors.primary, fontWeight: '900' }}
          >
            {paymentMethod === 'free' ? 'GRATIS' : `${total.toFixed(2)} €`}
          </Text>
        </View>

        <ScrollView
          style={styles.scrollView}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
            {/* Método de pago */}
            <Text
              variant="titleMedium"
              style={{ color: theme.colors.onSurface, fontWeight: '700', marginBottom: 8 }}
            >
              Método de pago
            </Text>
            <SegmentedButtons
              value={paymentMethod}
              onValueChange={(v) => onPaymentMethodChange(v as PaymentMethod)}
              density="high"
              buttons={[
                {
                  value: 'cash',
                  label: 'Efectivo',
                  icon: 'cash',
                },
                {
                  value: 'card',
                  label: 'Tarjeta',
                  icon: 'credit-card',
                },
                {
                  value: 'free',
                  label: 'Invitación',
                  icon: 'gift',
                },
              ]}
              style={styles.segmentedButton}
            />

            {/* Nombre del cliente (opcional) */}
            <Text
              variant="titleMedium"
              style={{ color: theme.colors.onSurface, fontWeight: '700', marginBottom: 8, marginTop: 16 }}
            >
              Cliente (opcional)
            </Text>
            <TextInput
              value={customerName}
              onChangeText={onCustomerNameChange}
              placeholder="Nombre o nº ticket..."
              mode="outlined"
              left={<TextInput.Icon icon="account" />}
              style={styles.input}
              outlineColor={theme.colors.outline}
              activeOutlineColor={theme.colors.primary}
            />

            {/* Alergias del cliente */}
            <Text
              variant="titleMedium"
              style={{ color: theme.colors.onSurface, fontWeight: '700', marginBottom: 8, marginTop: 16 }}
            >
              Alergias del cliente
            </Text>
            <TextInput
              value={customerAllergies}
              onChangeText={setCustomerAllergies}
              placeholder="Ej: Gluten, Leche, Cacahuetes..."
              mode="outlined"
              left={<TextInput.Icon icon="allergy" />}
              style={styles.input}
              outlineColor={theme.colors.outline}
              activeOutlineColor={allergyMatches.length > 0 ? '#D32F2F' : theme.colors.primary}
              right={
                customerAllergies ? (
                  <TextInput.Icon
                    icon="close-circle"
                    onPress={() => setCustomerAllergies('')}
                  />
                ) : undefined
              }
            />

            {/* Alerta de alérgenos */}
            {allergyMatches.length > 0 && (
              <View style={[styles.allergyWarning, { backgroundColor: theme.colors.errorContainer }]}>
                <MaterialCommunityIcons
                  name="alert-circle"
                  size={24}
                  color={theme.colors.onErrorContainer}
                />
                <View style={styles.allergyWarningContent}>
                  <Text
                    variant="labelLarge"
                    style={{ color: theme.colors.onErrorContainer, fontWeight: '800' }}
                  >
                    ⚠️ ALERTA DE ALÉRGENOS
                  </Text>
                  {allergyMatches.map((match, idx) => (
                    <View key={idx} style={styles.allergyItem}>
                      <Text
                        variant="bodyMedium"
                        style={{ color: theme.colors.onErrorContainer, fontWeight: '700' }}
                      >
                        {match.itemName}
                      </Text>
                      <Text
                        variant="bodySmall"
                        style={{ color: theme.colors.onErrorContainer }}
                      >
                        Contiene: {match.matchedAllergens.join(', ')}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* Calculadora de cambio (solo efectivo) */}
            {paymentMethod === 'cash' && (
              <>
                <Text
                  variant="titleMedium"
                  style={{ color: theme.colors.onSurface, fontWeight: '700', marginBottom: 8, marginTop: 16 }}
                >
                  ¿Cuánto te entrega el cliente?
                </Text>

                {/* Botones rápidos de billetes */}
                <View style={styles.quickAmountsRow}>
                <Pressable
                  onPress={handleExactAmount}
                  style={[
                    styles.quickAmountButton,
                    {
                      backgroundColor: pressedQuickAmount === -1
                        ? theme.colors.primary
                        : theme.colors.surfaceVariant,
                      borderColor: theme.colors.outline,
                    },
                  ]}
                >
                  <Text
                    variant="labelMedium"
                    style={{
                      color: pressedQuickAmount === -1 ? theme.colors.onPrimary : theme.colors.onSurfaceVariant,
                      fontWeight: '700',
                    }}
                  >
                    Exacto
                  </Text>
                </Pressable>
                {QUICK_CASH_AMOUNTS.map((amount) => (
                  <Pressable
                    key={amount}
                    onPress={() => handleQuickAmount(amount)}
                    style={[
                      styles.quickAmountButton,
                      {
                        backgroundColor: pressedQuickAmount === amount
                          ? theme.colors.primary
                          : theme.colors.surfaceVariant,
                        borderColor: theme.colors.outline,
                      },
                    ]}
                  >
                    <Text
                      variant="labelLarge"
                      style={{
                        color: pressedQuickAmount === amount ? theme.colors.onPrimary : theme.colors.onSurfaceVariant,
                        fontWeight: '700',
                      }}
                    >
                      {amount}€
                    </Text>
                  </Pressable>
                ))}
                </View>

                {/* Input manual */}
                <TextInput
                  value={amountGiven}
                  onChangeText={setAmountGiven}
                  placeholder="0.00"
                  mode="outlined"
                  keyboardType="decimal-pad"
                  left={<TextInput.Icon icon="cash" />}
                  right={<TextInput.Affix text="€" />}
                  style={[styles.input, styles.amountInput]}
                  outlineColor={theme.colors.outline}
                  activeOutlineColor={theme.colors.primary}
                />

                {/* Resultado del cambio */}
                {amountGivenNum > 0 && (
                  <View
                    style={[
                      styles.changeBanner,
                      {
                        backgroundColor: amountGivenNum >= total
                          ? theme.colors.tertiaryContainer
                          : theme.colors.errorContainer,
                      },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={amountGivenNum >= total ? 'check-circle' : 'alert-circle'}
                      size={24}
                      color={amountGivenNum >= total
                        ? theme.colors.onTertiaryContainer
                        : theme.colors.onErrorContainer}
                    />
                    <View style={styles.changeTexts}>
                      <Text
                        variant="bodyMedium"
                        style={{
                          color: amountGivenNum >= total
                            ? theme.colors.onTertiaryContainer
                            : theme.colors.onErrorContainer,
                        }}
                      >
                        {amountGivenNum >= total ? 'Cambio a devolver' : 'Falta por pagar'}
                      </Text>
                      <Text
                        variant="headlineSmall"
                        style={{
                          color: amountGivenNum >= total
                            ? theme.colors.onTertiaryContainer
                            : theme.colors.onErrorContainer,
                          fontWeight: '800',
                        }}
                      >
                        {amountGivenNum >= total
                          ? `${change.toFixed(2)} €`
                          : `${(total - amountGivenNum).toFixed(2)} €`}
                      </Text>
                    </View>
                  </View>
                )}
              </>
            )}

          {/* Botones de confirmación */}
          <Divider style={{ marginVertical: 16 }} />
          <View style={[styles.footer, isPhone && styles.footerPhone]}>
            <Button
              mode="outlined"
              onPress={handleDismiss}
              style={[styles.footerButton, { borderColor: theme.colors.outline }]}
              labelStyle={{ fontWeight: '700' }}
              contentStyle={{ height: 48 }}
            >
              Cancelar
            </Button>
            <Button
              mode="contained"
              onPress={handleConfirm}
              disabled={!canConfirm || isConfirming}
              loading={isConfirming}
              icon="check-circle"
              style={[
                styles.footerButton,
                {
                  backgroundColor: canConfirm ? theme.colors.primary : theme.colors.surfaceVariant,
                },
              ]}
              labelStyle={{ fontWeight: '700', fontSize: isPhone ? 13 : 16 }}
              contentStyle={{ height: 48 }}
            >
              {paymentMethod === 'free'
                ? 'Confirmar Invitación'
                : paymentMethod === 'cash' && amountGivenNum >= total
                  ? `Confirmar (${change.toFixed(2)} €)`
                  : paymentMethod === 'card'
                    ? 'Confirmar Tarjeta'
                    : `Confirmar ${total.toFixed(2)} €`}
            </Button>
          </View>
        </ScrollView>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modalContainer: {
    margin: 20,
    borderRadius: 20,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 20,
    paddingBottom: 12,
  },
  totalBanner: {
    marginHorizontal: 20,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    gap: 4,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingTop: 16,
  },
  segmentedButton: {
    marginBottom: 4,
  },
  input: {
    marginBottom: 4,
  },
  amountInput: {
    marginTop: 12,
  },
  quickAmountsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  quickAmountButton: {
    minWidth: 48,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  changeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 14,
    padding: 16,
    marginTop: 12,
  },
  changeTexts: {
    flex: 1,
  },
  allergyWarning: {
    flexDirection: 'row',
    gap: 12,
    borderRadius: 14,
    padding: 14,
    marginTop: 12,
  },
  allergyWarningContent: {
    flex: 1,
    gap: 4,
  },
  allergyItem: {
    marginTop: 6,
    gap: 2,
  },
  footer: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
  },
  footerPhone: {
    flexDirection: 'column',
    gap: 8,
    padding: 12,
  },
  footerButton: {
    flex: 1,
    borderRadius: 14,
  },
});
