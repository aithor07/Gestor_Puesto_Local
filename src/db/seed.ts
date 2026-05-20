import { db } from './client';
import { categories, products, modifiers as modifiersTable, productModifiers, sales } from './schema';
import { eq, count } from 'drizzle-orm';

/**
 * Inserta categorías, productos y extras iniciales si la BD está vacía.
 * Se ejecuta una sola vez al primer arranque de la app.
 */
export async function seedDatabase(): Promise<void> {
  // Comprobar si ya hay categorías (si hay, ya se ejecutó el seed)
  const existing = await db.select({ total: count() }).from(categories);
  if (existing[0]?.total > 0) {
    return;
  }

  console.log('[Seed] Insertando categorías iniciales...');

  await db.insert(categories).values([
    { name: 'Crepes', icon: 'food', color: '#FF9800' },
    { name: 'Helados', icon: 'ice-cream', color: '#E91E63' },
    { name: 'Batidos', icon: 'blender', color: '#9C27B0' },
    { name: 'Bebidas', icon: 'cup-water', color: '#2196F3' },
    { name: 'Sandwiches', icon: 'bread-slice', color: '#4CAF50' },
    { name: 'Otros', icon: 'dots-horizontal', color: '#607D8B' },
  ]);

  console.log('[Seed] Insertando extras (modifiers)...');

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

  console.log('[Seed] Insertando productos...');

  const crepeCategory = (await db.select().from(categories).where(eq(categories.name, 'Crepes')))[0];
  const heladoCategory = (await db.select().from(categories).where(eq(categories.name, 'Helados')))[0];
  const batidoCategory = (await db.select().from(categories).where(eq(categories.name, 'Batidos')))[0];
  const bebidaCategory = (await db.select().from(categories).where(eq(categories.name, 'Bebidas')))[0];
  const sandwichCategory = (await db.select().from(categories).where(eq(categories.name, 'Sandwiches')))[0];
  const otrosCategory = (await db.select().from(categories).where(eq(categories.name, 'Otros')))[0];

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
    // Sandwiches - personalizables
    { name: 'Sandwich Mixto', basePrice: 3.50, stock: 30, categoryId: sandwichCategory.id, isCustomizable: true },
    { name: 'Sandwich Vegetal', basePrice: 4.00, stock: 25, categoryId: sandwichCategory.id, isCustomizable: true },
    { name: 'Sandwich Pollo', basePrice: 4.50, stock: 20, categoryId: sandwichCategory.id, isCustomizable: true },
    // Otros - personalizables
    { name: 'Tostada', basePrice: 2.50, stock: 40, categoryId: otrosCategory.id, isCustomizable: true },
    { name: 'Bocadillo', basePrice: 3.50, stock: 30, categoryId: otrosCategory.id, isCustomizable: true },
  ]);

  console.log('[Seed] Vinculando productos con extras...');

  const allProducts = await db.select().from(products);
  const allModifiers = await db.select().from(modifiersTable);

  const vinculations: { productId: number; modifierId: number }[] = [];

  for (const product of allProducts) {
    if (product.isCustomizable) {
      for (const mod of allModifiers) {
        vinculations.push({ productId: product.id, modifierId: mod.id });
      }
    }
  }

  if (vinculations.length > 0) {
    await db.insert(productModifiers).values(vinculations);
  }

  console.log('[Seed] ✅ Base de datos inicializada correctamente.');
}
