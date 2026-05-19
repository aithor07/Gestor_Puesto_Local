import React from 'react';
import { StyleSheet, ScrollView, Pressable, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import { Image } from 'expo-image';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { Product } from '@/src/db/schema';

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
        {favorites.map((product) => (
          <Pressable
            key={product.id}
            onPress={() => onPress(product)}
            style={({ pressed }) => [
              styles.keyButton,
              {
                backgroundColor: pressed
                  ? theme.colors.primaryContainer
                  : theme.colors.surface,
                borderColor: theme.colors.primary,
                borderWidth: pressed ? 2.5 : 1.5,
                transform: [{ scale: pressed ? 0.95 : 1 }],
              },
            ]}
          >
            {product.imageUri ? (
              <Image
                source={{ uri: product.imageUri }}
                style={styles.image}
                contentFit="cover"
                transition={100}
              />
            ) : (
              <View style={[styles.imagePlaceholder]}>
                <Text style={{ fontSize: 24 }}>⚡</Text>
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
          </Pressable>
        ))}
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
    width: 90,
    borderRadius: 12,
    overflow: 'hidden',
    alignItems: 'center',
    padding: 6,
    gap: 4,
    minHeight: 110,
    justifyContent: 'center',
  },
  image: {
    width: 56,
    height: 56,
    borderRadius: 8,
  },
  imagePlaceholder: {
    width: 56,
    height: 56,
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
});
