import React, { useState, useCallback } from 'react';
import { View, StyleSheet, FlatList, Alert, Modal, Pressable } from 'react-native';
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
  IconButton,
  Button,
  Divider,
  TextInput,
} from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { File } from 'expo-file-system';

import { db } from '@/src/db/client';
import { products, categories, modifiers as modifiersTable, productModifiers } from '@/src/db/schema';
import type { Product, Category, NewProduct, Modifier } from '@/src/db/schema';
import {
  CategoryFilterBar,
  ProductCard,
  ProductFormModal,
} from '@/src/components/inventory';
import { ModifierFormModal } from '@/src/components/inventory/ModifierFormModal';

const ICON_OPTIONS = [
  'tag', 'food', 'ice-cream', 'blender', 'cup-water', 'bread-slice',
  'coffee', 'cake', 'cookie', 'fruit-cherries', 'glass-cocktail',
  'bottle-wine', 'pizza', 'hamburger', 'fries', 'ice-pop',
];

const COLOR_OPTIONS = [
  '#FF9800', '#E91E63', '#9C27B0', '#2196F3', '#4CAF50',
  '#607D8B', '#F44336', '#00BCD4', '#8BC34A', '#FF5722',
  '#795548', '#673AB7', '#3F51B5', '#009688', '#CDDC39',
];

/**
 * Pantalla de Inventario.
 * Lista todos los productos con filtro por categoría, búsqueda,
 * control de stock inline, y FAB para crear productos nuevos.
 */
