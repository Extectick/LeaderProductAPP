import React from 'react';
import { Keyboard, ScrollView, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { Button } from 'react-native-paper';
import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';
import type { ClientOrderDeliveryAddressOption } from '@/utils/clientOrdersService';
import type { useDeliveryAddressOperation } from '../../hooks/useDeliveryAddressOperation';
import {
  commentDraftId, commentChange, deliveryAddressIdentity, deliveryAddressLabel,
  initialDeliveryAddressForm, readDeliveryAddressForm, saveDeliveryAddressForm,
} from '../../lib/deliveryAddressEditor';
import { PickerBottomSheet, PickerBottomSheetScrollView, PickerBottomSheetTextInput } from './ClientOrdersMobileUi';

const Input = PickerBottomSheetTextInput || TextInput;
const Scroll = PickerBottomSheetScrollView || ScrollView;

export function DeliveryAddressCommentSheet({ address, online, operation, userId, customer, onClose, styles, inline }: {
  address: ClientOrderDeliveryAddressOption; online: boolean;
  operation: ReturnType<typeof useDeliveryAddressOperation>;
  userId: string; customer: string; onClose: () => void;
  inline?: boolean; styles?: React.ComponentProps<typeof PickerBottomSheet>['styles'];
}) {
  const colors = useAppSurfaceTheme();
  const {height} = useWindowDimensions();
  const draftId = commentDraftId(deliveryAddressIdentity(address)!);
  const current = initialDeliveryAddressForm(address);
  const [base] = React.useState(current);
  const [value,setValue] = React.useState(base.address.comment);
  const [notice,setNotice] = React.useState('');
  const [ready,setReady] = React.useState(false);
  const [saving,setSaving] = React.useState(false);
  React.useEffect(() => {
    let active = true;
    void readDeliveryAddressForm(userId, customer, draftId).then(saved => {
      if (!active || !saved) return;
      setValue(saved.address.comment);
      setNotice(saved.baseVersion !== base.baseVersion || saved.query !== base.query
        ? 'Адрес обновлён. Сверьте черновик с текущим комментарием перед сохранением.'
        : 'Открыт черновик комментария с этого устройства.');
    }).catch(() => { if (active) setNotice('Не удалось прочитать черновик'); })
      .finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, [base, customer, draftId, userId]);
  const change = commentChange(address, value);
  const changed = current.baseVersion !== base.baseVersion || base.query !== current.query;
  const busy = saving || operation.working;
  const blocked = !ready || busy || !!operation.pending;
  const tooLong = (change?.address.comment.length ?? value.length) > 500;
  const disabled = blocked || changed || tooLong || (online && !change);
  const save = async () => {
    if (disabled) return;
    Keyboard.dismiss();
    setSaving(true);
    try {
      await saveDeliveryAddressForm(userId, customer, draftId, {...base, address:{...base.address,comment:value}});
      if (online && change) await operation.submit(change);
      else onClose();
    } catch { setNotice('Не удалось сохранить черновик'); }
    finally { setSaving(false); }
  };
  const fields = (
    <Scroll keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:16,paddingBottom:24,gap:12}}>
      <Text style={{color:colors.text,fontSize:16,fontWeight:'600'}}>{deliveryAddressLabel(address)}</Text>
      {current.workingHours.from ? <Text style={{color:colors.muted}}>{current.workingHours.from} – {current.workingHours.to}</Text> : null}
      {notice ? <Text style={{color:colors.muted}}>{notice}{current.address.comment ? '\nВ адресе: '+current.address.comment : ''}</Text> : null}
      <View style={{borderBottomWidth:1,borderColor:colors.line}}>
        <Input accessibilityLabel="Комментарий" value={value} onChangeText={setValue} editable={!blocked} multiline
          placeholder="Комментарий" placeholderTextColor={colors.muted} textAlignVertical="top"
          style={{fontSize:16,color:colors.text,minHeight:88,maxHeight:148,paddingVertical:8}}/>
      </View>
      {tooLong || changed || operation.message ? <Text accessibilityLiveRegion="polite" style={{color:colors.text}}>
        {tooLong ? 'Вместе с часами работы допустимо до 500 символов.' : changed ? 'Адрес изменился. Откройте его заново.' : operation.message}
      </Text> : null}
      <Button mode="contained" loading={busy} disabled={disabled} onPress={save}>
        {online ? 'Сохранить в 1С' : 'Сохранить черновик на телефоне'}
      </Button>
    </Scroll>
  );
  if (inline) return fields;
  return <PickerBottomSheet styles={styles} visible title="Комментарий к адресу" titleIcon="comment-text-outline"
    topOffset={Math.max(42, height * .12)} preferredHeight={380} onClose={() => busy ? false : onClose()}>
    {fields}
  </PickerBottomSheet>;
}
