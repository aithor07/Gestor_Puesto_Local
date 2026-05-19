import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text, useTheme, Surface } from 'react-native-paper';

type RevenueChartProps = {
  data: { date: string; revenue: number }[];
};

/**
 * Mini gráfica de barras de ingresos por día.
 * Implementación pura con Views, sin dependencias de librerías de gráficos.
 */
export function RevenueChart({ data }: RevenueChartProps) {
  const theme = useTheme();

  if (data.length === 0) return null;

  const maxRevenue = Math.max(...data.map((d) => d.revenue), 1);

  return (
    <Surface style={[styles.container, { backgroundColor: theme.colors.surface }]} elevation={1}>
      <Text
        variant="titleMedium"
        style={[styles.title, { color: theme.colors.onSurface }]}
      >
        📊 Ingresos por día
      </Text>

      <View style={styles.chart}>
        {data.map((item, index) => {
          const heightPercent = (item.revenue / maxRevenue) * 100;
          return (
            <View key={index} style={styles.barColumn}>
              {/* Valor encima de la barra */}
              <Text
                variant="labelSmall"
                style={{
                  color: theme.colors.onSurfaceVariant,
                  fontSize: 9,
                  textAlign: 'center',
                }}
                numberOfLines={1}
              >
                {item.revenue.toFixed(0)}€
              </Text>

              {/* Barra */}
              <View style={styles.barContainer}>
                <View
                  style={[
                    styles.bar,
                    {
                      height: `${Math.max(heightPercent, 4)}%`,
                      backgroundColor: theme.colors.primary,
                      borderRadius: 6,
                    },
                  ]}
                />
              </View>

              {/* Etiqueta de fecha */}
              <Text
                variant="labelSmall"
                style={{
                  color: theme.colors.onSurfaceVariant,
                  fontSize: 9,
                  textAlign: 'center',
                }}
                numberOfLines={1}
              >
                {item.date}
              </Text>
            </View>
          );
        })}
      </View>
    </Surface>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
    padding: 16,
  },
  title: {
    fontWeight: '700',
    marginBottom: 12,
  },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 140,
    gap: 4,
  },
  barColumn: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  barContainer: {
    flex: 1,
    width: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  bar: {
    width: '70%',
    minHeight: 4,
  },
});
