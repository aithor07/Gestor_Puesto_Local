import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  Alert,
  Pressable,
} from 'react-native';
import {
  Appbar,
  Text,
  useTheme,
  Snackbar,
} from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { eq, and, gte } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { File, Paths, Directory } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import JSZip from 'jszip';
import * as LegacyFS from 'expo-file-system/legacy';
import { getStartOfDay, toSQLiteDate } from '@/src/utils/dates';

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
import { useResponsive } from '@/src/hooks/useResponsive';

/**
 * Pantalla principal del TPV (Punto de Venta).
 * Layout dividido: catálogo a la izquierda, pedido a la derecha.
 * En pantallas estrechas (móvil), se muestra solo el catálogo con un badge del carrito.
 */
export default function TPVScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { isPhone, isTablet, pick } = useResponsive();
  const { isHighContrast, toggleHighContrast } = useHighContrast();
  const { isDark, toggleTheme } = useAppTheme();

  useKeepAwake();

  // Columnas del catálogo según tamaño de pantalla
  const catalogColumns = pick({ phone: 2, tablet: 3, largeTablet: 4 });

  // Estado del panel de pedido móvil (colapsable)
  const [showMobileOrder, setShowMobileOrder] = useState(false);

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

  // Only load recent sales for favorite products (last 60 days)
  // to avoid loading unbounded data as the sales table grows
  const sixtyDaysAgo = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 60);
    return toSQLiteDate(d);
  }, []);

  const { data: allSales } = useLiveQuery(
    db
      .select()
      .from(sales)
      .where(and(gte(sales.timestamp, sixtyDaysAgo), eq(sales.isVoided, false)))
      .orderBy(sales.timestamp)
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
  const filteredProducts = useMemo(() => (allProducts ?? []).filter((p) => {
    if (selectedCategoryId !== null && p.categoryId !== selectedCategoryId) {
      return false;
    }
    return true;
  }), [allProducts, selectedCategoryId]);

  // ── Map de categorías ──
  const categoryMap = useMemo(() => (allCategories ?? []).reduce<Record<number, Category>>(
    (acc, cat) => {
      acc[cat.id] = cat;
      return acc;
    },
    {}
  ), [allCategories]);

  // ── Handlers ──

  const handleProductPress = useCallback(
    (product: Product) => {
      console.log('[TPV] Product pressed:', product.name, 'stock:', product.stock);
      
      const currentItems = useCartStore.getState().items;
      const qtyInCart = currentItems
        .filter((i) => i.productId === product.id)
        .reduce((sum, i) => sum + i.quantity, 0);

      if (qtyInCart >= product.stock) {
        setSnackbar({ visible: true, message: `⚠️ Sin stock suficiente de ${product.name}` });
        return;
      }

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
    setShowMobileOrder(false);
    setShowCheckoutModal(true);
  }, [items.length]);

  const handleConfirmOrder = useCallback(async () => {
    if (items.length === 0) return;

    setIsConfirming(true);
    try {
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

      // Transacción atómica: guardar venta + decrementar stock
      // Lee el stock actual de la BD en cada iteración para evitar race conditions
      await db.transaction(async (tx) => {
        // 1. Guardar venta
        await tx.insert(sales).values({
          totalWithoutVat: total - vatAmount,
          totalWithVat: total,
          vatRate: vatRate,
          orderDetailsJson: JSON.stringify(orderDetails),
          paymentMethod,
          customerName: customerName || null,
        });

        // 2. Decrementar stock atómicamente
        for (const item of items) {
          // Leer stock actual directamente de la BD
          const currentProduct = await tx
            .select()
            .from(products)
            .where(eq(products.id, item.productId))
            .get();

          if (currentProduct) {
            const newStock = Math.max(0, currentProduct.stock - item.quantity);
            await tx
              .update(products)
              .set({ stock: newStock, updatedAt: new Date().toISOString() })
              .where(eq(products.id, item.productId));
          }
        }
      });

      // Limpiar carrito
      clearCart();
      setShowCheckoutModal(false);
      setCustomerName('');
      setPaymentMethod('cash');

      setSnackbar({
        visible: true,
        message: `Pedido confirmado — ${total.toFixed(2)} € (${paymentMethod === 'cash' ? 'Efectivo' : 'Tarjeta'})`,
      });
    } catch (error) {
      console.error('[TPV] Error al confirmar pedido:', error);
      setShowCheckoutModal(false);
      Alert.alert(
        'Error',
        'No se pudo guardar el pedido. Inténtalo de nuevo.'
      );
    } finally {
      setIsConfirming(false);
    }
  }, [items, getVatAmount, getTotal, vatRate, clearCart, paymentMethod, customerName]);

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

      // Collect images and replace URIs with references
      const imageFiles: { key: string; uri: string }[] = [];
      const productsWithRefs = allProducts.map((p) => {
        if (p.imageUri) {
          const key = `product_${p.id}`;
          imageFiles.push({ key, uri: p.imageUri });
          return { ...p, imageUri: `__IMG_REF__${key}__` };
        }
        return p;
      });

      const backup = {
        version: 2,
        exportedAt: new Date().toISOString(),
        data: {
          categories: allCategories,
          products: productsWithRefs,
          modifiers: allModifiers,
          productModifiers: allProductModifiers,
          sales: allSales,
        },
      };

      const jsonString = JSON.stringify(backup, null, 2);

      // Build zip with JSON + image files
      const zip = new JSZip();
      zip.file('backup.json', jsonString);

      for (const { key, uri } of imageFiles) {
        try {
          const base64 = await new File(uri).base64();
          zip.file(`images/${key}.jpg`, base64, { base64: true });
        } catch {
          console.warn('[Backup] Could not read image for:', key);
        }
      }

      const zipBlob = await zip.generateAsync({
        type: 'base64',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
      });

      const fileName = `backup_puesto_luna_${new Date().toISOString().replace(/[:.]/g, '-')}.zip`;
      const cacheDir = new Directory(Paths.cache);
      const zipFile = new File(Paths.cache, fileName);
      
      // Ensure cache directory exists
      try {
        cacheDir.create();
      } catch {
        // Directory already exists
      }
      
      zipFile.write(zipBlob, { encoding: 'base64' });

      await shareAsync(zipFile.uri, {
        mimeType: 'application/zip',
        dialogTitle: 'Guardar copia de seguridad',
        UTI: 'public.zip-archive',
      });

      setSnackbar({ visible: true, message: `✅ Backup creado: ${fileName}` });
    } catch (error) {
      console.error('[TPV] Error al crear backup:', error);
      const msg = error instanceof Error ? error.message : 'Error desconocido';
      if (msg.toLowerCase().includes('cancel')) return;
      Alert.alert('Error', `No se pudo crear la copia de seguridad:\n${msg}`);
    } finally {
      setIsBackingUp(false);
    }
  }, []);

  const handleRestore = useCallback(async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/zip', 'application/json'],
        copyToCacheDirectory: true,
      });

      if (result.canceled) return;

      const pickedFile = result.assets[0];
      let fileUri = pickedFile.uri;

      // Detect format from original file metadata BEFORE any URI manipulation,
      // because content:// copy strips the extension from the path.
      const isZip =
        pickedFile.mimeType === 'application/zip' ||
        pickedFile.name?.toLowerCase().endsWith('.zip') ||
        fileUri.toLowerCase().endsWith('.zip');

      // On Android real devices, DocumentPicker may return a content:// URI.
      // The new File API only supports file:// URIs, so we use legacy FS to copy.
      const tempFile = new File(Paths.cache, 'restore_backup_temp');
      if (fileUri.startsWith('content://')) {
        await LegacyFS.copyAsync({ from: fileUri, to: tempFile.uri });
        fileUri = tempFile.uri;
      }

      let backup: any;
      const imageUriMap: Record<string, string> = {};

      if (isZip) {
        // ── Restore from zip (v2) ──
        const zipBase64 = await new File(fileUri).base64();
        const zip = await JSZip.loadAsync(zipBase64, { base64: true });

        const backupFile = zip.file('backup.json');
        if (!backupFile) {
          Alert.alert('Error', 'El archivo zip no contiene backup.json válido.');
          return;
        }

        const jsonContent = await backupFile.async('text');
        try {
          backup = JSON.parse(jsonContent);
        } catch {
          Alert.alert('Error', 'El backup.json dentro del zip no es válido.');
          return;
        }

        // Extract images
        const imageFolder = zip.folder('images');
        if (imageFolder) {
          for (const [key, zipEntry] of Object.entries(imageFolder.files)) {
            if (zipEntry.dir) continue;
            try {
              const base64 = await zipEntry.async('base64');
              const fileName = `restored_${key.replace(/\//g, '_')}_${Date.now()}.jpg`;
              const destFile = new File(Paths.document, fileName);
              destFile.write(base64, { encoding: 'base64' });
              const refKey = key.replace('.jpg', '').replace('images/', '');
              imageUriMap[`__IMG_REF__${refKey}__`] = destFile.uri;
            } catch (imgError) {
              console.warn('[Restore] Could not extract image:', key, imgError);
            }
          }
        }
      } else {
        // ── Restore from JSON (legacy v1) ──
        let fileContent: string;
        try {
          fileContent = await new File(fileUri).text();
        } catch (readError) {
          console.error('[TPV] Error reading backup file:', readError);
          Alert.alert('Error', 'No se pudo leer el archivo de backup. Asegúrate de que el archivo es accesible.');
          return;
        }

        try {
          backup = JSON.parse(fileContent);
        } catch {
          Alert.alert('Error', 'El archivo no contiene un JSON válido.');
          return;
        }

        // Legacy v1 backups have device-specific URIs that won't work here
        if (backup.data?.products?.length) {
          backup.data.products = backup.data.products.map((p: any) => ({
            ...p,
            imageUri: null,
          }));
        }
      }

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

      // Helper: batch insert to avoid SQLite bind parameter limits
      const BATCH_SIZE = 50;
      const batchInsert = async (tx: any, table: any, rows: any[]) => {
        for (let i = 0; i < rows.length; i += BATCH_SIZE) {
          await tx.insert(table).values(rows.slice(i, i + BATCH_SIZE));
        }
      };

      await db.transaction(async (tx) => {
        // Limpiar datos existentes
        await tx.delete(sales);
        await tx.delete(productModifiers);
        await tx.delete(products);
        await tx.delete(modifiersTable);
        await tx.delete(categories);

        // Insertar categorías
        if (backup.data.categories?.length) {
          await batchInsert(tx, categories, backup.data.categories);
        }

        // Insertar productos con URIs corregidas
        if (backup.data.products?.length) {
          const restoredProducts = backup.data.products.map((p: any) => {
            if (p.imageUri && imageUriMap[p.imageUri]) {
              return { ...p, imageUri: imageUriMap[p.imageUri] };
            }
            return { ...p, imageUri: null };
          });
          await batchInsert(tx, products, restoredProducts);
        }

        // Insertar modificadores
        if (backup.data.modifiers?.length) {
          await batchInsert(tx, modifiersTable, backup.data.modifiers);
        }

        // Insertar vinculaciones producto-modificador (sin IDs para evitar conflictos)
        if (backup.data.productModifiers?.length) {
          const cleanLinks = backup.data.productModifiers.map((pm: any) => ({
            productId: pm.productId,
            modifierId: pm.modifierId,
          }));
          await batchInsert(tx, productModifiers, cleanLinks);
        }

        // Insertar ventas
        if (backup.data.sales?.length) {
          await batchInsert(tx, sales, backup.data.sales);
        }
      });

      // Clean up temp file
      try {
        if (tempFile.exists) tempFile.delete();
      } catch { /* ignore cleanup errors */ }

      clearCart();
      setSnackbar({ visible: true, message: `✅ Base de datos restaurada desde ${pickedFile.name}` });
    } catch (error) {
      if (error instanceof Error && error.message === 'cancel') return;
      console.error('[TPV] Error al restaurar:', error);
      const msg = error instanceof Error ? error.message : 'Error desconocido';
      Alert.alert('Error', `No se pudo restaurar la base de datos:\n${msg}`);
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
              allProducts={allProducts ?? []}
              onShowWarning={(msg) => setSnackbar({ visible: true, message: msg })}
            />
          </View>
        )}
      </View>

      {/* ── Panel del pedido en móvil (bottom sheet) ── */}
      {isPhone && showMobileOrder && items.length > 0 && (
        <>
          <Pressable 
            style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 40 }]} 
            onPress={() => setShowMobileOrder(false)} 
          />
          <View style={styles.mobileOrder}>
            <Pressable
              style={styles.mobileOrderHandle}
              onPress={() => setShowMobileOrder(false)}
            >
              <View style={[styles.handleBar, { backgroundColor: theme.colors.outlineVariant }]} />
            </Pressable>
            <OrderPanel
              onConfirmOrder={handleOpenCheckout}
              isConfirming={isConfirming}
              total={getTotal()}
              allProducts={allProducts ?? []}
              onShowWarning={(msg) => setSnackbar({ visible: true, message: msg })}
            />
          </View>
        </>
      )}

      {/* ── FAB del carrito en móvil ── */}
      {isPhone && items.length > 0 && !showMobileOrder && (
        <Pressable
          onPress={() => setShowMobileOrder(true)}
          style={[
            styles.cartFab,
            {
              backgroundColor: theme.colors.primary,
              bottom: 16 + insets.bottom,
            },
          ]}
        >
          <MaterialCommunityIcons name="cart" size={24} color={theme.colors.onPrimary} />
          <Text style={[styles.cartFabText, { color: theme.colors.onPrimary }]}>
            {items.length} · {getTotal().toFixed(2)} €
          </Text>
        </Pressable>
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
        wrapperStyle={{ zIndex: 100, elevation: 100 }}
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
    padding: 6,
    paddingBottom: 80, // espacio para el FAB del carrito en móvil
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
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '80%',
    flexDirection: 'column',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
    elevation: 12,
    zIndex: 50,
  },
  mobileOrderHandle: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  handleBar: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
  // ── FAB del carrito (móvil) ──
  cartFab: {
    position: 'absolute',
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 28,
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    zIndex: 40,
  },
  cartFabText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
