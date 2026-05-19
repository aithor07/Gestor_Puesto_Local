import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text, useTheme, Surface } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';

type MetricCardProps = {
  icon: string;
  label: string;
  value: string;
  subtitle?: string;
  iconColor?: string;
  iconBackgroundColor?: string;
};

/**
 * Tarjeta de métrica individual para el dashboard.
 * Muestra un icono, un valor grande y una etiqueta.
 */
export function MetricCard({
  icon,
  label,
  value,
  subtitle,
  iconColor,
  iconBackgroundColor,
}: MetricCardProps) {
  const theme = useTheme();

  return (
    <Surface style={[styles.card, { backgroundColor: theme.colors.surface }]} elevation={1}>
      <View
        style={[
          styles.iconContainer,
          {
            backgroundColor:
              iconBackgroundColor || theme.colors.primaryContainer,
          },
        ]}
      >
        <MaterialCommunityIcons
          name={icon as any}
          size={22}
          color={iconColor || theme.colors.onPrimaryContainer}
        />
      </View>
      <Text
        variant="headlineMedium"
        style={[styles.value, { color: theme.colors.onSurface }]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Text>
      <Text
        variant="bodySmall"
        style={{ color: theme.colors.onSurfaceVariant, fontWeight: '600' }}
      >
        {label}
      </Text>
      {subtitle && (
        <Text
          variant="labelSmall"
          style={{ color: theme.colors.outline, marginTop: 2 }}
        >
          {subtitle}
        </Text>
      )}
    </Surface>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: 16,
    padding: 16,
    gap: 6,
    minWidth: 140,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  value: {
    fontWeight: '800',
    letterSpacing: -0.5,
  },
});
