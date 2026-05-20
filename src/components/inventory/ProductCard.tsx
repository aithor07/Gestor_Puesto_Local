import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Card, Text, IconButton, useTheme, Badge } from 'react-native-paper';
import { Image } from 'expo-image';
import type { Product, Category } from '@/src/db/schema';

type ProductCardProps = {
  product: Product;
  category?: Category;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
  onAdjustStock: (productId: number, delta: number) => void;
};

/**
 * Tarjeta de producto para la lista de inventario.
 * Muestra imagen, nombre, precio, categoría, stock y controles de ±.
 */
export function ProductCard({
  product,
  category,
  onEdit,
  onDelete,
  onAdjustStock,
}: ProductCardProps) {
  const theme = useTheme();
  const isOutOfStock = product.stock <= 0;

  return (
    <Card
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.surface,
          opacity: isOutOfStock ? 0.7 : 1,
        },
      ]}
      onPress={() => onEdit(product)}
      mode="elevated"
    >
      <View style={styles.row}>
        {/* Imagen del producto */}
        <View style={styles.imageContainer}>
          {product.imageUri ? (
            <Image
              source={{ uri: product.imageUri }}
              style={styles.image}
              contentFit="cover"
              transition={200}
            />
          ) : (
            <View
              style={[
                styles.imagePlaceholder,
                { backgroundColor: theme.colors.surfaceVariant },
              ]}
            >
              <Text
                style={{ fontSize: 32, color: theme.colors.onSurfaceVariant }}
              >
                🍽️
              </Text>
            </View>
          )}
          {isOutOfStock && (
            <View style={styles.outOfStockOverlay}>
              <Badge
                size={24}
                style={[styles.outOfStockBadge, { backgroundColor: theme.colors.error }]}
              >
                Agotado
              </Badge>
            </View>
          )}
        </View>

        {/* Información del producto */}
        <View style={styles.info}>
          <View style={styles.nameRow}>
            <Text
              variant="titleMedium"
              style={[styles.name, { color: theme.colors.onSurface }]}
              numberOfLines={1}
            >
              {product.name}
            </Text>
            {product.isCustomizable && (
              <Badge
                size={20}
                style={{ backgroundColor: theme.colors.tertiaryContainer }}
              >
                ✨
              </Badge>
            )}
          </View>

          {/* Categoría */}
          {category && (
            <View style={styles.categoryRow}>
              <View
                style={[
                  styles.categoryDot,
                  { backgroundColor: category.color || theme.colors.primary },
                ]}
              />
              <Text
                variant="bodySmall"
                style={{ color: theme.colors.onSurfaceVariant }}
              >
                {category.name}
              </Text>
            </View>
          )}

          {/* Precio */}
          <Text
            variant="titleLarge"
            style={[styles.price, { color: theme.colors.primary }]}
          >
            {product.basePrice.toFixed(2)} €
          </Text>
        </View>

        {/* Control de stock */}
        <View style={styles.stockControl}>
          <Text
            variant="labelMedium"
            style={{ color: theme.colors.onSurfaceVariant, textAlign: 'center' }}
          >
            Stock
          </Text>
          <View style={styles.stockButtons}>
            <IconButton
              icon="minus-circle-outline"
              size={24}
              iconColor={
                product.stock <= 0 ? theme.colors.surfaceDisabled : theme.colors.error
              }
              onPress={() => onAdjustStock(product.id, -1)}
              disabled={product.stock <= 0}
              style={styles.stockButton}
            />
            <Text
              variant="headlineSmall"
              style={[
                styles.stockNumber,
                {
                  color: isOutOfStock
                    ? theme.colors.error
                    : theme.colors.onSurface,
                },
              ]}
            >
              {product.stock}
            </Text>
            <IconButton
              icon="plus-circle-outline"
              size={24}
              iconColor={theme.colors.primary}
              onPress={() => onAdjustStock(product.id, 1)}
              style={styles.stockButton}
            />
          </View>
        </View>

        {/* Delete button */}
        <IconButton
          icon="delete-outline"
          size={24}
          iconColor={theme.colors.error}
          onPress={() => onDelete(product)}
          style={styles.deleteButton}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginVertical: 4,
    borderRadius: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 12,
  },
  imageContainer: {
    position: 'relative',
    width: 72,
    height: 72,
    borderRadius: 10,
    overflow: 'hidden',
  },
  image: {
    width: 72,
    height: 72,
    borderRadius: 10,
  },
  imagePlaceholder: {
    width: 72,
    height: 72,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  outOfStockOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderRadius: 10,
  },
  outOfStockBadge: {
    fontSize: 9,
    fontWeight: 'bold',
    paddingHorizontal: 4,
  },
  info: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  name: {
    fontWeight: '700',
    flexShrink: 1,
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  categoryDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  price: {
    fontWeight: '800',
    marginTop: 2,
  },
  stockControl: {
    alignItems: 'center',
    minWidth: 80,
  },
  stockButtons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stockButton: {
    margin: 0,
  },
  stockNumber: {
    fontWeight: '700',
    minWidth: 32,
    textAlign: 'center',
  },
  deleteButton: {
    margin: 0,
  },
});
