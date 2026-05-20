import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Alert,
  Pressable,
  useWindowDimensions,
} from 'react-native';
import {
  Modal,
  Portal,
  Text,
  TextInput,
  Button,
  useTheme,
  Switch,
  Divider,
  IconButton,
  SegmentedButtons,
  Surface,
} from 'react-native-paper';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { File, Paths } from 'expo-file-system';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { Product, Category, NewProduct } from '@/src/db/schema';

type SaveProductData = Omit<NewProduct, 'createdAt' | 'updatedAt' | 'isActive'> & { id?: number };

type ProductFormModalProps = {
  visible: boolean;
  onDismiss: () => void;
  onSave: (productData: SaveProductData) => void;
  categories: Category[];
  /** Si se pasa un producto, el modal funciona en modo edición */
  editProduct?: Product | null;
};

/**
 * Modal con formulario completo para crear o editar un producto.
 * Incluye selector de imagen (cámara/galería) y selector de categoría.
 */
export function ProductFormModal({
  visible,
  onDismiss,
  onSave,
  categories,
  editProduct,
}: ProductFormModalProps) {
  const theme = useTheme();
  const isEditing = !!editProduct;

  // ── Estado del formulario ──
  const [name, setName] = useState('');
  const [basePrice, setBasePrice] = useState('');
  const [stock, setStock] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [isCustomizable, setIsCustomizable] = useState(false);
  const [allergens, setAllergens] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // ── Rellenar formulario al editar ──
  useEffect(() => {
    if (editProduct) {
      setName(editProduct.name);
      setBasePrice(editProduct.basePrice.toString());
      setStock(editProduct.stock.toString());
      setCategoryId(editProduct.categoryId);
      setImageUri(editProduct.imageUri);
      setIsCustomizable(editProduct.isCustomizable);
      setAllergens(editProduct.allergens || '');
    } else {
      resetForm();
    }
  }, [editProduct, visible]);

  function resetForm() {
    setName('');
    setBasePrice('');
    setStock('');
    setCategoryId(null);
    setImageUri(null);
    setIsCustomizable(false);
    setAllergens('');
    setIsSaving(false);
  }

  // ── Guardar imagen de forma persistente (comprimida) ──
  async function saveImagePersistently(uri: string): Promise<string> {
    try {
      // Delete old image if editing and replacing
      if (editProduct?.imageUri) {
        try {
          const oldFile = new File(editProduct.imageUri);
          if (oldFile.exists) {
            oldFile.delete();
          }
        } catch {
          // Old file may already be gone, ignore
        }
      }

      const fileName = `product_${Date.now()}.jpg`;
      const destFile = new File(Paths.document, fileName);
      const srcFile = new File(uri);
      srcFile.copy(destFile);
      return destFile.uri;
    } catch (error) {
      console.warn('[ProductForm] Error al copiar imagen, usando URI original:', error);
      return uri;
    }
  }

  // ── Seleccionar imagen de galería ──
  async function pickFromGallery() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permiso denegado', 'Necesitamos acceso a tu galería para subir fotos.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
    });

    if (!result.canceled && result.assets[0]) {
      const persistedUri = await saveImagePersistently(result.assets[0].uri);
      setImageUri(persistedUri);
    }
  }

  // ── Tomar foto con cámara ──
  async function takePhoto() {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permiso denegado', 'Necesitamos acceso a la cámara para tomar fotos.');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
    });

    if (!result.canceled && result.assets[0]) {
      const persistedUri = await saveImagePersistently(result.assets[0].uri);
      setImageUri(persistedUri);
    }
  }

  // ── Validación y guardado ──
  function handleSave() {
    // Validaciones
    if (!name.trim()) {
      Alert.alert('Error', 'El nombre del producto es obligatorio.');
      return;
    }
    const priceNum = parseFloat(basePrice.replace(',', '.'));
    if (isNaN(priceNum) || priceNum < 0) {
      Alert.alert('Error', 'Introduce un precio válido.');
      return;
    }
    const stockNum = parseInt(stock, 10);
    if (isNaN(stockNum) || stockNum < 0) {
      Alert.alert('Error', 'Introduce un stock válido (número entero ≥ 0).');
      return;
    }
    if (categoryId === null) {
      Alert.alert('Error', 'Selecciona una categoría.');
      return;
    }

    setIsSaving(true);

    onSave({
      ...(editProduct ? { id: editProduct.id } : {}),
      name: name.trim(),
      basePrice: priceNum,
      stock: stockNum,
      categoryId,
      imageUri,
      isCustomizable,
      allergens: allergens.trim() || null,
    });

    setIsSaving(false);
    onDismiss();
  }

  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const isPhone = windowWidth < 600;
  const modalMaxHeight = windowHeight * (isPhone ? 0.92 : 0.85);

  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={onDismiss}
        contentContainerStyle={[
          styles.modal,
          {
            backgroundColor: theme.colors.surface,
            maxHeight: modalMaxHeight,
          },
          isPhone && styles.modalPhone,
        ]}
      >
          {/* Header */}
          <View style={styles.header}>
            <Text
              variant="headlineSmall"
              style={{ color: theme.colors.onSurface, fontWeight: '700' }}
            >
              {isEditing ? 'Editar Producto' : 'Nuevo Producto'}
            </Text>
            <IconButton icon="close" onPress={onDismiss} />
          </View>

          <Divider />

          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.formContent}
            showsVerticalScrollIndicator={false}
          >
            {/* ── Imagen ── */}
            <Text
              variant="labelLarge"
              style={[styles.sectionLabel, { color: theme.colors.onSurfaceVariant }]}
            >
              Foto del producto
            </Text>
            <View style={styles.imageSection}>
              {imageUri ? (
                <Pressable onPress={pickFromGallery} style={styles.imagePreviewContainer}>
            <Image
                    source={{ uri: imageUri }}
                    style={[styles.imagePreview, isPhone && styles.imagePreviewPhone]}
                    contentFit="cover"
                    transition={200}
                  />
                  <View style={styles.imageEditOverlay}>
                    <MaterialCommunityIcons name="pencil" size={20} color="#FFF" />
                  </View>
                </Pressable>
              ) : (
                <View
                  style={[
                    styles.imagePlaceholder,
                    { backgroundColor: theme.colors.surfaceVariant },
                    isPhone && styles.imagePlaceholderPhone,
                  ]}
                >
                  <MaterialCommunityIcons
                    name="image-plus"
                    size={48}
                    color={theme.colors.onSurfaceVariant}
                  />
                </View>
              )}

              <View style={styles.imageButtons}>
                <Button
                  mode="outlined"
                  icon="camera"
                  onPress={takePhoto}
                  style={styles.imageButton}
                  compact
                >
                  Cámara
                </Button>
                <Button
                  mode="outlined"
                  icon="image"
                  onPress={pickFromGallery}
                  style={styles.imageButton}
                  compact
                >
                  Galería
                </Button>
                {imageUri && (
                  <Button
                    mode="text"
                    icon="delete"
                    textColor={theme.colors.error}
                    onPress={() => setImageUri(null)}
                    compact
                  >
                    Quitar
                  </Button>
                )}
              </View>
            </View>

            {/* ── Nombre ── */}
            <TextInput
              label="Nombre del producto"
              value={name}
              onChangeText={setName}
              mode="outlined"
              style={styles.input}
              left={<TextInput.Icon icon="food" />}
            />

            {/* ── Precio y Stock ── */}
            <View style={styles.priceStockRow}>
              <TextInput
                label="Precio base (€)"
                value={basePrice}
                onChangeText={setBasePrice}
                mode="outlined"
                keyboardType="decimal-pad"
                style={[styles.input, styles.halfInput]}
                left={<TextInput.Icon icon="currency-eur" />}
              />
              <View style={[styles.halfInput, styles.stockWrapper]}>
                <TextInput
                  label="Stock inicial"
                  value={stock}
                  onChangeText={(val) => {
                    const clean = val.replace(/[^0-9]/g, '');
                    setStock(clean);
                  }}
                  mode="outlined"
                  keyboardType="number-pad"
                  style={{ flex: 1 }}
                  left={<TextInput.Icon icon="package-variant" />}
                />
                <View style={styles.stockButtonsCol}>
                  <IconButton
                    icon="chevron-up"
                    size={24}
                    style={styles.stockStepperBtn}
                    iconColor={theme.colors.primary}
                    onPress={() => {
                      const current = parseInt(stock || '0', 10);
                      setStock((current + 1).toString());
                    }}
                  />
                  <IconButton
                    icon="chevron-down"
                    size={24}
                    style={styles.stockStepperBtn}
                    iconColor={theme.colors.primary}
                    disabled={(parseInt(stock || '0', 10)) <= 0}
                    onPress={() => {
                      const current = parseInt(stock || '0', 10);
                      setStock(Math.max(0, current - 1).toString());
                    }}
                  />
                </View>
              </View>
            </View>

            {/* ── Categoría ── */}
            <Text
              variant="labelLarge"
              style={[styles.sectionLabel, { color: theme.colors.onSurfaceVariant }]}
            >
              Categoría
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryScroll}
              style={{ marginHorizontal: -24 }}
            >
              {categories.map((cat) => {
                const isSelected = categoryId === cat.id;
                return (
                  <Pressable
                    key={cat.id}
                    onPress={() => setCategoryId(cat.id)}
                    style={[
                      styles.categoryChip,
                      {
                        backgroundColor: isSelected
                          ? (cat.color || theme.colors.primary) + '25'
                          : theme.colors.surfaceVariant,
                        borderColor: isSelected
                          ? cat.color || theme.colors.primary
                          : 'transparent',
                        borderWidth: isSelected ? 2 : 0,
                      },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={(cat.icon as any) || 'tag'}
                      size={24}
                      color={
                        isSelected
                          ? cat.color || theme.colors.primary
                          : theme.colors.onSurfaceVariant
                      }
                    />
                    <Text
                      variant="labelMedium"
                      style={{
                        color: isSelected
                          ? theme.colors.onSurface
                          : theme.colors.onSurfaceVariant,
                        fontWeight: isSelected ? '700' : '400',
                      }}
                    >
                      {cat.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* ── Personalizable ── */}
            <Surface
              style={[
                styles.switchRow,
                { backgroundColor: theme.colors.surfaceVariant },
              ]}
              elevation={0}
            >
              <View style={styles.switchInfo}>
                <MaterialCommunityIcons
                  name="tune-variant"
                  size={24}
                  color={theme.colors.onSurfaceVariant}
                />
                <View style={styles.switchTexts}>
                  <Text
                    variant="bodyLarge"
                    style={{ color: theme.colors.onSurface, fontWeight: '600' }}
                  >
                    ¿Personalizable?
                  </Text>
                  <Text
                    variant="bodySmall"
                    style={{ color: theme.colors.onSurfaceVariant }}
                  >
                    Activa para pedir toppings/salsas al añadir al pedido
                  </Text>
                </View>
              </View>
              <Switch
                value={isCustomizable}
                onValueChange={setIsCustomizable}
                color={theme.colors.primary}
              />
            </Surface>

            {/* ── Alérgenos ── */}
            <Text
              variant="labelLarge"
              style={[styles.sectionLabel, { color: theme.colors.onSurfaceVariant }]}
            >
              Alérgenos (opcional)
            </Text>
            <TextInput
              label="Ej: Gluten, Leche, Frutos secos"
              value={allergens}
              onChangeText={setAllergens}
              mode="outlined"
              left={<TextInput.Icon icon="alert-circle" />}
              right={
                allergens ? (
                  <TextInput.Icon
                    icon="close-circle"
                    onPress={() => setAllergens('')}
                  />
                ) : undefined
              }
            />
            <Text
              variant="labelSmall"
              style={{ color: theme.colors.onSurfaceVariant, marginTop: -8 }}
            >
              Separa los alérgenos con comas. Se usarán para alertar a clientes con alergias.
            </Text>
          </ScrollView>

          <Divider />

          {/* ── Botones de acción ── */}
          <View style={styles.actions}>
            <Button mode="text" onPress={onDismiss} style={styles.actionButton}>
              Cancelar
            </Button>
            <Button
              mode="contained"
              onPress={handleSave}
              loading={isSaving}
              disabled={isSaving}
              icon={isEditing ? 'content-save' : 'plus'}
              style={styles.actionButton}
            >
              {isEditing ? 'Guardar Cambios' : 'Crear Producto'}
            </Button>
          </View>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: {
    margin: 16,
    borderRadius: 20,
    overflow: 'hidden',
  },
  modalPhone: {
    margin: 8,
    borderRadius: 16,
  },
  scrollView: {
    flexShrink: 1, // allow it to shrink inside the modal container
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingLeft: 24,
    paddingRight: 8,
    paddingVertical: 8,
  },
  formContent: {
    padding: 24,
    gap: 16,
  },
  sectionLabel: {
    fontWeight: '600',
    marginBottom: -4,
  },
  // ── Imagen ──
  imageSection: {
    alignItems: 'center',
    gap: 12,
  },
  imagePreviewContainer: {
    position: 'relative',
  },
  imagePreview: {
    width: 140,
    height: 140,
    borderRadius: 16,
  },
  imagePreviewPhone: {
    width: 100,
    height: 100,
    borderRadius: 12,
  },
  imageEditOverlay: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 12,
    padding: 6,
  },
  imagePlaceholder: {
    width: 140,
    height: 140,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  imagePlaceholderPhone: {
    width: 100,
    height: 100,
    borderRadius: 12,
  },
  imageButtons: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  imageButton: {
    borderRadius: 20,
  },
  // ── Inputs ──
  input: {
    // Espaciado manejado por gap del padre
  },
  priceStockRow: {
    flexDirection: 'row',
    gap: 12,
  },
  halfInput: {
    flex: 1,
  },
  stockWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stockButtonsCol: {
    flexDirection: 'column',
    justifyContent: 'center',
    marginLeft: 2,
    marginTop: 4,
  },
  stockStepperBtn: {
    margin: -6,
  },
  // ── Categorías ──
  categoryScroll: {
    paddingHorizontal: 24,
    gap: 8,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  // ── Switch ──
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 12,
  },
  switchInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  switchTexts: {
    flex: 1,
  },
  // ── Acciones ──
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    padding: 16,
  },
  actionButton: {
    borderRadius: 20,
  },
});
