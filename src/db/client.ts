import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync } from 'expo-sqlite';
import * as schema from './schema';

// Abre (o crea) la base de datos SQLite en el dispositivo
const expoDb = openDatabaseSync('puesto_luna.db', {
  enableChangeListener: true, // Permite que useLiveQuery reaccione a cambios
});

// Cliente Drizzle con el esquema inyectado para queries con relaciones
export const db = drizzle(expoDb, { schema });
