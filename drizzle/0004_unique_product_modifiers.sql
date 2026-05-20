-- Custom migration: Add unique constraint to product_modifiers
-- Prevents duplicate product-modifier pairs

CREATE UNIQUE INDEX IF NOT EXISTS idx_product_modifiers_unique
ON product_modifiers(product_id, modifier_id);
