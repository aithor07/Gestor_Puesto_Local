import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Chip, useTheme } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { Category } from '@/src/db/schema';

type CategoryFilterBarProps = {
  categories: Category[];
  selectedCategoryId: number | null;
  onSelectCategory: (categoryId: number | null) => void;
};

/**
 * Barra horizontal con chips de categorías para filtrar productos.
 * Incluye un chip "Todos" al inicio.
 */
export function CategoryFilterBar({
  categories,
  selectedCategoryId,
  onSelectCategory,
}: CategoryFilterBarProps) {
  const theme = useTheme();

  return (
    <View style={[styles.wrapper, { backgroundColor: theme.colors.surface }]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.container}
      >
        {/* Chip "Todos" */}
        <Chip
          mode={selectedCategoryId === null ? 'flat' : 'outlined'}
          selected={selectedCategoryId === null}
          onPress={() => onSelectCategory(null)}
          icon="view-grid"
          style={[
            styles.chip,
            selectedCategoryId === null && {
              backgroundColor: theme.colors.primaryContainer,
            },
          ]}
          textStyle={
            selectedCategoryId === null
              ? { color: theme.colors.onPrimaryContainer, fontWeight: '700' }
              : { color: theme.colors.onSurface }
          }
        >
          Todos
        </Chip>

        {/* Chips de categorías */}
        {categories.map((cat) => {
          const isSelected = selectedCategoryId === cat.id;
          return (
            <Chip
              key={cat.id}
              mode={isSelected ? 'flat' : 'outlined'}
              selected={isSelected}
              onPress={() => onSelectCategory(isSelected ? null : cat.id)}
              icon={({ size, color }) => (
                <MaterialCommunityIcons
                  name={(cat.icon as any) || 'tag'}
                  size={size}
                  color={isSelected ? theme.colors.onPrimaryContainer : color}
                />
              )}
              style={[
                styles.chip,
                isSelected && {
                  backgroundColor: cat.color ? `${cat.color}30` : theme.colors.primaryContainer,
                  borderColor: cat.color || theme.colors.primary,
                },
              ]}
              textStyle={
                isSelected
                  ? { color: theme.colors.onPrimaryContainer, fontWeight: '700' }
                  : { color: theme.colors.onSurface }
              }
            >
              {cat.name}
            </Chip>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.06)',
  },
  container: {
    paddingHorizontal: 16,
    gap: 8,
  },
  chip: {
    borderRadius: 20,
  },
});
