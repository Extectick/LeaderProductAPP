import React from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';
import type { ClientOrderProduct } from '@/utils/clientOrdersService';
import { parsePickerQuantity, type ProductQuantityChange } from '../../lib/productPickerQuantity';

function previewQuantity(current: number, change: ProductQuantityChange) {
  return Math.round(Math.max(0, 'delta' in change ? current + change.delta : change.quantity) * 1000) / 1000;
}

type QuantityProps = {
  item: ClientOrderProduct; quantity: number; unit: string; fractional: boolean; disabled?: boolean;
  onChangeQuantity: (item: ClientOrderProduct, change: ProductQuantityChange) => void;
};

// Price and photo refreshes replace item objects. Reuse the native controls
// while still dispatching taps with the latest committed product and handler.
export const ProductPickerQuantityControl = React.memo(function ProductPickerQuantityControl({
  item, onChangeQuantity, ...props
}: QuantityProps) {
  const latest = React.useRef({ item, onChangeQuantity });
  React.useLayoutEffect(() => { latest.current = { item, onChangeQuantity }; }, [item, onChangeQuantity]);
  // Bind late Android taps and blur events to this cell assignment.
  const guid = item.guid;
  const dispatch = React.useCallback((change: ProductQuantityChange) => {
    const current = latest.current;
    if (current.item.guid === guid) current.onChangeQuantity(current.item, change);
  }, [guid]);
  return <QuantityEditor guid={guid} name={item.name} {...props} dispatch={dispatch} />;
});

const QuantityEditor = React.memo(function QuantityEditor({
  guid, name, quantity, unit, fractional, disabled = false, dispatch,
}: Omit<QuantityProps, 'item' | 'onChangeQuantity'> & {
  guid: string; name: string; dispatch: (change: ProductQuantityChange) => void;
}) {
  const colors = useAppSurfaceTheme();
  // Recycle the step buttons. Only the native input owns per-product text.
  // An optimistic update can be replayed while a different product is mounted.
  const [displayQuantity, updatePreview] = React.useOptimistic(quantity,
    (current, action: { guid: string; change: ProductQuantityChange }) =>
      action.guid === guid ? previewQuantity(current, action.change) : current);
  const [draft, setDraft] = React.useState<{guid: string; text: string} | null>(null);
  const editing = draft?.guid === guid;
  if (draft && !editing) setDraft(null);
  const inputRef = React.useRef<TextInput>(null);
  const editingRef = React.useRef(false);
  const assignment = React.useRef<typeof dispatch | null>(dispatch);
  React.useLayoutEffect(() => {
    assignment.current = dispatch;
    return () => { assignment.current = null; editingRef.current = false; };
  }, [dispatch]);
  const textRef = React.useRef('');
  const formatted = String(displayQuantity).replace('.', ',');
  const text = editing ? draft.text : formatted;
  const inputLength = Math.max(1, text.length);

  const change = (next: ProductQuantityChange) => {
    if (disabled || assignment.current !== dispatch) return;
    React.startTransition(() => {
      updatePreview({guid, change: next});
      // Enqueue the real functional draft update immediately: no timer or temporary write queue.
      dispatch(next);
    });
  };
  const finishEditing = () => {
    if (assignment.current !== dispatch || !editingRef.current) return;
    editingRef.current = false;
    // Clearing the field means remove on leaving the field, not midway through typing.
    if (!textRef.current.trim()) change({ quantity: 0 });
    setDraft(null);
  };
  const step = (delta: 1 | -1) => {
    if (disabled || assignment.current !== dispatch) return;
    const entered = editingRef.current && !textRef.current.trim() ? 0 : null;
    // Invalidate blur's draft before the native blur event can replay an old input value.
    editingRef.current = false;
    setDraft(null);
    inputRef.current?.blur();
    change(entered === null ? { delta } : { quantity: Math.max(0, entered + delta) });
  };

  return <View style={styles.counter} testID={`product-counter-${guid}`}>
    {displayQuantity > 0 ? <IconButton icon="minus" size={17} iconColor={colors.accentText} style={styles.step} disabled={disabled}
      accessibilityLabel={`Уменьшить количество ${name}`} onPress={() => step(-1)} testID={`product-minus-${guid}`} /> : null}
    {displayQuantity > 0 || editing ? <View style={styles.valueSlot}>
      <TextInput key={guid} ref={inputRef} value={text} editable={!disabled}
        style={[styles.quantityInput, { color: colors.accentText, width: Math.min(36, Math.max(20, inputLength * 10)), fontSize: Math.max(11, Math.min(18, 72 / inputLength)) }]}
        keyboardType={fractional ? 'decimal-pad' : 'number-pad'}
        selectTextOnFocus returnKeyType="done" maxLength={13} underlineColorAndroid="transparent"
        accessibilityLabel={`Количество ${name}, ${unit}`} accessibilityHint="Введите количество товара"
        testID={`product-quantity-${guid}`}
        onFocus={() => {
          if (assignment.current !== dispatch) return;
          editingRef.current = true;
          textRef.current = formatted;
          setDraft({guid, text: formatted});
        }}
        onChangeText={value => {
          if (disabled || assignment.current !== dispatch) return;
          // Keep the input urgent and untouched by background document renders.
          textRef.current = value;
          setDraft({guid, text: value});
          const parsed = parsePickerQuantity(value, fractional);
          if (parsed !== null) change({ quantity: parsed });
        }}
        onBlur={finishEditing}
        onSubmitEditing={() => {
          if (assignment.current !== dispatch) return;
          finishEditing();
          inputRef.current?.blur();
        }} />
      <Text style={[styles.unit, { color: colors.muted }]} numberOfLines={1}>{unit}</Text>
    </View> : null}
    <IconButton icon="plus" size={17} iconColor={colors.accentText} style={styles.step} disabled={disabled}
      accessibilityLabel={`Добавить единицу ${name}`} onPress={() => step(1)} testID={`product-plus-${guid}`} />
  </View>;
});

const styles = StyleSheet.create({
  counter: { minWidth: 104, minHeight: 36, flexDirection: 'row', flexShrink: 0, alignItems: 'center', justifyContent: 'flex-end' },
  valueSlot: { minWidth: 40, minHeight: 36, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 3 },
  quantityInput: { flexShrink: 1, minWidth: 0, height: 32, padding: 0, lineHeight: 24, fontWeight: '700', textAlign: 'center', includeFontPadding: false },
  unit: { maxWidth: 22, fontSize: 10 },
  step: { width: 32, height: 36, margin: 0 },
});
