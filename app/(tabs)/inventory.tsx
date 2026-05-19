import React, { useState, useCallback } from 'react';
import { View, StyleSheet, FlatList } from 'react-native';
import {
  FAB,
  Text,
  useTheme,
  Appbar,
  SegmentedButtons,
  Searchbar,
  Snackbar,
  List,
  Surface,
} from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { db } from '@/src/db/client';
import { products, categories, modifiers as modifiersTable } from '@/src/db/schema';
import type { Product, Category, NewProduct, Modifier } from '@/src/db/schema';
import {
  CategoryFilterBar,
  ProductCard,
  ProductFormModal,
} from '@/src/components/inventory';
import { ModifierFormModal } from '@/src/components/inventory/ModifierFormModal';

/**
 * Pantalla de Inventario.
 * Lista todos los productos con filtro por categoría, búsqueda,
 * control de stock inline, y FAB para crear productos nuevos.
 */
export default function InventoryScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  // ── Estado de UI ──
  const [viewMode, setViewMode] = useState<'products' | 'extras'>('products');
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const [showModifierForm, setShowModifierForm] = useState(false);
  const [editingModifier, setEditingModifier] = useState<Modifier | null>(null);
  
  const [snackbar, setSnackbar] = useState({ visible: false, message: '' });

  // ── Queries reactivas con Drizzle Live Queries ──
  const { data: allCategories } = useLiveQuery(
    db.select().from(categories).orderBy(categories.name)
  );

  const { data: allProducts } = useLiveQuery(
    db.select().from(products).orderBy(products.name)
  );

  const { data: allModifiers } = useLiveQuery(
    db.select().from(modifiersTable).orderBy(modifiersTable.name)
  );

  // ── Filtrar productos ──
  const filteredProducts = (allProducts ?? []).filter((p) => {
    // Filtro por categoría
    if (selectedCategoryId !== null && p.categoryId !== selectedCategoryId) {
      return false;
    }
    // Filtro por búsqueda
    if (searchQuery.trim()) {
      return p.name.toLowerCase().includes(searchQuery.toLowerCase().trim());
    }
    return true;
  });

  const filteredModifiers = (allModifiers ?? []).filter((m) => {
    if (searchQuery.trim()) {
      return m.name.toLowerCase().includes(searchQuery.toLowerCase().trim());
    }
    return true;
  });

  // ── Map de categorías para acceso rápido ──
  const categoryMap = (allCategories ?? []).reduce<Record<number, Category>>(
    (acc, cat) => {
      acc[cat.id] = cat;
      return acc;
    },
    {}
  );

  // ── Handlers ──

  const handleAdjustStock = useCallback(
    async (productId: number, delta: number) => {
      try {
        const product = (allProducts ?? []).find((p) => p.id === productId);
        if (!product) return;

        const newStock = Math.max(0, product.stock + delta);
        await db
          .update(products)
          .set({ stock: newStock, updatedAt: new Date().toISOString() })
          .where(eq(products.id, productId));
      } catch (error) {
        console.error('[Inventory] Error al ajustar stock:', error);
        setSnackbar({ visible: true, message: 'Error al actualizar el stock' });
      }
    },
    [allProducts]
  );

  const handleSaveProduct = useCallback(
    async (productData: Omit<NewProduct, 'createdAt' | 'updatedAt' | 'isActive'> & { id?: number }) => {
      try {
        const data = productData;
        if (data.id) {
          // Editar producto existente
          const { id, ...updateData } = data;
          await db
            .update(products)
            .set({
              ...updateData,
              updatedAt: new Date().toISOString(),
            })
            .where(eq(products.id, id));
          setSnackbar({ visible: true, message: `✅ "${data.name}" actualizado` });
        } else {
          // Crear producto nuevo
          await db.insert(products).values(data);
          setSnackbar({ visible: true, message: `✅ "${data.name}" creado` });
        }
        setEditingProduct(null);
      } catch (error) {
        console.error('[Inventory] Error al guardar producto:', error);
        setSnackbar({ visible: true, message: 'Error al guardar el producto' });
      }
    },
    []
  );

  const handleSaveModifier = useCallback(
    async (modifierData: Omit<Modifier, 'id' | 'isActive' | 'createdAt'> & { id?: number }) => {
      try {
        if (modifierData.id) {
          const { id, ...updateData } = modifierData;
          await db
            .update(modifiersTable)
            .set(updateData)
            .where(eq(modifiersTable.id, id));
          setSnackbar({ visible: true, message: `✅ Extra "${modifierData.name}" actualizado` });
        } else {
          await db.insert(modifiersTable).values({
            ...modifierData,
            isActive: true,
          });
          setSnackbar({ visible: true, message: `✅ Extra "${modifierData.name}" creado` });
        }
        setEditingModifier(null);
      } catch (error) {
        console.error('[Inventory] Error al guardar extra:', error);
        setSnackbar({ visible: true, message: 'Error al guardar el extra' });
      }
    },
    []
  );

  const handleDeleteModifier = useCallback(async (modifierId: number) => {
    try {
      await db.delete(modifiersTable).where(eq(modifiersTable.id, modifierId));
      setSnackbar({ visible: true, message: '🗑️ Extra eliminado' });
      setEditingModifier(null);
    } catch (error) {
      console.error('[Inventory] Error al eliminar extra:', error);
      setSnackbar({ visible: true, message: 'Error al eliminar el extra' });
    }
  }, []);

  const handleEditProduct = useCallback((product: Product) => {
    setEditingProduct(product);
    setShowProductForm(true);
  }, []);

  const handleCreateProduct = useCallback(() => {
    setEditingProduct(null);
    setShowProductForm(true);
  }, []);

  const handleEditModifier = useCallback((modifier: Modifier) => {
    setEditingModifier(modifier);
    setShowModifierForm(true);
  }, []);

  const handleCreateModifier = useCallback(() => {
    setEditingModifier(null);
    setShowModifierForm(true);
  }, []);

  // ── Render del item de la lista ──
  const renderProduct = useCallback(
    ({ item }: { item: Product }) => (
      <ProductCard
        product={item}
        category={categoryMap[item.categoryId]}
        onEdit={handleEditProduct}
        onAdjustStock={handleAdjustStock}
      />
    ),
    [categoryMap, handleEditProduct, handleAdjustStock]
  );

  const renderModifier = useCallback(
    ({ item }: { item: Modifier }) => (
      <Surface style={styles.modifierCard} elevation={1}>
        <List.Item
          title={item.name}
          titleStyle={{ fontWeight: '700' }}
          description={`Precio: +${item.price.toFixed(2)} € • Tipo: ${item.group}`}
          left={(props) => (
            <List.Icon {...props} icon="puzzle-plus" color={theme.colors.primary} />
          )}
          right={(props) => (
            <View style={{ justifyContent: 'center' }}>
              <Text style={{ fontWeight: '800', color: theme.colors.primary }}>
                +{item.price.toFixed(2)} €
              </Text>
            </View>
          )}
          onPress={() => handleEditModifier(item)}
        />
      </Surface>
    ),
    [theme, handleEditModifier]
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Header */}
      <Appbar.Header
        style={{ backgroundColor: theme.colors.surface }}
        elevated
      >
        <Appbar.Content
          title="Inventario"
          titleStyle={{ fontWeight: '700' }}
        />
      </Appbar.Header>

      <View style={[styles.searchContainer, { backgroundColor: theme.colors.surface }]}>
        <SegmentedButtons
          value={viewMode}
          onValueChange={(val) => setViewMode(val as 'products' | 'extras')}
          buttons={[
            { value: 'products', label: 'Productos', icon: 'food' },
            { value: 'extras', label: 'Extras', icon: 'puzzle-plus' },
          ]}
          style={{ marginBottom: 12 }}
        />
        <Searchbar
          placeholder={viewMode === 'products' ? 'Buscar producto...' : 'Buscar extra...'}
          value={searchQuery}
          onChangeText={setSearchQuery}
          style={[styles.searchbar, { backgroundColor: theme.colors.surfaceVariant }]}
          inputStyle={{ fontSize: 14 }}
          elevation={0}
        />
      </View>

      {/* Contenido principal según la vista */}
      {viewMode === 'products' ? (
        <>
          <CategoryFilterBar
            categories={allCategories ?? []}
            selectedCategoryId={selectedCategoryId}
            onSelectCategory={setSelectedCategoryId}
          />
          <FlatList
            data={filteredProducts}
            keyExtractor={(item) => item.id.toString()}
            renderItem={renderProduct}
            contentContainerStyle={[
              styles.listContent,
              filteredProducts.length === 0 && styles.emptyList,
            ]}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Text style={{ fontSize: 48 }}>📦</Text>
                <Text variant="titleMedium" style={{ color: theme.colors.onSurfaceVariant, marginTop: 12 }}>
                  {searchQuery ? 'No se encontraron productos' : 'No hay productos aún'}
                </Text>
              </View>
            }
          />
        </>
      ) : (
        <FlatList
          data={filteredModifiers}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderModifier}
          contentContainerStyle={[
            styles.listContent,
            { paddingHorizontal: 16 },
            filteredModifiers.length === 0 && styles.emptyList,
          ]}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={{ fontSize: 48 }}>🧩</Text>
              <Text variant="titleMedium" style={{ color: theme.colors.onSurfaceVariant, marginTop: 12 }}>
                {searchQuery ? 'No se encontraron extras' : 'No hay extras configurados'}
              </Text>
            </View>
          }
        />
      )}

      {/* FAB para crear item */}
      <FAB
        icon="plus"
        label={viewMode === 'products' ? "Nuevo Producto" : "Nuevo Extra"}
        style={[
          styles.fab,
          {
            backgroundColor: theme.colors.primaryContainer,
            bottom: 16 + insets.bottom,
          },
        ]}
        color={theme.colors.onPrimaryContainer}
        onPress={viewMode === 'products' ? handleCreateProduct : handleCreateModifier}
      />

      {/* Modal de formulario Producto */}
      <ProductFormModal
        visible={showProductForm}
        onDismiss={() => {
          setShowProductForm(false);
          setEditingProduct(null);
        }}
        onSave={handleSaveProduct}
        categories={allCategories ?? []}
        editProduct={editingProduct}
      />

      {/* Modal de formulario Extra/Modificador */}
      <ModifierFormModal
        visible={showModifierForm}
        onDismiss={() => {
          setShowModifierForm(false);
          setEditingModifier(null);
        }}
        onSave={handleSaveModifier}
        onDelete={handleDeleteModifier}
        editModifier={editingModifier}
      />

      {/* Snackbar de feedback */}
      <Snackbar
        visible={snackbar.visible}
        onDismiss={() => setSnackbar({ visible: false, message: '' })}
        duration={2500}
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
  searchContainer: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  searchbar: {
    borderRadius: 28,
  },
  listContent: {
    paddingTop: 8,
    paddingBottom: 80,
  },
  emptyList: {
    flex: 1,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 48,
  },
  fab: {
    position: 'absolute',
    right: 16,
    borderRadius: 16,
  },
  modifierCard: {
    borderRadius: 12,
    marginBottom: 8,
    overflow: 'hidden',
  },
});
