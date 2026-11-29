import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { theme } from '@/constants/themes';
import { LISTING_TYPE_OPTIONS, PROPERTY_TYPE_OPTIONS } from '@/constants/site';
import { CatalogItem, Coordinates, locationService } from '@/services/location.service';
import { propertyService } from '@/services/property.service';

// Mismos límites que PropertyWebController.
const MAX_IMAGES = 10;
const MIN_PRICE = 200000;
const MAX_RENTAL_PRICE = 150000000;
const MAX_SALE_PRICE = 1000000000000;

const NUMERIC_DETAILS: { key: string; label: string; decimal?: boolean }[] = [
  { key: 'bedrooms', label: 'Habitaciones' },
  { key: 'bathrooms', label: 'Baños completos' },
  { key: 'half_bathrooms', label: 'Medios baños' },
  { key: 'parking_spaces', label: 'Garajes o parqueaderos' },
  { key: 'floor_number', label: 'Piso (apartamento)' },
  { key: 'total_floors', label: 'Niveles del inmueble' },
  { key: 'stratum', label: 'Estrato' },
  { key: 'year_built', label: 'Año de construcción' },
  { key: 'built_area_m2', label: 'Área construida (m²)', decimal: true },
  { key: 'lot_area_m2', label: 'Área del lote (m²)', decimal: true },
  { key: 'administration_fee', label: 'Administración mensual (COP)', decimal: true },
];

function extractErrors(error: any): string[] {
  const errors = error?.response?.data?.errors;
  if (errors && typeof errors === 'object') {
    return Object.values(errors).flat().map(String);
  }
  return [error?.response?.data?.message ?? 'No fue posible publicar el inmueble. Inténtalo de nuevo.'];
}

