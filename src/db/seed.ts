import { db } from './client';
import { categories, modifiers, productModifiers, products } from './schema';
import { eq, count } from 'drizzle-orm';

/**
 * Inserta datos iniciales si la BD está vacía.
 * Se ejecuta una sola vez al primer arranque de la app.
 */
export async function seedDatabase(): Promise<void> {
  // Comprobar si ya hay categorías (si hay, ya se ejecutó el seed)
  const existing = await db.select({ total: count() }).from(categories);
  if (existing[0]?.total > 0) {
    console.log('[Seed] Base de datos ya tiene datos. Saltando seed.');
    return;
  }

  console.log('[Seed] Insertando datos iniciales...');

  // ── Categorías ──
  const [crepes] = await db
    .insert(categories)
    .values({ name: 'Crepes', icon: 'food-croissant', color: '#F4A261' })
    .returning();

  const [helados] = await db
    .insert(categories)
    .values({ name: 'Helados', icon: 'ice-cream', color: '#90CAF9' })
    .returning();

  const [batidos] = await db
    .insert(categories)
    .values({ name: 'Batidos', icon: 'blender', color: '#CE93D8' })
    .returning();

  const [extras] = await db
    .insert(categories)
    .values({ name: 'Extras', icon: 'plus-circle', color: '#A5D6A7' })
    .returning();

  // ── Modificadores (Toppings / Salsas) ──
  const modifierData = [
    { name: 'Nutella', price: 1.0, group: 'Salsa' },
    { name: 'Miel', price: 0.5, group: 'Salsa' },
    { name: 'Caramelo', price: 0.5, group: 'Salsa' },
    { name: 'Chocolate blanco', price: 1.0, group: 'Salsa' },
    { name: 'Fresas', price: 1.0, group: 'Topping' },
    { name: 'Plátano', price: 0.75, group: 'Topping' },
    { name: 'Kiwi', price: 1.0, group: 'Topping' },
    { name: 'Nata montada', price: 0.75, group: 'Topping' },
    { name: 'Oreo triturada', price: 1.0, group: 'Topping' },
    { name: 'Virutas de chocolate', price: 0.5, group: 'Topping' },
  ];

  const insertedModifiers = await db
    .insert(modifiers)
    .values(modifierData)
    .returning();

  console.log('[Seed] ✅ Datos iniciales insertados correctamente (sin productos).');
}
