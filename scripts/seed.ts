import { db } from '@/src/db/client';
import { categories, products, modifiers as modifiersTable, productModifiers, sales } from '@/src/db/schema';
import { eq } from 'drizzle-orm';

/**
 * Limpia todas las tablas y las repuebla con datos de ejemplo.
 * Útil para desarrollo y testing.
 */
export async function seedDatabase() {
  try {
    console.log('[SEED] Limpiando base de datos...');

    // Borrar en orden inverso a las dependencias
    await db.delete(sales);
    await db.delete(productModifiers);
    await db.delete(products);
    await db.delete(modifiersTable);
    await db.delete(categories);

    console.log('[SEED] Insertando categorías...');

    // ── Categorías ──
    await db.insert(categories).values([
      { name: 'Crepes', icon: 'food', color: '#FF9800' },
      { name: 'Helados', icon: 'ice-cream', color: '#E91E63' },
      { name: 'Batidos', icon: 'blender', color: '#9C27B0' },
      { name: 'Bebidas', icon: 'cup-water', color: '#2196F3' },
    ]);

    console.log('[SEED] Insertando extras (modifiers)...');

    // ── Extras / Modificadores ──
    await db.insert(modifiersTable).values([
      // Salsas
      { name: 'Chocolate blanco', price: 1.00, group: 'Salsa' },
      { name: 'Chocolate negro', price: 1.00, group: 'Salsa' },
      { name: 'Miel', price: 0.80, group: 'Salsa' },
      { name: 'Caramelo', price: 0.80, group: 'Salsa' },
      { name: 'Nutella', price: 1.20, group: 'Salsa' },
      // Toppings
      { name: 'Fresas', price: 0.50, group: 'Topping' },
      { name: 'Kiwi', price: 0.50, group: 'Topping' },
      { name: 'Plátano', price: 0.50, group: 'Topping' },
      { name: 'Nata', price: 0.70, group: 'Topping' },
      { name: 'Galleta', price: 0.60, group: 'Topping' },
      // Extras
      { name: 'Extra de queso', price: 0.90, group: 'Extra' },
      { name: 'Sin gluten', price: 1.50, group: 'Extra' },
    ]);

    console.log('[SEED] Insertando productos...');

    // ── Productos ──
    const crepeCategory = (await db.select().from(categories).where(eq(categories.name, 'Crepes')))[0];
    const heladoCategory = (await db.select().from(categories).where(eq(categories.name, 'Helados')))[0];
    const batidoCategory = (await db.select().from(categories).where(eq(categories.name, 'Batidos')))[0];
    const bebidaCategory = (await db.select().from(categories).where(eq(categories.name, 'Bebidas')))[0];

    await db.insert(products).values([
      // Crepes - personalizables
      { name: 'Crepe de Nutella', basePrice: 4.50, stock: 50, categoryId: crepeCategory.id, isCustomizable: true },
      { name: 'Crepe de Azúcar', basePrice: 3.50, stock: 50, categoryId: crepeCategory.id, isCustomizable: true },
      { name: 'Crepe Mixta', basePrice: 5.00, stock: 50, categoryId: crepeCategory.id, isCustomizable: true },
      { name: 'Crepe Salada Jamón/Queso', basePrice: 5.50, stock: 50, categoryId: crepeCategory.id, isCustomizable: true },
      // Helados - personalizables
      { name: 'Helado Vainilla', basePrice: 3.00, stock: 30, categoryId: heladoCategory.id, isCustomizable: true },
      { name: 'Helado Chocolate', basePrice: 3.00, stock: 30, categoryId: heladoCategory.id, isCustomizable: true },
      { name: 'Helado Fresa', basePrice: 3.00, stock: 30, categoryId: heladoCategory.id, isCustomizable: true },
      // Batidos - personalizables
      { name: 'Batido de Fresa', basePrice: 4.00, stock: 25, categoryId: batidoCategory.id, isCustomizable: true },
      { name: 'Batido de Plátano', basePrice: 4.00, stock: 25, categoryId: batidoCategory.id, isCustomizable: true },
      // Bebidas - NO personalizables
      { name: 'Agua', basePrice: 1.50, stock: 100, categoryId: bebidaCategory.id, isCustomizable: false },
      { name: 'Refresco', basePrice: 2.00, stock: 80, categoryId: bebidaCategory.id, isCustomizable: false },
      { name: 'Zumo Natural', basePrice: 2.50, stock: 40, categoryId: bebidaCategory.id, isCustomizable: false },
    ]);

    console.log('[SEED] Vinculando productos con extras...');

    // ── Vincular productos con extras (tabla puente) ──
    const allProducts = await db.select().from(products);
    const allModifiers = await db.select().from(modifiersTable);

    const vinculations: { productId: number; modifierId: number }[] = [];

    for (const product of allProducts) {
      if (product.isCustomizable) {
        // Los productos personalizables tienen TODOS los extras disponibles
        for (const mod of allModifiers) {
          vinculations.push({ productId: product.id, modifierId: mod.id });
        }
      }
    }

    if (vinculations.length > 0) {
      await db.insert(productModifiers).values(vinculations);
    }

    console.log(`[SEED] ✅ Base de datos repoblada correctamente.`);
    console.log(`  - Categorías: ${(await db.select().from(categories)).length}`);
    console.log(`  - Productos: ${(await db.select().from(products)).length}`);
    console.log(`  - Extras: ${(await db.select().from(modifiersTable)).length}`);
    console.log(`  - Vinculaciones: ${(await db.select().from(productModifiers)).length}`);
  } catch (error) {
    console.error('[SEED] Error al repoblar la base de datos:', error);
    throw error;
  }
}