export default function InventoryScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  // ── Estado de UI ──
  const [viewMode, setViewMode] = useState<'categories' | 'products' | 'extras'>('products');
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Clear search when switching tabs
  const handleViewModeChange = useCallback((val: 'categories' | 'products' | 'extras') => {
    setViewMode(val);
    setSearchQuery('');
    if (val !== 'products') {
      setSelectedCategoryId(null);
    }
  }, []);
  
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const [showModifierForm, setShowModifierForm] = useState(false);
  const [editingModifier, setEditingModifier] = useState<Modifier | null>(null);

  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [categoryName, setCategoryName] = useState('');
  const [categoryIcon, setCategoryIcon] = useState('tag');
  const [categoryColor, setCategoryColor] = useState('#9E9E9E');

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

  const filteredCategories = (allCategories ?? []).filter((c) => {
    if (searchQuery.trim()) {
      return c.name.toLowerCase().includes(searchQuery.toLowerCase().trim());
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

  const handleDeleteProduct = useCallback(async (product: Product) => {
    Alert.alert(
      'Eliminar producto',
      `¿Eliminar "${product.name}"? Esta acción no se puede deshacer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              // Delete image file if exists
              if (product.imageUri) {
                try {
                  const imgFile = new File(product.imageUri);
                  if (imgFile.exists) {
                    imgFile.delete();
                  }
                } catch {
                  // File may already be gone
                }
              }
              // Delete product-modifier links
              await db.delete(productModifiers).where(eq(productModifiers.productId, product.id));
              // Delete product
              await db.delete(products).where(eq(products.id, product.id));
              setSnackbar({ visible: true, message: `🗑️ "${product.name}" eliminado` });
            } catch (error) {
              console.error('[Inventory] Error al eliminar producto:', error);
              setSnackbar({ visible: true, message: 'Error al eliminar el producto' });
            }
          },
        },
      ]
    );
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

  // ── Category handlers ──
  const handleOpenCategoryForm = useCallback((category?: Category) => {
    if (category) {
      setEditingCategory(category);
      setCategoryName(category.name);
      setCategoryIcon(category.icon || 'tag');
      setCategoryColor(category.color || '#9E9E9E');
    } else {
      setEditingCategory(null);
      setCategoryName('');
      setCategoryIcon('tag');
      setCategoryColor('#9E9E9E');
    }
    setShowCategoryForm(true);
  }, []);

  const handleSaveCategory = useCallback(async () => {
    if (!categoryName.trim()) {
      setSnackbar({ visible: true, message: 'El nombre es obligatorio' });
      return;
    }
    try {
      if (editingCategory) {
        await db
          .update(categories)
          .set({
            name: categoryName.trim(),
            icon: categoryIcon,
            color: categoryColor,
          })
          .where(eq(categories.id, editingCategory.id));
        setSnackbar({ visible: true, message: `✅ Categoría "${categoryName}" actualizada` });
      } else {
        await db.insert(categories).values({
          name: categoryName.trim(),
          icon: categoryIcon,
          color: categoryColor,
        });
        setSnackbar({ visible: true, message: `✅ Categoría "${categoryName}" creada` });
      }
      setShowCategoryForm(false);
      setEditingCategory(null);
    } catch (error) {
      console.error('[Inventory] Error al guardar categoría:', error);
      setSnackbar({ visible: true, message: 'Error al guardar la categoría' });
    }
  }, [categoryName, categoryIcon, categoryColor, editingCategory]);

  const handleDeleteCategory = useCallback(async (category: Category) => {
    Alert.alert(
      'Eliminar categoría',
      `¿Eliminar "${category.name}"? Los productos asociados no se eliminarán, pero quedarán sin categoría.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              await db.delete(categories).where(eq(categories.id, category.id));
              setSnackbar({ visible: true, message: `🗑️ "${category.name}" eliminada` });
            } catch (error) {
              console.error('[Inventory] Error al eliminar categoría:', error);
              setSnackbar({ visible: true, message: 'Error al eliminar la categoría' });
            }
          },
        },
      ]
    );
  }, []);

  // ── Render del item de la lista ──
  const renderProduct = useCallback(
    ({ item }: { item: Product }) => (
      <ProductCard
        product={item}
        category={categoryMap[item.categoryId]}
        onEdit={handleEditProduct}
        onDelete={handleDeleteProduct}
        onAdjustStock={handleAdjustStock}
      />
    ),
    [categoryMap, handleEditProduct, handleDeleteProduct, handleAdjustStock]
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

  const renderCategory = useCallback(
    ({ item }: { item: Category }) => {
      const productCount = (allProducts ?? []).filter((p) => p.categoryId === item.id).length;
      return (
        <Surface style={styles.categoryCard} elevation={1}>
          <List.Item
            title={item.name}
            titleStyle={{ fontWeight: '700' }}
            description={`${productCount} producto${productCount !== 1 ? 's' : ''}`}
            left={(props) => (
              <View style={[styles.categoryIconContainer, { backgroundColor: item.color || theme.colors.primaryContainer }]}>
                <MaterialCommunityIcons
                  name={item.icon as any || 'tag'}
                  size={24}
                  color={theme.colors.onPrimaryContainer}
                />
              </View>
            )}
            right={(props) => (
              <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 4 }}>
                <IconButton
                  icon="pencil"
                  size={20}
                  onPress={() => handleOpenCategoryForm(item)}
                />
                <IconButton
                  icon="delete-outline"
                  size={20}
                  iconColor={theme.colors.error}
                  onPress={() => handleDeleteCategory(item)}
                />
              </View>
            )}
            onPress={() => handleOpenCategoryForm(item)}
          />
        </Surface>
      );
    },
    [allProducts, theme, handleOpenCategoryForm, handleDeleteCategory]
  );

  // ── Category form modal ──
  const renderCategoryFormModal = () => (
    <Modal
      visible={showCategoryForm}
      transparent
      animationType="fade"
      onRequestClose={() => {
        setShowCategoryForm(false);
        setEditingCategory(null);
      }}
    >
      <Pressable
        style={styles.modalOverlay}
        onPress={() => {
          setShowCategoryForm(false);
          setEditingCategory(null);
        }}
      >
        <Pressable
          style={[styles.modalContent, { backgroundColor: theme.colors.surface }]}
          onPress={() => {}}
        >
          <Text variant="titleLarge" style={{ fontWeight: '700', marginBottom: 16 }}>
            {editingCategory ? 'Editar Categoría' : 'Nueva Categoría'}
          </Text>

          <TextInput
            label="Nombre"
            value={categoryName}
            onChangeText={setCategoryName}
            mode="outlined"
            style={{ marginBottom: 16 }}
            autoFocus
          />

          <Text variant="labelLarge" style={{ marginBottom: 8 }}>Icono</Text>
          <View style={styles.iconGrid}>
            {ICON_OPTIONS.map((icon) => (
              <Pressable
                key={icon}
                style={[
                  styles.iconOption,
                  categoryIcon === icon && {
                    backgroundColor: theme.colors.primaryContainer,
                    borderColor: theme.colors.primary,
                    borderWidth: 2,
                  },
                ]}
                onPress={() => setCategoryIcon(icon)}
              >
                <MaterialCommunityIcons
                  name={icon as any}
                  size={24}
                  color={categoryIcon === icon ? theme.colors.primary : theme.colors.onSurfaceVariant}
                />
              </Pressable>
            ))}
          </View>

          <Divider style={{ marginVertical: 16 }} />

          <Text variant="labelLarge" style={{ marginBottom: 8 }}>Color</Text>
          <View style={styles.colorGrid}>
            {COLOR_OPTIONS.map((color) => (
              <Pressable
                key={color}
                style={[
                  styles.colorOption,
                  { backgroundColor: color },
                  categoryColor === color && styles.colorOptionSelected,
                ]}
                onPress={() => setCategoryColor(color)}
              >
                {categoryColor === color && (
                  <MaterialCommunityIcons name="check" size={18} color="#fff" />
                )}
              </Pressable>
            ))}
          </View>

          <View style={styles.modalActions}>
            <Button
              mode="outlined"
              onPress={() => {
                setShowCategoryForm(false);
                setEditingCategory(null);
              }}
              style={{ marginRight: 8 }}
            >
              Cancelar
            </Button>
            <Button mode="contained" onPress={handleSaveCategory}>
              Guardar
            </Button>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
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

      {/* Contenido principal según la vista */}
      {viewMode === 'categories' ? (
        <FlatList
          data={filteredCategories}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderCategory}
          style={styles.listFlex}
          contentContainerStyle={[
            styles.listContent,
            { paddingHorizontal: 16 },
            filteredCategories.length === 0 && styles.emptyList,
          ]}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <View style={[styles.listHeader, { backgroundColor: theme.colors.surface }]}>
              <View style={styles.searchContainer}>
                <SegmentedButtons
                  value={viewMode}
                  onValueChange={handleViewModeChange}
                  buttons={[
                    { value: 'categories', label: 'Categorías', icon: 'tag-multiple' },
                    { value: 'products', label: 'Productos', icon: 'food' },
                    { value: 'extras', label: 'Extras', icon: 'puzzle-plus' },
                  ]}
                  style={{ marginBottom: 8 }}
                />
                <Searchbar
                  placeholder="Buscar categoría..."
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  style={[styles.searchbar, { backgroundColor: theme.colors.surfaceVariant }]}
                  inputStyle={{ fontSize: 14 }}
                  elevation={0}
                />
              </View>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={{ fontSize: 48 }}>🏷️</Text>
              <Text variant="titleMedium" style={{ color: theme.colors.onSurfaceVariant, marginTop: 12 }}>
                {searchQuery ? 'No se encontraron categorías' : 'No hay categorías aún'}
              </Text>
            </View>
          }
        />
      ) : viewMode === 'products' ? (
        <FlatList
          data={filteredProducts}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderProduct}
          style={styles.listFlex}
          contentContainerStyle={[
            styles.listContent,
            filteredProducts.length === 0 && styles.emptyList,
          ]}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <View style={[styles.listHeader, { backgroundColor: theme.colors.surface }]}>
              <View style={styles.searchContainer}>
                <SegmentedButtons
                  value={viewMode}
                  onValueChange={handleViewModeChange}
                  buttons={[
                    { value: 'categories', label: 'Categorías', icon: 'tag-multiple' },
                    { value: 'products', label: 'Productos', icon: 'food' },
                    { value: 'extras', label: 'Extras', icon: 'puzzle-plus' },
                  ]}
                  style={{ marginBottom: 8 }}
                />
                <Searchbar
                  placeholder="Buscar producto..."
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  style={[styles.searchbar, { backgroundColor: theme.colors.surfaceVariant }]}
                  inputStyle={{ fontSize: 14 }}
                  elevation={0}
                />
              </View>
              <CategoryFilterBar
                categories={allCategories ?? []}
                selectedCategoryId={selectedCategoryId}
                onSelectCategory={setSelectedCategoryId}
              />
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={{ fontSize: 48 }}>📦</Text>
              <Text variant="titleMedium" style={{ color: theme.colors.onSurfaceVariant, marginTop: 12 }}>
                {searchQuery ? 'No se encontraron productos' : 'No hay productos aún'}
              </Text>
            </View>
          }
        />
      ) : (
        <FlatList
          data={filteredModifiers}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderModifier}
          style={styles.listFlex}
          contentContainerStyle={[
            styles.listContent,
            { paddingHorizontal: 16 },
            filteredModifiers.length === 0 && styles.emptyList,
          ]}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <View style={[styles.listHeader, { backgroundColor: theme.colors.surface }]}>
              <View style={styles.searchContainer}>
                <SegmentedButtons
                  value={viewMode}
                  onValueChange={handleViewModeChange}
                  buttons={[
                    { value: 'categories', label: 'Categorías', icon: 'tag-multiple' },
                    { value: 'products', label: 'Productos', icon: 'food' },
                    { value: 'extras', label: 'Extras', icon: 'puzzle-plus' },
                  ]}
                  style={{ marginBottom: 8 }}
                />
                <Searchbar
                  placeholder="Buscar extra..."
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  style={[styles.searchbar, { backgroundColor: theme.colors.surfaceVariant }]}
                  inputStyle={{ fontSize: 14 }}
                  elevation={0}
                />
              </View>
            </View>
          }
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
        label={
          viewMode === 'categories'
            ? 'Nueva Categoría'
            : viewMode === 'products'
            ? 'Nuevo Producto'
            : 'Nuevo Extra'
        }
        style={[
          styles.fab,
          {
            backgroundColor: theme.colors.primaryContainer,
            bottom: 16 + insets.bottom,
          },
        ]}
        color={theme.colors.onPrimaryContainer}
        onPress={
          viewMode === 'categories'
            ? () => handleOpenCategoryForm()
            : viewMode === 'products'
            ? handleCreateProduct
            : handleCreateModifier
        }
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

      {/* Modal de formulario Categoría */}
      {renderCategoryFormModal()}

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
  listHeader: {
    // Wrapper for search + category filter inside ListHeaderComponent
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  searchbar: {
    borderRadius: 28,
  },
  listFlex: {
    flex: 1,
  },
  listContent: {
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
  categoryCard: {
    borderRadius: 12,
    marginBottom: 8,
    overflow: 'hidden',
  },
  categoryIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalContent: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 16,
    padding: 20,
    maxHeight: '80%',
  },
  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  iconOption: {
    width: 44,
    height: 44,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.04)',
  },
  colorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  colorOption: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  colorOptionSelected: {
    borderWidth: 3,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 16,
  },
});
