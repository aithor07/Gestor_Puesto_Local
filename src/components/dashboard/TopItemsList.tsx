import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text, useTheme, Surface } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';

type TopItem = {
  name: string;
  count: number;
  revenue: number;
};

type TopItemsListProps = {
  title: string;
  icon: string;
  items: TopItem[];
  emptyMessage?: string;
};

/**
 * Lista de top items (productos o modificadores) para el dashboard.
 * Muestra un ranking con posición, nombre, unidades vendidas e ingresos.
 */
export function TopItemsList({
  title,
  icon,
  items,
  emptyMessage = 'Sin datos en este período',
}: TopItemsListProps) {
  const theme = useTheme();

  // Colores de medalla para el top 3
  const medalColors = ['#FFD700', '#C0C0C0', '#CD7F32']; // Oro, Plata, Bronce

  return (
    <Surface style={[styles.container, { backgroundColor: theme.colors.surface }]} elevation={1}>
      {/* Header */}
      <View style={styles.header}>
        <MaterialCommunityIcons
          name={icon as any}
          size={20}
          color={theme.colors.primary}
        />
        <Text
          variant="titleMedium"
          style={{ color: theme.colors.onSurface, fontWeight: '700' }}
        >
          {title}
        </Text>
      </View>

      {/* Lista */}
      {items.length === 0 ? (
        <View style={styles.emptyState}>
          <Text
            variant="bodyMedium"
            style={{ color: theme.colors.onSurfaceVariant }}
          >
            {emptyMessage}
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {items.map((item, index) => {
            const isTopThree = index < 3;
            return (
              <View
                key={index}
                style={[
                  styles.row,
                  {
                    borderBottomColor: theme.colors.outlineVariant,
                    borderBottomWidth: index < items.length - 1 ? 0.5 : 0,
                  },
                ]}
              >
                {/* Posición */}
                <View
                  style={[
                    styles.rank,
                    {
                      backgroundColor: isTopThree
                        ? medalColors[index] + '25'
                        : theme.colors.surfaceVariant,
                    },
                  ]}
                >
                  {isTopThree ? (
                    <MaterialCommunityIcons
                      name="medal"
                      size={16}
                      color={medalColors[index]}
                    />
                  ) : (
                    <Text
                      variant="labelMedium"
                      style={{
                        color: theme.colors.onSurfaceVariant,
                        fontWeight: '700',
                      }}
                    >
                      {index + 1}
                    </Text>
                  )}
                </View>

                {/* Info */}
                <View style={styles.itemInfo}>
                  <Text
                    variant="bodyLarge"
                    style={{
                      color: theme.colors.onSurface,
                      fontWeight: isTopThree ? '700' : '500',
                    }}
                    numberOfLines={1}
                  >
                    {item.name}
                  </Text>
                  <Text
                    variant="bodySmall"
                    style={{ color: theme.colors.onSurfaceVariant }}
                  >
                    {item.count} {item.count === 1 ? 'unidad' : 'unidades'}
                  </Text>
                </View>

                {/* Ingresos */}
                <Text
                  variant="titleSmall"
                  style={{
                    color: theme.colors.primary,
                    fontWeight: '700',
                  }}
                >
                  {item.revenue.toFixed(2)} €
                </Text>
              </View>
            );
          })}
        </View>
      )}
    </Surface>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 16,
    paddingBottom: 12,
  },
  emptyState: {
    padding: 24,
    alignItems: 'center',
  },
  list: {
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 4,
  },
  rank: {
    width: 32,
    height: 32,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  itemInfo: {
    flex: 1,
    gap: 1,
  },
});
