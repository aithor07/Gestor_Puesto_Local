import React from 'react';
import { View, StyleSheet, ScrollView, Linking, useWindowDimensions } from 'react-native';
import { Appbar, Text, useTheme, Surface, Divider, Button } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export default function AboutScreen() {
  const theme = useTheme();
  const { height } = useWindowDimensions();

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Appbar.Header style={{ backgroundColor: theme.colors.surface }} elevated>
        <Appbar.Content title="Información" titleStyle={{ fontWeight: '700' }} />
      </Appbar.Header>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.content, { minHeight: height - 180 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.logoSection}>
          <MaterialCommunityIcons
            name="information-outline"
            size={64}
            color={theme.colors.primary}
          />
          <Text
            variant="headlineMedium"
            style={{ color: theme.colors.onSurface, fontWeight: '800', marginTop: 12 }}
          >
            Puesto Luna
          </Text>
          <Text
            variant="titleMedium"
            style={{ color: theme.colors.onSurfaceVariant, marginTop: 4 }}
          >
            v1.0.0
          </Text>
        </View>

        <Divider style={{ marginVertical: 24 }} />

        <Surface style={[styles.card, { backgroundColor: theme.colors.surface }]} elevation={1}>
          <View style={styles.cardRow}>
            <MaterialCommunityIcons
              name="account"
              size={22}
              color={theme.colors.primary}
            />
            <View style={styles.cardText}>
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                Creado por
              </Text>
              <Text variant="bodyLarge" style={{ color: theme.colors.onSurface, fontWeight: '600' }}>
                Aithor Alonso Santana
              </Text>
            </View>
          </View>
        </Surface>

        <Surface style={[styles.card, { backgroundColor: theme.colors.surface }]} elevation={1}>
          <View style={styles.cardRow}>
            <MaterialCommunityIcons
              name="alert-circle-outline"
              size={22}
              color={theme.colors.error}
            />
            <View style={styles.cardText}>
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                Incidencias
              </Text>
              <Text variant="bodyMedium" style={{ color: theme.colors.onSurface }}>
                Si encuentra alguna incidencia, o tiene alguna sugerencia de mejora, comuníquela vía WhatsApp:
              </Text>
            </View>
          </View>
          <Button
            mode="contained-tonal"
            icon="whatsapp"
            onPress={() => Linking.openURL('https://wa.me/34619179480')}
            style={styles.whatsappButton}
            labelStyle={{ fontWeight: '600' }}
          >
            +34 619 179 480
          </Button>
        </Surface>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoSection: {
    alignItems: 'center',
  },
  card: {
    width: '100%',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
  },
  cardRow: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'flex-start',
  },
  cardText: {
    flex: 1,
    gap: 2,
  },
  whatsappButton: {
    marginTop: 14,
    borderRadius: 12,
    alignSelf: 'stretch',
  },
});
