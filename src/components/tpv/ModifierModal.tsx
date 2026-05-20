import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  useWindowDimensions,
} from 'react-native';
import {
  Modal,
  Portal,
  Text,
  Button,
  useTheme,
  Divider,
  IconButton,
} from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { db } from '@/src/db/client';
import {
  modifiers as modifiersTable,
  productModifiers,
} from '@/src/db/schema';
import type { Product, Modifier, OrderModifier } from '@/src/db/schema';
import { eq, inArray, and } from 'drizzle-orm';

type ModifierModalProps = {
  visible: boolean;
  onDismiss: () => void;
  product: Product | null;
  onConfirm: (product: Product, selectedModifiers: OrderModifier[]) => void;
};

/**
 * Modal de personalización de producto.
 * Muestra los modificadores disponibles agrupados por grupo (Salsa, Topping, Extra).
 * El usuario selecciona los que quiera y confirma.
 */
export function ModifierModal({
  visible,
  onDismiss,
  product,
  onConfirm,
}: ModifierModalProps) {
  const theme = useTheme();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const isPhone = screenWidth < 600;
  const [availableModifiers, setAvailableModifiers] = useState<Modifier[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(false);

  // ── Cargar modificadores disponibles para este producto ──
  useEffect(() => {
    if (!visible || !product) return;

    const currentProduct = product;

    async function loadModifiers() {
      setLoading(true);
      try {
        // Obtener los modifierIds vinculados a este producto
        const linked = await db
          .select()
          .from(productModifiers)
          .where(eq(productModifiers.productId, currentProduct.id));

        if (linked.length === 0) {
          setAvailableModifiers([]);
          setLoading(false);
          return;
        }

        const modIds = linked.map((pm) => pm.modifierId);
        const mods = await db
          .select()
          .from(modifiersTable)
          .where(and(eq(modifiersTable.isActive, true), inArray(modifiersTable.id, modIds)))
          .orderBy(modifiersTable.name);

        setAvailableModifiers(mods);
      } catch (error) {
        console.error('[ModifierModal] Error al cargar modificadores:', error);
        setAvailableModifiers([]);
      }
      setLoading(false);
    }

    setSelectedIds(new Set());
    loadModifiers();
  }, [visible, product]);

  // ── Toggle selección ──
  function toggleModifier(modId: number) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(modId)) {
        next.delete(modId);
      } else {
        next.add(modId);
      }
      return next;
    });
  }

  // ── Calcular precio extra total ──
  const extraPrice = availableModifiers
    .filter((m) => selectedIds.has(m.id))
    .reduce((sum, m) => sum + m.price, 0);

  // ── Confirmar ──
  function handleConfirm() {
    if (!product) return;

    const selected: OrderModifier[] = availableModifiers
      .filter((m) => selectedIds.has(m.id))
      .map((m) => ({
        modifierId: m.id,
        name: m.name,
        price: m.price,
      }));

    onConfirm(product, selected);
    onDismiss();
  }

  // ── Icono del grupo ──
  function getGroupIcon(group: string): string {
    switch (group.toLowerCase()) {
      case 'salsa':
        return 'bottle-soda-classic';
      case 'topping':
        return 'food-apple';
      case 'extra':
        return 'plus-circle';
      default:
        return 'tag';
    }
  }

  if (!product) return null;

  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={onDismiss}
        contentContainerStyle={[
          styles.modal,
          { backgroundColor: theme.colors.surface },
          isPhone && { margin: 10, maxHeight: '90%' },
        ]}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <MaterialCommunityIcons
              name="tune-variant"
              size={24}
              color={theme.colors.primary}
            />
            <View>
              <Text
                variant="titleLarge"
                style={{ color: theme.colors.onSurface, fontWeight: '700' }}
              >
                Personalizar
              </Text>
              <Text
                variant="bodyMedium"
                style={{ color: theme.colors.onSurfaceVariant }}
              >
                {product.name} — {product.basePrice.toFixed(2)} €
              </Text>
            </View>
          </View>
          <IconButton icon="close" onPress={onDismiss} />
        </View>

        <Divider />

        {/* Lista de modificadores agrupados */}
        <ScrollView style={{ maxHeight: isPhone ? screenHeight * 0.35 : 300 }} contentContainerStyle={{ padding: isPhone ? 12 : 16, gap: 16 }}>
          {loading && (
            <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant, textAlign: 'center' }}>
              Cargando extras...
            </Text>
          )}
          {!loading && availableModifiers.length === 0 && (
            <Text variant="bodyLarge" style={{ color: theme.colors.onSurfaceVariant, textAlign: 'center', marginTop: 40 }}>
              No hay extras disponibles
            </Text>
          )}
          {!loading && availableModifiers.length > 0 && (() => {
            // Agrupar modificadores por grupo
            const groups = new Map<string, Modifier[]>();
            for (const mod of availableModifiers) {
              const group = mod.group || 'Extra';
              const existing = groups.get(group) || [];
              existing.push(mod);
              groups.set(group, existing);
            }

            return Array.from(groups.entries()).map(([groupName, groupMods]) => (
              <View key={groupName} style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <MaterialCommunityIcons
                    name={getGroupIcon(groupName) as any}
                    size={18}
                    color={theme.colors.primary}
                  />
                  <Text
                    variant="labelLarge"
                    style={{ color: theme.colors.primary, fontWeight: '700' }}
                  >
                    {groupName}
                  </Text>
                </View>
                {groupMods.map((mod) => {
                  const isSelected = selectedIds.has(mod.id);
                  return (
                    <Pressable
                      key={mod.id}
                      onPress={() => toggleModifier(mod.id)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        paddingHorizontal: 16,
                        paddingVertical: 14,
                        borderRadius: 12,
                        backgroundColor: isSelected
                          ? theme.colors.primaryContainer
                          : theme.colors.surfaceVariant,
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        {isSelected && (
                          <MaterialCommunityIcons
                            name="check-circle"
                            size={20}
                            color={theme.colors.primary}
                          />
                        )}
                        <Text
                          style={{
                            fontSize: 16,
                            color: theme.colors.onSurface,
                            fontWeight: isSelected ? '700' : '400',
                          }}
                        >
                          {mod.name}
                        </Text>
                      </View>
                      {mod.price > 0 && (
                        <Text
                          style={{
                            fontSize: 14,
                            color: theme.colors.primary,
                            fontWeight: '700',
                          }}
                        >
                          +{mod.price.toFixed(2)} €
                        </Text>
                      )}
                    </Pressable>
                  );
                })}
              </View>
            ));
          })()}
        </ScrollView>

        <Divider />

        {/* Footer con precio total y botón confirmar */}
        <View style={styles.footer}>
          <View style={styles.pricePreview}>
            <Text
              variant="bodyMedium"
              style={{ color: theme.colors.onSurfaceVariant }}
            >
              Total por unidad:
            </Text>
            <Text
              variant="headlineSmall"
              style={{ color: theme.colors.primary, fontWeight: '800' }}
            >
              {(product.basePrice + extraPrice).toFixed(2)} €
            </Text>
            {extraPrice > 0 && (
              <Text
                variant="bodySmall"
                style={{ color: theme.colors.onSurfaceVariant }}
              >
                (base {product.basePrice.toFixed(2)} + extras {extraPrice.toFixed(2)})
              </Text>
            )}
          </View>

          <View style={[styles.footerActions, isPhone && styles.footerActionsPhone]}>
            <Button
              mode="text"
              onPress={() => {
                // Añadir sin modificadores
                onConfirm(product, []);
                onDismiss();
              }}
            >
              Sin extras
            </Button>
            <Button
              mode="contained"
              icon="cart-plus"
              onPress={handleConfirm}
              style={styles.confirmButton}
            >
              Añadir al pedido
            </Button>
          </View>
        </View>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: {
    margin: 16,
    borderRadius: 20,
    maxHeight: '85%',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingLeft: 20,
    paddingRight: 8,
    paddingVertical: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  footer: {
    padding: 16,
    gap: 12,
  },
  pricePreview: {
    alignItems: 'center',
    gap: 2,
  },
  footerActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  footerActionsPhone: {
    flexDirection: 'column',
  },
  confirmButton: {
    borderRadius: 20,
  },
});
