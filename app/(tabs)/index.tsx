import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  useWindowDimensions,
  Alert,
} from 'react-native';
import {
  Appbar,
  Text,
  useTheme,
  Snackbar,
} from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';

import { db } from '@/src/db/client';
import { products, categories, sales, modifiers as modifiersTable, productModifiers } from '@/src/db/schema';
import type { Product, Category, OrderModifier, OrderLineItem } from '@/src/db/schema';
import { useCartStore } from '@/src/store/cartStore';
import { useHighContrast } from '@/src/context/HighContrastContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { CategoryFilterBar } from '@/src/components/inventory/CategoryFilterBar';
import {
  CatalogProductCard,
  CheckoutModal,
  ModifierModal,
  OrderPanel,
  QuickKeysBar,
} from '@/src/components/tpv';
import { useKeepAwake } from 'expo-keep-awake';

/**
 * Pantalla principal del TPV (Punto de Venta).
 * Layout dividido: catálogo a la izquierda, pedido a la derecha.
 * En pantallas estrechas (móvil), se muestra solo el catálogo con un badge del carrito.
 */
export default function TPVScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { isHighContrast, toggleHighContrast } = useHighContrast();
  const { isDark, toggleTheme } = useAppTheme();

  useKeepAwake();

  // Determinar si estamos en modo tablet (pantalla ancha)
  const isTablet = width >= 700;
  const catalogColumns = isTablet ? 3 : 2;

  // ── Estado de UI ──
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [modifierProduct, setModifierProduct] = useState<Product | null>(null);
  const [showModifierModal, setShowModifierModal] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [snackbar, setSnackbar] = useState({ visible: false, message: '' });
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'free'>('cash');

  // ── Cart store ──
  const addItem = useCartStore((s) => s.addItem);
  const clearCart = useCartStore((s) => s.clearCart);
  const items = useCartStore((s) => s.items);
  const getSubtotal = useCartStore((s) => s.getSubtotal);
  const getDiscountedSubtotal = useCartStore((s) => s.getDiscountedSubtotal);
  const getVatAmount = useCartStore((s) => s.getVatAmount);
  const getTotal = useCartStore((s) => s.getTotal);
  const vatRate = useCartStore((s) => s.vatRate);

  // ── Queries reactivas ──
  const { data: allCategories } = useLiveQuery(
    db.select().from(categories).orderBy(categories.name)
  );

  const { data: allProducts } = useLiveQuery(
    db.select().from(products).where(eq(products.isActive, true)).orderBy(products.name)
  );

  const { data: allSales } = useLiveQuery(
    db.select().from(sales).orderBy(sales.timestamp)
  );

  const { data: allModifiers } = useLiveQuery(
    db.select().from(modifiersTable).where(eq(modifiersTable.isActive, true)).orderBy(modifiersTable.name)
  );

  // ── Calcular top 5 productos más vendidos ──
  const favoriteProducts = useMemo((): Product[] => {
    if (!allProducts || !allSales || allSales.length === 0) return [];

    const salesCount = new Map<number, number>();
    for (const sale of allSales) {
      let orderLines: OrderLineItem[] = [];
      try {
        orderLines = JSON.parse(sale.orderDetailsJson) as OrderLineItem[];
      } catch {
        continue;
      }
      for (const line of orderLines) {
        salesCount.set(line.productId, (salesCount.get(line.productId) ?? 0) + line.quantity);
      }
    }

    const sorted = Array.from(salesCount.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([productId]) => allProducts.find((p) => p.id === productId))
      .filter((p): p is Product => p !== undefined);

    return sorted;
  }, [allProducts, allSales]);

  // ── Filtrar productos ──
  const filteredProducts = (allProducts ?? []).filter((p) => {
    if (selectedCategoryId !== null && p.categoryId !== selectedCategoryId) {
      return false;
    }
    return true;
  });

  // ── Map de categorías ──
  const categoryMap = (allCategories ?? []).reduce<Record<number, Category>>(
    (acc, cat) => {
      acc[cat.id] = cat;
      return acc;
    },
    {}
  );

  // ── Handlers ──

  const handleProductPress = useCallback(
    (product: Product) => {
      console.log('[TPV] Product pressed:', product.name, 'stock:', product.stock);
      if (product.stock <= 0) return;

      if (product.isCustomizable) {
        console.log('[TPV] Opening modifier modal for:', product.name);
        setModifierProduct(product);
        setShowModifierModal(true);
      } else {
        console.log('[TPV] Adding directly:', product.name);
        addItem({
          productId: product.id,
          productName: product.name,
          basePrice: product.basePrice,
          imageUri: product.imageUri,
          modifiers: [],
        });
        setSnackbar({ visible: true, message: `✅ ${product.name} añadido` });
      }
    },
    [addItem]
  );

  const handleModifierConfirm = useCallback(
    (product: Product, selectedModifiers: OrderModifier[]) => {
      addItem({
        productId: product.id,
        productName: product.name,
        basePrice: product.basePrice,
        imageUri: product.imageUri,
        modifiers: selectedModifiers,
      });
      const extrasText =
        selectedModifiers.length > 0
          ? ` + ${selectedModifiers.map((m) => m.name).join(', ')}`
          : '';
      setSnackbar({
        visible: true,
        message: `✅ ${product.name}${extrasText} añadido`,
      });
    },
    [addItem]
  );

  const handleOpenCheckout = useCallback(() => {
    if (items.length === 0) return;
    setShowCheckoutModal(true);
  }, [items.length]);

  const handleConfirmOrder = useCallback(async () => {
    if (items.length === 0) return;

    setIsConfirming(true);
    try {
      const subtotal = getSubtotal();
      const discountedSubtotal = getDiscountedSubtotal();
      const vatAmount = getVatAmount();
      const total = getTotal();

      // Construir el JSON del pedido
      const orderDetails: OrderLineItem[] = items.map((item) => ({
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
        basePrice: item.basePrice,
        modifiers: item.modifiers,
        lineTotal: item.lineTotal,
        notes: item.notes || undefined,
      }));

      // Guardar venta en BD
      await db.insert(sales).values({
        totalWithoutVat: discountedSubtotal,
        totalWithVat: total,
        vatRate: vatRate,
        orderDetailsJson: JSON.stringify(orderDetails),
        paymentMethod,
        customerName: customerName || null,
      });

      // Restar stock de cada producto
      for (const item of items) {
        const product = (allProducts ?? []).find((p) => p.id === item.productId);
        if (product) {
          const newStock = Math.max(0, product.stock - item.quantity);
          await db
            .update(products)
            .set({ stock: newStock, updatedAt: new Date().toISOString() })
            .where(eq(products.id, item.productId));
        }
      }

      // Limpiar carrito
      clearCart();
      setShowCheckoutModal(false);
      setCustomerName('');
      setPaymentMethod('cash');

      setSnackbar({
        visible: true,
        message: `🎉 Pedido confirmado — ${total.toFixed(2)} € (${paymentMethod === 'cash' ? 'Efectivo' : 'Tarjeta'})`,
      });
    } catch (error) {
      console.error('[TPV] Error al confirmar pedido:', error);
      Alert.alert(
        'Error',
        'No se pudo guardar el pedido. Inténtalo de nuevo.'
      );
    } finally {
      setIsConfirming(false);
    }
  }, [items, getSubtotal, getVatAmount, getTotal, vatRate, allProducts, clearCart, paymentMethod, customerName]);

  const handleBackup = useCallback(async () => {
    setIsBackingUp(true);
    try {
      const [allCategories, allProducts, allModifiers, allProductModifiers, allSales] = await Promise.all([
        db.select().from(categories).orderBy(categories.name),
        db.select().from(products).orderBy(products.name),
        db.select().from(modifiersTable).orderBy(modifiersTable.name),
        db.select().from(productModifiers),
        db.select().from(sales).orderBy(sales.timestamp),
      ]);

      const backup = {
        version: 1,
        exportedAt: new Date().toISOString(),
        data: {
          categories: allCategories,
          products: allProducts,
          modifiers: allModifiers,
          productModifiers: allProductModifiers,
          sales: allSales,
        },
      };

      const jsonString = JSON.stringify(backup, null, 2);
      const fileName = `backup_puesto_luna_${new Date().toISOString().replace(/[:.]/g, '-')}.json`;

      const file = new File(Paths.cache, fileName);
      await file.write(jsonString);

      await shareAsync(file.uri, {
        mimeType: 'application/json',
        dialogTitle: 'Guardar copia de seguridad',
      });

      setSnackbar({ visible: true, message: `✅ Backup creado: ${fileName}` });
    } catch (error) {
      console.error('[TPV] Error al crear backup:', error);
      if (error instanceof Error && error.message.toLowerCase().includes('cancel')) return;
      Alert.alert('Error', 'No se pudo crear la copia de seguridad.');
    } finally {
      setIsBackingUp(false);
    }
  }, []);

  const handleRestore = useCallback(async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/json',
        copyToCacheDirectory: true,
      });

      if (result.canceled) return;

      const file = result.assets[0];
      const fileContent = await new File(file.uri).text();
      const backup = JSON.parse(fileContent);

      if (!backup.data) {
        Alert.alert('Error', 'El archivo no tiene el formato de backup válido.');
        return;
      }

      await new Promise<void>((resolve, reject) => {
        Alert.alert(
          'Restaurar copia de seguridad',
          'Esto reemplazará TODOS los datos actuales (categorías, productos, extras, ventas). ¿Estás seguro?',
          [
            { text: 'Cancelar', style: 'cancel', onPress: () => reject(new Error('cancel')) },
            { text: 'Restaurar', style: 'destructive', onPress: () => resolve() },
          ]
        );
      });

      await db.transaction(async (tx) => {
        // Limpiar datos existentes
        await tx.delete(sales);
        await tx.delete(productModifiers);
        await tx.delete(products);
        await tx.delete(modifiersTable);
        await tx.delete(categories);

        // Insertar categorías
        if (backup.data.categories?.length) {
          await tx.insert(categories).values(backup.data.categories);
        }

        // Insertar productos
        if (backup.data.products?.length) {
          await tx.insert(products).values(backup.data.products);
        }

        // Insertar modificadores
        if (backup.data.modifiers?.length) {
          await tx.insert(modifiersTable).values(backup.data.modifiers);
        }

        // Insertar vinculaciones producto-modificador
        if (backup.data.productModifiers?.length) {
          await tx.insert(productModifiers).values(backup.data.productModifiers);
        }

        // Insertar ventas
        if (backup.data.sales?.length) {
          await tx.insert(sales).values(backup.data.sales);
        }
      });

      clearCart();
      setSnackbar({ visible: true, message: `✅ Base de datos restaurada desde ${file.name}` });
    } catch (error) {
      if (error instanceof Error && error.message === 'cancel') return;
      console.error('[TPV] Error al restaurar:', error);
      Alert.alert('Error', 'No se pudo restaurar la base de datos. Revisa que el archivo tenga el formato correcto.');
    }
  }, [clearCart]);

  const handleBackupRestore = useCallback(() => {
    Alert.alert('Gestión de datos', '¿Qué quieres hacer?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: '📤 Exportar backup', onPress: handleBackup },
      { text: '📥 Restaurar backup', onPress: handleRestore },
    ]);
  }, [handleBackup, handleRestore]);

  // ── Render del producto en la cuadrícula ──
  const renderCatalogItem = useCallback(
    ({ item }: { item: Product }) => (
      <CatalogProductCard
        product={item}
        categoryColor={categoryMap[item.categoryId]?.color ?? undefined}
        onPress={handleProductPress}
      />
    ),
    [categoryMap, handleProductPress]
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Header */}
      <Appbar.Header style={{ backgroundColor: theme.colors.surface }} elevated>
        <Appbar.Content title="Punto de Venta" titleStyle={{ fontWeight: '700' }} />
        <Appbar.Action
          icon={isDark ? 'weather-sunny' : 'weather-night'}
          onPress={toggleTheme}
        />
        <Appbar.Action
          icon={isHighContrast ? 'brightness-7' : 'brightness-4'}
          onPress={toggleHighContrast}
        />
        <Appbar.Action
          icon="cloud-download-outline"
          onPress={handleBackupRestore}
        />
      </Appbar.Header>

      {/* Contenido principal */}
      <View style={styles.mainContent}>
        {/* ── LADO IZQUIERDO: Catálogo ── */}
        <View style={[styles.catalog, !isTablet && styles.catalogFull]}>
          {/* Quick Keys - productos más vendidos */}
          <QuickKeysBar
            favorites={favoriteProducts}
            onPress={handleProductPress}
          />

          {/* Filtro de categorías */}
          <CategoryFilterBar
            categories={allCategories ?? []}
            selectedCategoryId={selectedCategoryId}
            onSelectCategory={setSelectedCategoryId}
          />

          {/* Grid de productos */}
          <FlatList
            data={filteredProducts}
            keyExtractor={(item) => item.id.toString()}
            renderItem={renderCatalogItem}
            numColumns={catalogColumns}
            key={`catalog-${catalogColumns}`}
            contentContainerStyle={styles.catalogGrid}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Text style={{ fontSize: 48 }}>🍽️</Text>
                <Text
                  variant="bodyLarge"
                  style={{ color: theme.colors.onSurfaceVariant, marginTop: 8 }}
                >
                  No hay productos disponibles
                </Text>
              </View>
            }
          />
        </View>

        {/* ── LADO DERECHO: Panel del pedido (solo en tablet) ── */}
        {isTablet && (
          <View style={styles.orderSide}>
            <OrderPanel
              onConfirmOrder={handleOpenCheckout}
              isConfirming={isConfirming}
              total={getTotal()}
            />
          </View>
        )}
      </View>

      {/* ── Panel del pedido en móvil (bottom) ── */}
      {!isTablet && items.length > 0 && (
        <View style={[styles.mobileOrder, { paddingBottom: insets.bottom }]}>
          <OrderPanel
            onConfirmOrder={handleOpenCheckout}
            isConfirming={isConfirming}
            total={getTotal()}
          />
        </View>
      )}

      {/* Modal de checkout */}
      <CheckoutModal
        visible={showCheckoutModal}
        total={getTotal()}
        customerName={customerName}
        paymentMethod={paymentMethod}
        cartItems={items}
        allProducts={allProducts ?? []}
        allModifiers={allModifiers ?? []}
        onCustomerNameChange={setCustomerName}
        onPaymentMethodChange={setPaymentMethod}
        onConfirm={handleConfirmOrder}
        onDismiss={() => setShowCheckoutModal(false)}
        isConfirming={isConfirming}
      />

      {/* Modal de modificadores */}
      <ModifierModal
        visible={showModifierModal}
        onDismiss={() => {
          setShowModifierModal(false);
          setModifierProduct(null);
        }}
        product={modifierProduct}
        onConfirm={handleModifierConfirm}
      />

      {/* Snackbar */}
      <Snackbar
        visible={snackbar.visible}
        onDismiss={() => setSnackbar({ visible: false, message: '' })}
        duration={1500}
        style={{ backgroundColor: theme.colors.inverseSurface }}
      >
        <Text style={{ color: theme.colors.inverseOnSurface }}>
          {snackbar.message}
        </Text>
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  mainContent: {
    flex: 1,
    flexDirection: 'row',
  },
  // ── Catálogo ──
  catalog: {
    flex: 3, // 60% en tablet
  },
  catalogFull: {
    flex: 1, // 100% en móvil
  },
  catalogGrid: {
    padding: 8,
    paddingBottom: 24,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 80,
  },
  // ── Panel de pedido (tablet) ──
  orderSide: {
    flex: 2, // 40% en tablet
    padding: 8,
    paddingLeft: 0,
  },
  // ── Panel de pedido (móvil) ──
  mobileOrder: {
    maxHeight: '50%',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    overflow: 'hidden',
    elevation: 8,
  },
});
