import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

// ─────────────────────────────────────────────
// Tabla: categories
// Categorías de productos (Crepes, Helados, Batidos, etc.)
// ─────────────────────────────────────────────
export const categories = sqliteTable('categories', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull().unique(),
  icon: text('icon'), // Nombre del icono Material Community Icons (ej. 'ice-cream', 'blender')
  color: text('color'), // Color hex para la UI (ej. '#FF6B6B')
  createdAt: text('created_at')
    .notNull()
    .default(sql`(datetime('now'))`),
});

// ─────────────────────────────────────────────
// Tabla: products
// Productos base de la carta (Crepe clásica, Helado de vainilla, etc.)
// ─────────────────────────────────────────────
export const products = sqliteTable('products', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  basePrice: real('base_price').notNull(),
  stock: integer('stock').notNull().default(0),
  imageUri: text('image_uri'), // URI local de la foto del producto
  categoryId: integer('category_id')
    .notNull()
    .references(() => categories.id),
  // Si true, al añadir al pedido se abre el modal de personalización (toppings/salsas)
  isCustomizable: integer('is_customizable', { mode: 'boolean' })
    .notNull()
    .default(false),
  isActive: integer('is_active', { mode: 'boolean' })
    .notNull()
    .default(true),
  // Lista de alérgenos separados por comas (ej: "Gluten, Leche, Frutos secos")
  allergens: text('allergens'),
  createdAt: text('created_at')
    .notNull()
    .default(sql`(datetime('now'))`),
  updatedAt: text('updated_at')
    .notNull()
    .default(sql`(datetime('now'))`),
});

// ─────────────────────────────────────────────
// Tabla: modifiers
// Modificadores/Extras disponibles para productos personalizables
// (Nutella, Miel, Fresas, Nata, etc.)
// ─────────────────────────────────────────────
export const modifiers = sqliteTable('modifiers', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  price: real('price').notNull().default(0), // Precio extra que añade al producto base
  // Grupo al que pertenece (ej. 'Salsa', 'Topping', 'Extra')
  // Permite agrupar en el modal de personalización
  group: text('group').notNull().default('Extra'),
  isActive: integer('is_active', { mode: 'boolean' })
    .notNull()
    .default(true),
  // Lista de alérgenos separados por comas (ej: "Gluten, Leche")
  allergens: text('allergens'),
  createdAt: text('created_at')
    .notNull()
    .default(sql`(datetime('now'))`),
});

// ─────────────────────────────────────────────
// Tabla: product_modifiers (tabla puente)
// Relación N:M → qué modificadores están disponibles para cada producto
// ─────────────────────────────────────────────
export const productModifiers = sqliteTable('product_modifiers', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  productId: integer('product_id')
    .notNull()
    .references(() => products.id),
  modifierId: integer('modifier_id')
    .notNull()
    .references(() => modifiers.id),
});

// ─────────────────────────────────────────────
// Tabla: sales
// Registro de cada venta completada
// ─────────────────────────────────────────────
export const sales = sqliteTable('sales', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  timestamp: text('timestamp')
    .notNull()
    .default(sql`(datetime('now'))`),
  // Total sin IVA
  totalWithoutVat: real('total_without_vat').notNull(),
  // Total con IVA
  totalWithVat: real('total_with_vat').notNull(),
  // Tipo de IVA aplicado (ej. 10 para 10%)
  vatRate: real('vat_rate').notNull().default(10),
  /**
   * JSON con el detalle completo del pedido.
   * Estructura esperada:
   * [
   *   {
   *     "productId": 1,
   *     "productName": "Crepe Clásica",
   *     "quantity": 2,
   *     "basePrice": 4.50,
   *     "modifiers": [
   *       { "modifierId": 3, "name": "Nutella", "price": 1.00 },
   *       { "modifierId": 5, "name": "Fresas", "price": 0.50 }
   *     ],
   *     "lineTotal": 12.00
   *   }
   * ]
   */
  orderDetailsJson: text('order_details_json').notNull(),
  // Método de pago (por ahora solo informativo)
  paymentMethod: text('payment_method').notNull().default('cash'),
  // Nombre del cliente o número de ticket (opcional)
  customerName: text('customer_name'),
  // Si true, la venta fue anulada y no cuenta para totales
  isVoided: integer('is_voided', { mode: 'boolean' })
    .notNull()
    .default(false),
});

// ─────────────────────────────────────────────
// Tipos TypeScript inferidos desde el esquema
// ─────────────────────────────────────────────

/** Tipo para un modificador seleccionado dentro de un pedido */
export type OrderModifier = {
  modifierId: number;
  name: string;
  price: number;
};

/** Tipo para cada línea (item) dentro del JSON del pedido */
export type OrderLineItem = {
  productId: number;
  productName: string;
  quantity: number;
  basePrice: number;
  modifiers: OrderModifier[];
  lineTotal: number;
  /** Nota opcional para la línea (ej: "SIN CACAHUETES") */
  notes?: string;
};

/** Tipos inferidos de las tablas para usar en la app */
export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;

export type Product = typeof products.$inferSelect;
export type NewProduct = typeof products.$inferInsert;

export type Modifier = typeof modifiers.$inferSelect;
export type NewModifier = typeof modifiers.$inferInsert;

export type ProductModifier = typeof productModifiers.$inferSelect;
export type NewProductModifier = typeof productModifiers.$inferInsert;

export type Sale = typeof sales.$inferSelect;
export type NewSale = typeof sales.$inferInsert;
