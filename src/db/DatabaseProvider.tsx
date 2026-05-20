import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import migrations from '../../drizzle/migrations';
import { db } from './client';
import { seedDatabase } from './seed';

type DatabaseProviderProps = {
  children: React.ReactNode;
};

/**
 * Componente Provider que:
 * 1. Ejecuta las migraciones de Drizzle al arrancar la app.
 * 2. Muestra un loading spinner mientras la BD se inicializa.
 * 3. Muestra un error si algo falla.
 *
 * Envolver la app con este provider para garantizar que la BD
 * está lista antes de renderizar cualquier pantalla.
 */
export function DatabaseProvider({ children }: DatabaseProviderProps) {
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function initDatabase() {
      try {
        console.log('[DB] Ejecutando migraciones...');
        await migrate(db, migrations);
        console.log('[DB] ✅ Base de datos lista.');

        console.log('[DB] Ejecutando seed...');
        await seedDatabase();
        console.log('[DB] ✅ Seed completado.');

        setIsReady(true);
      } catch (err) {
        console.error('[DB] ❌ Error al inicializar la BD:', err);
        setError(
          err instanceof Error ? err.message : 'Error desconocido al inicializar la base de datos'
        );
      }
    }

    initDatabase();
  }, []);

  if (error) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorTitle}>Error de Base de Datos</Text>
        <Text style={styles.errorMessage}>{error}</Text>
      </View>
    );
  }

  if (!isReady) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#F4A261" />
        <Text style={styles.loadingText}>Cargando...</Text>
      </View>
    );
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1A1A2E',
    padding: 24,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#E0E0E0',
    fontWeight: '500',
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#EF5350',
    marginBottom: 12,
  },
  errorMessage: {
    fontSize: 14,
    color: '#BDBDBD',
    textAlign: 'center',
    lineHeight: 20,
  },
});
