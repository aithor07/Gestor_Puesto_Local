import React from 'react';
import { StyleSheet, Pressable, View } from 'react-native';
import { Text, useTheme, Badge } from 'react-native-paper';
import { Image } from 'expo-image';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { Product } from '@/src/db/schema';
import { useResponsive } from '@/src/hooks/useResponsive';
import { useCartStore } from '@/src/store/cartStore';

type CatalogProductCardProps = {
  product: Product;
  categoryColor?: string;
  onPress: (product: Product) => void;
};

/**
 * Tarjeta compacta de producto para el catálogo del TPV.
 * Diseñada para una cuadrícula densa. Muestra imagen, nombre, precio y estado de stock.
 */
export function CatalogProductCard({
  product,
  categoryColor,
  onPress,
}: CatalogProductCardProps) {
  const theme = useTheme();
  const { isPhone, pick } = useResponsive();
  
  const qtyInCart = useCartStore((s) =>
    s.items.reduce((sum, i) => i.productId === product.id ? sum + i.quantity : sum, 0)
  );

  const isBaseOutOfStock = product.stock <= 0;
  const isMaxedOut = !isBaseOutOfStock && qtyInCart >= product.stock;
  const isOutOfStock = isBaseOutOfStock || isMaxedOut;
  const isLowStock = product.stock > 0 && product.stock <= 10;

  const borderColor = isOutOfStock
    ? '#D32F2F'
    : isLowStock
      ? '#F9A825'
      : '#4CAF50';

  return (
    <Pressable
      onPress={() => !isOutOfStock && onPress(product)}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: theme.colors.surface,
          borderColor: pressed ? theme.colors.primary : borderColor,
          borderWidth: isLowStock || isOutOfStock ? 2.5 : 1.5,
          opacity: isOutOfStock ? 0.5 : 1,
          transform: [{ scale: pressed && !isOutOfStock ? 0.96 : 1 }],
          minWidth: isPhone ? 100 : 140,
          maxWidth: isPhone ? 180 : 220,
        },
      ]}
      disabled={isOutOfStock}
    >
      {/* Imagen */}
      <View style={[styles.imageContainer, isPhone && styles.imageContainerPhone]}>
        {product.imageUri ? (
          <Image
            source={{ uri: product.imageUri }}
            style={styles.image}
            contentFit="cover"
            transition={150}
          />
        ) : (
          <View
            style={[
              styles.imagePlaceholder,
              {
                backgroundColor: categoryColor
                  ? `${categoryColor}20`
                  : theme.colors.surfaceVariant,
              },
            ]}
          >
            <Text style={{ fontSize: isPhone ? 22 : 28 }}>🍽️</Text>
          </View>
        )}

        {/* Indicadores de stock */}
        {isLowStock && (
          <View style={styles.lowStockBadge}>
            <MaterialCommunityIcons
              name="alert-circle"
              size={14}
              color="#000"
            />
            <Text style={styles.lowStockText}>{product.stock}</Text>
          </View>
        )}

        {/* Overlay agotado / límite */}
        {isOutOfStock && (
          <View style={styles.outOfStockOverlay}>
            <View style={styles.outOfStockContent}>
              <MaterialCommunityIcons 
                name={isMaxedOut ? 'alert-circle' : 'close-circle'} 
                size={28} 
                color="#FFF" 
              />
              <Text style={styles.outOfStockText}>
                {isMaxedOut ? 'Límite' : 'Agotado'}
              </Text>
            </View>
          </View>
        )}

        {/* Indicador personalizable */}
        {product.isCustomizable && !isOutOfStock && (
          <View
            style={[
              styles.customizableBadge,
              { backgroundColor: theme.colors.tertiaryContainer },
            ]}
          >
            <MaterialCommunityIcons
              name="tune-variant"
              size={12}
              color={theme.colors.onTertiaryContainer}
            />
          </View>
        )}
      </View>

      {/* Info */}
      <View style={[styles.info, isPhone && styles.infoPhone]}>
        <Text
          variant={isPhone ? 'bodySmall' : 'bodyMedium'}
          numberOfLines={2}
          style={[styles.name, { color: theme.colors.onSurface }, isPhone && styles.namePhone]}
        >
          {product.name}
        </Text>
        <Text
          variant={isPhone ? 'bodyLarge' : 'titleMedium'}
          style={[styles.price, { color: theme.colors.primary }]}
        >
          {product.basePrice.toFixed(2)} €
        </Text>
      </View>

      {/* Barra de color de categoría */}
      {categoryColor && (
        <View
          style={[styles.categoryStrip, { backgroundColor: categoryColor }]}
        />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    borderWidth: 1.5,
    overflow: 'hidden',
    flex: 1,
    margin: 3,
    minHeight: 150,
  },
  imageContainer: {
    width: '100%',
    height: 110,
    position: 'relative',
    overflow: 'hidden',
  },
  imageContainerPhone: {
    height: 80,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stockBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    fontWeight: '700',
    fontSize: 10,
  },
  lowStockBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#F9A825',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  lowStockText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#000',
  },
  outOfStockOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    zIndex: 1,
  },
  outOfStockContent: {
    alignItems: 'center',
    gap: 2,
  },
  outOfStockText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  customizableBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    borderRadius: 8,
    padding: 3,
  },
  info: {
    padding: 8,
    paddingTop: 6,
    gap: 3,
  },
  infoPhone: {
    padding: 6,
    paddingTop: 4,
    gap: 2,
  },
  name: {
    fontWeight: '600',
    lineHeight: 18,
    minHeight: 36,
  },
  namePhone: {
    lineHeight: 15,
    minHeight: 30,
  },
  price: {
    fontWeight: '800',
  },
  categoryStrip: {
    height: 3,
    width: '100%',
  },
});
