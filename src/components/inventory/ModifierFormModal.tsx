import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, Alert, useWindowDimensions } from 'react-native';
import { Modal, Portal, Text, TextInput, Button, useTheme, Divider, IconButton, SegmentedButtons } from 'react-native-paper';
import type { Modifier } from '@/src/db/schema';

type ModifierFormModalProps = {
  visible: boolean;
  onDismiss: () => void;
  onSave: (modifierData: Omit<Modifier, 'id' | 'isActive' | 'createdAt'> & { id?: number }) => void;
  onDelete?: (modifierId: number) => void;
  editModifier?: Modifier | null;
};

export function ModifierFormModal({
  visible,
  onDismiss,
  onSave,
  onDelete,
  editModifier,
}: ModifierFormModalProps) {
  const theme = useTheme();
  const isEditing = !!editModifier;
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const isPhone = windowWidth < 600;
  const modalMaxHeight = windowHeight * (isPhone ? 0.9 : 0.85);

  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [group, setGroup] = useState('Extra');
  const [allergens, setAllergens] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (editModifier) {
      setName(editModifier.name);
      setPrice(editModifier.price.toString());
      setGroup(editModifier.group);
      setAllergens(editModifier.allergens || '');
    } else {
      setName('');
      setPrice('');
      setGroup('Extra');
      setAllergens('');
    }
  }, [editModifier, visible]);

  function handleSave() {
    if (!name.trim()) {
      Alert.alert('Error', 'El nombre del extra es obligatorio.');
      return;
    }
    const priceNum = parseFloat(price.replace(',', '.'));
    if (isNaN(priceNum) || priceNum < 0) {
      Alert.alert('Error', 'Introduce un precio válido.');
      return;
    }

    setIsSaving(true);
    onSave({
      ...(editModifier ? { id: editModifier.id } : {}),
      name: name.trim(),
      price: priceNum,
      group,
      allergens: allergens.trim() || null,
    });
    setIsSaving(false);
    onDismiss();
  }

  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={onDismiss}
        contentContainerStyle={[
          styles.modal,
          { backgroundColor: theme.colors.surface, maxHeight: modalMaxHeight },
          isPhone && { margin: 8, borderRadius: 16 },
        ]}
      >
        <View style={styles.header}>
          <Text variant="headlineSmall" style={{ color: theme.colors.onSurface, fontWeight: '700' }}>
            {isEditing ? 'Editar Extra' : 'Nuevo Extra'}
          </Text>
          <IconButton icon="close" onPress={onDismiss} />
        </View>

        <Divider />

        <ScrollView style={styles.scrollView} contentContainerStyle={styles.formContent} showsVerticalScrollIndicator={false}>
          <TextInput
            label="Nombre (ej. Nutella, Fresas...)"
            value={name}
            onChangeText={setName}
            mode="outlined"
            left={<TextInput.Icon icon="tag" />}
          />

          <TextInput
            label="Precio añadido (€)"
            value={price}
            onChangeText={setPrice}
            mode="outlined"
            keyboardType="decimal-pad"
            left={<TextInput.Icon icon="currency-eur" />}
          />

          <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant, marginTop: 8 }}>
            Tipo de Extra
          </Text>
          <SegmentedButtons
            value={group}
            onValueChange={setGroup}
            buttons={[
              { value: 'Salsa', label: 'Salsa' },
              { value: 'Topping', label: 'Topping' },
              { value: 'Extra', label: 'Otro' },
            ]}
          />

          <TextInput
            label="Alérgenos (opcional)"
            value={allergens}
            onChangeText={setAllergens}
            mode="outlined"
            placeholder="Ej: Gluten, Leche"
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
          <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant, marginTop: -8 }}>
            Separa los alérgenos con comas.
          </Text>
        </ScrollView>

        <Divider />

        <View style={styles.actions}>
          {isEditing && onDelete && (
            <Button
              mode="text"
              textColor={theme.colors.error}
              onPress={() => {
                Alert.alert(
                  'Eliminar Extra',
                  `¿Estás seguro de que quieres eliminar "${editModifier.name}"?`,
                  [
                    { text: 'Cancelar', style: 'cancel' },
                    { 
                      text: 'Eliminar', 
                      style: 'destructive',
                      onPress: () => {
                        onDelete(editModifier.id);
                        onDismiss();
                      }
                    }
                  ]
                );
              }}
              style={[styles.actionButton, { marginRight: 'auto' }]}
            >
              Eliminar
            </Button>
          )}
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
            {isEditing ? 'Guardar Cambios' : 'Crear Extra'}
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
  scrollView: {
    flexShrink: 1,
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
