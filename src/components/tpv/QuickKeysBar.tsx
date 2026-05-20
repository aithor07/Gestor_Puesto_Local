import React from 'react';
import { StyleSheet, ScrollView, Pressable, View, useWindowDimensions } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import { Image } from 'expo-image';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { Product } from '@/src/db/schema';
import { useCartStore } from '@/src/store/cartStore';

type QuickKeysBarProps = {
  favorites: Product[];
  onPress: (product: Product) => void;
};

/**
 * Barra horizontal con los productos más vendidos para acceso rápido.
 * Se muestra encima del catálogo en la pantalla TPV.
 */
export function QuickKeysBar({ favorites, onPress }: QuickKeysBarProps) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const isPhone = width < 600;
  const buttonWidth = isPhone ? 74 : 90;
  const imageSize = isPhone ? 44 : 56;

  const items = useCartStore((s) => s.items);

  if (favorites.length === 0) return null;

  return (
    <View style={styles.container}>
      <View style={styles.labelRow}>
        <MaterialCommunityIcons
          name="star"
          size={16}
          color={theme.colors.primary}
        />
        <Text
          variant="labelLarge"
          style={{ color: theme.colors.primary, fontWeight: '700' }}
        >
          MÁS VENDIDOS
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {favorites.map((product) => {
          const qtyInCart = items
            .filter((i) => i.productId === product.id)
            .reduce((sum, i) => sum + i.quantity, 0);
            
          const isBaseOutOfStock = product.stock <= 0;
          const isMaxedOut = !isBaseOutOfStock && qtyInCart >= product.stock;
          const isOutOfStock = isBaseOutOfStock || isMaxedOut;

          return (
            <Pressable
              key={product.id}
              onPress={() => !isOutOfStock && onPress(product)}
              disabled={isOutOfStock}
              style={({ pressed }) => [
                styles.keyButton,
                {
                  width: buttonWidth,
                  minHeight: isPhone ? 90 : 110,
                  backgroundColor: pressed && !isOutOfStock
                    ? theme.colors.primaryContainer
                    : theme.colors.surface,
                  borderColor: isOutOfStock ? '#D32F2F' : theme.colors.primary,
                  borderWidth: pressed || isOutOfStock ? 2.5 : 1.5,
                  transform: [{ scale: pressed && !isOutOfStock ? 0.95 : 1 }],
                  opacity: isOutOfStock ? 0.6 : 1,
                },
              ]}
            >
            {product.imageUri ? (
              <Image
                source={{ uri: product.imageUri }}
                style={[styles.image, { width: imageSize, height: imageSize }]}
                contentFit="cover"
                transition={100}
              />
            ) : (
              <View style={[styles.imagePlaceholder, { width: imageSize, height: imageSize }]}>
                <Text style={{ fontSize: isPhone ? 18 : 24 }}>⚡</Text>
              </View>
            )}
            <Text
              variant="labelMedium"
              numberOfLines={2}
              style={[
                styles.name,
                { color: theme.colors.onSurface },
              ]}
            >
              {product.name}
            </Text>
            <Text
              variant="labelLarge"
              style={{ color: theme.colors.primary, fontWeight: '800' }}
            >
              {product.basePrice.toFixed(2)} €
            </Text>
            
            {/* Overlay agotado / límite */}
            {isOutOfStock && (
              <View style={styles.outOfStockOverlay}>
                <View style={styles.outOfStockContent}>
                  <MaterialCommunityIcons 
                    name={isMaxedOut ? 'alert-circle' : 'close-circle'} 
                    size={20} 
                    color="#FFF" 
                  />
                  <Text style={styles.outOfStockText}>
                    {isMaxedOut ? 'Límite' : 'Agotado'}
                  </Text>
                </View>
              </View>
            )}
          </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 4,
    marginBottom: 6,
  },
  scrollContent: {
    gap: 8,
    paddingRight: 8,
  },
  keyButton: {
    borderRadius: 12,
    overflow: 'hidden',
    alignItems: 'center',
    padding: 5,
    gap: 3,
    justifyContent: 'center',
  },
  image: {
    borderRadius: 8,
  },
  imagePlaceholder: {
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(139, 94, 60, 0.1)',
  },
  name: {
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 16,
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
    fontSize: 10,
    fontWeight: '700',
    marginTop: 2,
  },
});