function ChipGroup({
  options,
  value,
  onChange,
}: {
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <View style={styles.chips}>
      {options.map((option) => (
        <Pressable
          key={option.value}
          style={[styles.chip, value === option.value && styles.chipActive]}
          onPress={() => onChange(option.value)}
          accessibilityRole="button"
        >
          <Text style={[styles.chipText, value === option.value && styles.chipTextActive]}>{option.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function SelectField({
  label,
  placeholder,
  value,
  items,
  disabled,
  loading,
  onSelect,
}: {
  label: string;
  placeholder: string;
  value: CatalogItem | null;
  items: CatalogItem[];
  disabled?: boolean;
  loading?: boolean;
  onSelect: (item: CatalogItem) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const filtered = items.filter((item) => item.name.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        style={[styles.input, styles.select, disabled && styles.disabled]}
        onPress={() => setOpen(true)}
        disabled={disabled}
        accessibilityRole="button"
      >
        <Text style={value ? styles.selectValue : styles.placeholder}>{value?.name ?? placeholder}</Text>
        {loading ? <ActivityIndicator size="small" color={theme.colors.teal} /> : <Text style={styles.chevron}>▾</Text>}
      </Pressable>

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{label}</Text>
            <Pressable onPress={() => setOpen(false)} accessibilityRole="button">
              <Text style={styles.modalClose}>Cerrar</Text>
            </Pressable>
          </View>
          <TextInput
            style={[styles.input, styles.modalSearch]}
            placeholder="Buscar..."
            placeholderTextColor="#9ca3af"
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
          />
          <FlatList
            data={filtered}
            keyExtractor={(item) => String(item.id)}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <Pressable
                style={styles.option}
                onPress={() => {
                  onSelect(item);
                  setQuery('');
                  setOpen(false);
                }}
              >
                <Text style={[styles.optionText, value?.id === item.id && styles.optionTextActive]}>{item.name}</Text>
              </Pressable>
            )}
            ListEmptyComponent={<Text style={styles.empty}>Sin resultados.</Text>}
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}

export default function PublishPropertyScreen() {
  const [images, setImages] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [title, setTitle] = useState('');
  const [listingType, setListingType] = useState('');
  const [price, setPrice] = useState('');
  const [propertyType, setPropertyType] = useState('');
  const [departments, setDepartments] = useState<CatalogItem[]>([]);
  const [cities, setCities] = useState<CatalogItem[]>([]);
  const [department, setDepartment] = useState<CatalogItem | null>(null);
  const [city, setCity] = useState<CatalogItem | null>(null);
  const [loadingCities, setLoadingCities] = useState(false);
  const [neighborhood, setNeighborhood] = useState('');
  const [address, setAddress] = useState('');
  const [coordinates, setCoordinates] = useState<Coordinates | null>(null);
  const [locating, setLocating] = useState(false);
  const [details, setDetails] = useState<Record<string, string>>({});
  const [isFurnished, setIsFurnished] = useState(false);
  const [hasElevator, setHasElevator] = useState(false);
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    locationService
      .getDepartments()
      .then(setDepartments)
      .catch(() => setErrors(['No fue posible cargar los departamentos. Revisa tu conexión.']));
  }, []);

  const selectDepartment = async (item: CatalogItem) => {
    setDepartment(item);
    setCity(null);
    setCities([]);
    setCoordinates(null);
    setLoadingCities(true);
    try {
      setCities(await locationService.getCities(item.id));
    } catch {
      setErrors(['No fue posible cargar las ciudades. Inténtalo de nuevo.']);
    } finally {
      setLoadingCities(false);
    }
  };

  const pickImages = async () => {
    const remaining = MAX_IMAGES - images.length;
    if (remaining <= 0) {
      Alert.alert('Límite de fotos', `Cada inmueble puede tener máximo ${MAX_IMAGES} fotografías.`);
      return;
    }

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permiso requerido', 'Permite el acceso a tus fotos para adjuntarlas al inmueble.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.8,
    });

    if (!result.canceled) {
      setImages((current) => [...current, ...result.assets].slice(0, MAX_IMAGES));
    }
  };

  const locate = async (): Promise<Coordinates | null> => {
    if (!department || !city) {
      setErrors(['Selecciona el departamento y la ciudad antes de ubicar el inmueble.']);
      return null;
    }

    setLocating(true);
    try {
      const found = await locationService.geocode({
        city: city.name,
        department: department.name,
        address: address.trim() || neighborhood.trim() || undefined,
      });
      setCoordinates(found);
      if (!found) {
        setErrors(['No encontramos esa ubicación. Revisa la dirección o el barrio e inténtalo de nuevo.']);
      }
      return found;
    } catch (error: any) {
      setErrors([error?.response?.data?.message ?? 'No fue posible buscar la ubicación. Inténtalo de nuevo.']);
      return null;
    } finally {
      setLocating(false);
    }
  };

  const validate = (): string[] => {
    const problems: string[] = [];
    const numericPrice = Number(price);

    if (!title.trim()) problems.push('Escribe el título del inmueble.');
    if (!listingType) problems.push('Selecciona el tipo de publicación.');
    if (!propertyType) problems.push('Selecciona el tipo de inmueble.');
    if (!price || Number.isNaN(numericPrice) || numericPrice < MIN_PRICE) {
      problems.push(`El precio debe ser de al menos $${MIN_PRICE.toLocaleString('es-CO')}.`);
    } else if (listingType === 'alquiler' && numericPrice > MAX_RENTAL_PRICE) {
      problems.push(`El canon de alquiler no puede superar $${MAX_RENTAL_PRICE.toLocaleString('es-CO')}.`);
    } else if (listingType === 'venta' && numericPrice > MAX_SALE_PRICE) {
      problems.push(`El precio de venta no puede superar $${MAX_SALE_PRICE.toLocaleString('es-CO')}.`);
    }
    if (!department) problems.push('Selecciona el departamento.');
    if (!city) problems.push('Selecciona la ciudad o municipio.');
    if (!neighborhood.trim()) problems.push('Escribe el barrio o sector.');
    if (!description.trim()) problems.push('Describe el inmueble.');

    return problems;
  };

  const submit = async () => {
    setErrors([]);
    const problems = validate();
    if (problems.length > 0) {
      setErrors(problems);
      return;
    }

    // El web exige un punto en el mapa; aquí se obtiene geocodificando la dirección.
    const location = coordinates ?? (await locate());
    if (!location) return;

    setSubmitting(true);
    try {
      const created = await propertyService.createProperty(
        {
          title: title.trim(),
          description: description.trim(),
          price: Number(price),
          property_type: propertyType,
          listing_type: listingType,
          department_id: department!.id,
          city_id: city!.id,
          neighborhood: neighborhood.trim(),
          address: address.trim(),
          latitude: location.latitude,
          longitude: location.longitude,
          is_furnished: isFurnished,
          has_elevator: hasElevator,
          ...details,
        },
        images,
      );
      router.replace({ pathname: '/(app)/properties/[id]', params: { id: String(created.id) } });
    } catch (error) {
      setErrors(extractErrors(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.eyebrow}>Colombia Sin Comisión</Text>
        <Text style={styles.heading}>Publica tu inmueble</Text>
        <Text style={styles.intro}>
          Cuéntanos lo esencial para presentar tu propiedad con claridad a las personas interesadas.
        </Text>

        {errors.length > 0 ? (
          <View style={styles.errorBox} accessibilityRole="alert">
            <Text style={styles.errorTitle}>Revisa la información ingresada:</Text>
            {errors.map((message, index) => (
              <Text key={index} style={styles.errorText}>
                • {message}
              </Text>
            ))}
          </View>
        ) : null}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Fotos del inmueble</Text>
          <Text style={styles.hint}>Hasta {MAX_IMAGES} fotos en JPEG, PNG o WebP. Podrás agregar más al editar.</Text>
          <View style={styles.photos}>
            {images.map((image, index) => (
              <View key={`${image.uri}-${index}`} style={styles.photo}>
                <Image source={{ uri: image.uri }} style={styles.photoImage} />
                <Pressable
                  style={styles.photoRemove}
                  onPress={() => setImages((current) => current.filter((_, i) => i !== index))}
                  accessibilityLabel="Quitar foto"
                >
                  <Text style={styles.photoRemoveText}>×</Text>
                </Pressable>
              </View>
            ))}
            {images.length < MAX_IMAGES ? (
              <Pressable style={[styles.photo, styles.photoAdd]} onPress={pickImages} accessibilityRole="button">
                <Text style={styles.photoAddText}>＋</Text>
                <Text style={styles.hint}>Agregar</Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Información básica</Text>
          <View style={styles.field}>
            <Text style={styles.label}>Título del inmueble</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              maxLength={255}
              placeholder="Ej. Apartamento iluminado cerca al centro"
              placeholderTextColor="#9ca3af"
            />
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>Tipo de publicación</Text>
            <ChipGroup options={LISTING_TYPE_OPTIONS} value={listingType} onChange={setListingType} />
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>Precio / canon mensual (COP)</Text>
            <TextInput
              style={styles.input}
              value={price}
              onChangeText={(text) => setPrice(text.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              placeholder="250000000"
              placeholderTextColor="#9ca3af"
            />
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>Tipo de inmueble</Text>
            <ChipGroup options={PROPERTY_TYPE_OPTIONS} value={propertyType} onChange={setPropertyType} />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Ubicación</Text>
          <SelectField
            label="Departamento"
            placeholder="Selecciona un departamento"
            value={department}
            items={departments}
            onSelect={selectDepartment}
          />
          <SelectField
            label="Ciudad / municipio"
            placeholder={department ? 'Selecciona una ciudad' : 'Selecciona primero un departamento'}
            value={city}
            items={cities}
            disabled={!department || loadingCities}
            loading={loadingCities}
            onSelect={(item) => {
              setCity(item);
              setCoordinates(null);
            }}
          />
          <View style={styles.field}>
            <Text style={styles.label}>Barrio / sector</Text>
            <TextInput
              style={styles.input}
              value={neighborhood}
              onChangeText={(text) => {
                setNeighborhood(text);
                setCoordinates(null);
              }}
              maxLength={255}
              placeholder="Escribe el barrio o sector"
              placeholderTextColor="#9ca3af"
            />
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>Dirección (opcional)</Text>
            <TextInput
              style={styles.input}
              value={address}
              onChangeText={(text) => {
                setAddress(text);
                setCoordinates(null);
              }}
              maxLength={255}
              placeholder="Ej. Calle 10 # 20-30"
              placeholderTextColor="#9ca3af"
            />
          </View>
          <Pressable
            style={[styles.secondaryButton, (locating || !city) && styles.disabled]}
            onPress={locate}
            disabled={locating || !city}
            accessibilityRole="button"
          >
            {locating ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.secondaryButtonText}>Buscar ubicación</Text>
            )}
          </Pressable>
          <Text style={styles.hint}>
            {coordinates
              ? `Ubicación encontrada: ${coordinates.latitude.toFixed(5)}, ${coordinates.longitude.toFixed(5)}`
              : 'Ubicaremos el inmueble a partir de la ciudad, el barrio y la dirección.'}
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Características del inmueble</Text>
          <Text style={styles.hint}>Completa los datos que conozcas. Pueden quedar vacíos si no aplican.</Text>
          {NUMERIC_DETAILS.map((detail) => (
            <View key={detail.key} style={styles.field}>
              <Text style={styles.label}>{detail.label}</Text>
              <TextInput
                style={styles.input}
                value={details[detail.key] ?? ''}
                onChangeText={(text) =>
                  setDetails((current) => ({
                    ...current,
                    [detail.key]: text.replace(detail.decimal ? /[^0-9.]/g : /[^0-9]/g, ''),
                  }))
                }
                keyboardType={detail.decimal ? 'decimal-pad' : 'number-pad'}
              />
            </View>
          ))}
          <View style={styles.switchRow}>
            <Text style={styles.label}>Inmueble amoblado</Text>
            <Switch value={isFurnished} onValueChange={setIsFurnished} trackColor={{ true: theme.colors.teal }} />
          </View>
          <View style={styles.switchRow}>
            <Text style={styles.label}>Cuenta con ascensor</Text>
            <Switch value={hasElevator} onValueChange={setHasElevator} trackColor={{ true: theme.colors.teal }} />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Descripción del inmueble</Text>
          <TextInput
            style={[styles.input, styles.textarea]}
            value={description}
            onChangeText={setDescription}
            multiline
            textAlignVertical="top"
            placeholder="Describe la distribución, el estado y los detalles que hacen especial esta propiedad."
            placeholderTextColor="#9ca3af"
          />
        </View>

        <Pressable
          style={[styles.primaryButton, submitting && styles.disabled]}
          onPress={submit}
          disabled={submitting}
          accessibilityRole="button"
        >
          {submitting ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.primaryButtonText}>Publicar inmueble</Text>}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.pageBg },
  scroll: { padding: 20, paddingBottom: 48, gap: 16 },
  eyebrow: { fontSize: 12, fontWeight: '800', letterSpacing: 1.5, color: theme.colors.teal, textTransform: 'uppercase' },
  heading: { fontSize: 28, fontWeight: '800', color: theme.colors.ink },
  intro: { fontSize: 14, lineHeight: 21, color: theme.colors.muted },
  errorBox: { backgroundColor: '#fff1f2', borderColor: '#fecdd3', borderWidth: 1, borderRadius: 12, padding: 14, gap: 4 },
  errorTitle: { fontWeight: '700', color: '#9f1239' },
  errorText: { color: '#9f1239', fontSize: 13 },
  section: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.card,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 16,
    gap: 12,
  },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: theme.colors.ink },
  hint: { fontSize: 12, color: theme.colors.muted },
  field: { gap: 6 },
  label: { fontSize: 14, fontWeight: '600', color: '#334155' },
  input: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: theme.colors.ink,
    backgroundColor: theme.colors.white,
  },
  textarea: { minHeight: 140 },
  select: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  selectValue: { fontSize: 15, color: theme.colors.ink },
  placeholder: { fontSize: 15, color: '#9ca3af' },
  chevron: { color: theme.colors.muted },
  disabled: { opacity: 0.5 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: theme.radius.pill, borderWidth: 1, borderColor: '#e2e8f0' },
  chipActive: { backgroundColor: theme.colors.teal, borderColor: theme.colors.teal },
  chipText: { color: '#334155', fontWeight: '600' },
  chipTextActive: { color: theme.colors.white },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  photo: { width: 90, height: 90, borderRadius: 12, overflow: 'hidden' },
  photoImage: { width: '100%', height: '100%' },
  photoRemove: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoRemoveText: { color: '#ffffff', fontSize: 16, lineHeight: 18 },
  photoAdd: { borderWidth: 1, borderStyle: 'dashed', borderColor: theme.colors.teal, alignItems: 'center', justifyContent: 'center' },
  photoAddText: { fontSize: 24, color: theme.colors.teal },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  secondaryButton: { backgroundColor: '#1d4ed8', borderRadius: 12, minHeight: 46, alignItems: 'center', justifyContent: 'center' },
  secondaryButtonText: { color: '#ffffff', fontWeight: '700' },
  primaryButton: { backgroundColor: theme.colors.tealHover, borderRadius: 12, minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  primaryButtonText: { color: '#ffffff', fontWeight: '800', fontSize: 16 },
  modal: { flex: 1, backgroundColor: theme.colors.white, padding: 16, gap: 12 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { fontSize: 18, fontWeight: '800', color: theme.colors.ink },
  modalClose: { color: theme.colors.teal, fontWeight: '700' },
  modalSearch: { marginBottom: 4 },
  option: { paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#e2e8f0' },
  optionText: { fontSize: 16, color: theme.colors.ink },
  optionTextActive: { color: theme.colors.teal, fontWeight: '700' },
  empty: { textAlign: 'center', color: theme.colors.muted, marginTop: 24 },
});
