import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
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
} from '@/src/db/schema';
import type { Product, Modifier, OrderModifier } from '@/src/db/schema';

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
  const [availableModifiers, setAvailableModifiers] = useState<Modifier[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(false);

  // ── Cargar modificadores disponibles ──
  useEffect(() => {
    if (!visible) return;

    async function loadModifiers() {
      setLoading(true);
      try {
        console.log('[ModifierModal] Loading modifiers, visible:', visible);
        
        // Cargar todos los modificadores sin filtro para debug
        const allMods = await db
          .select()
          .from(modifiersTable)
          .orderBy(modifiersTable.name);
        
        console.log('[ModifierModal] All modifiers in DB:', allMods.length, allMods);
        setAvailableModifiers(allMods);
      } catch (error) {
        console.error('[ModifierModal] Error al cargar modificadores:', error);
        setAvailableModifiers([]);
      }
      setLoading(false);
    }

    setSelectedIds(new Set());
    loadModifiers();
  }, [visible]);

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

        {/* Lista de modificadores */}
        <ScrollView style={{ maxHeight: 300 }} contentContainerStyle={{ padding: 16, gap: 8 }}>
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
          {!loading && availableModifiers.length > 0 && (
            <View style={{ gap: 8 }}>
              {availableModifiers.map((mod) => {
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
                      backgroundColor: isSelected ? '#E8DEF8' : '#F3EDF7',
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      {isSelected && (
                        <MaterialCommunityIcons
                          name="check-circle"
                          size={20}
                          color="#6750A4"
                        />
                      )}
                      <Text style={{ fontSize: 16, color: '#1C1B1F', fontWeight: isSelected ? '700' : '400' }}>
                        {mod.name}
                      </Text>
                    </View>
                    {mod.price > 0 && (
                      <Text style={{ fontSize: 14, color: '#6750A4', fontWeight: '700' }}>
                        +{mod.price.toFixed(2)} €
                      </Text>
                    )}
                  </Pressable>
                );
              })}
            </View>
          )}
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

          <View style={styles.footerActions}>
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
  confirmButton: {
    borderRadius: 20,
  },
});
