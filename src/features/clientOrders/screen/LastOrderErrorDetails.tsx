import React from 'react';
import { Button, Text } from 'react-native-paper';
import { readLastOrderLoopReport } from './orderLoopReport';

export function LastOrderErrorDetails() {
  const [details, setDetails] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const show = async () => {
    if (details) { setDetails(null); return; }
    setLoading(true);
    try {
      setDetails(await readLastOrderLoopReport() ?? 'В недавнем журнале устройства такой ошибки нет.');
    } catch {
      setDetails('Не удалось прочитать журнал устройства.');
    } finally {
      setLoading(false);
    }
  };
  return <>
    <Button onPress={show} loading={loading} disabled={loading}>
      {details ? 'Скрыть подробности' : 'Последняя ошибка экрана заказов'}
    </Button>
    {details && <Text selectable>{details}</Text>}
  </>;
}
