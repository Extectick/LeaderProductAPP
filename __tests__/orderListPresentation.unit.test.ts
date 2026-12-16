import { getOrderListDelivery, getOrderListPresentation, getOrderListProfit } from '../src/features/clientOrders/lib/orderListPresentation';
import { orderListExampleSections } from '../src/features/clientOrders/screen/mobile/orderListExamples';

const examples = orderListExampleSections.flatMap(section => section.data);
const order = (id: string) => {
  const example = examples.find(item => item.id === id);
  if (!example) throw new Error(`Missing example: ${id}`);
  return example.order;
};

test('shows the document address for delivery and a pickup label even when a saved address exists', () => {
  const delivery = order('display-delivery');
  expect(getOrderListDelivery(delivery)).toEqual({ text: 'Омск, ул. Ленина, 20', pickup: false });
  expect(getOrderListDelivery({ ...delivery, deliveryMethod: ' самовывоз ' })).toEqual({ text: 'Самовывоз', pickup: true });
  expect(getOrderListDelivery({ deliveryAddress: { address: '  Омск, ул. Мира, 5  ' } })).toEqual({ text: 'Омск, ул. Мира, 5', pickup: false });
  expect(getOrderListDelivery({ deliveryMethod: 'СиламиПеревозчика' })).toEqual({ text: 'Доставка', pickup: false });
  expect(getOrderListDelivery({})).toBeNull();
});

test.each([
  ['display-profit', '+ 1 650 ₽', '15,2%', 'success'],
  ['display-loss', '− 386,42 ₽', '-3,0%', 'danger'],
  ['display-zero-profit', '0 ₽', '0,0%', 'neutral'],
  ['display-stale-profit', '+ 1 650 ₽', '15,2%', 'success'],
])('formats the profit and markup separately for %s', (id, amountText, markupText, tone) => {
  const profit = getOrderListProfit(order(id));
  expect(profit?.amountText.replace(/\s/gu, ' ')).toBe(amountText);
  expect(profit).toMatchObject({ markupText, tone });
});

test('uses the legacy margin when the cost basis is missing and omits unknown markup', () => {
  const profitable = { ...order('display-profit'), profitBasisAmount: null };
  expect(getOrderListProfit({ ...profitable, profitabilityPercent: 20 })?.accessibilityLabel).toContain('Наценка 25,0%');
  expect(getOrderListProfit({ ...profitable, profitabilityPercent: null })?.markupText).toBeNull();
});

test('marks profit from a saved list and hides missing or invalid amounts', () => {
  const profitable = order('display-profit');
  expect(getOrderListProfit(profitable, true)?.accessibilityLabel).toMatch(/^Предыдущий расчёт прибыли/u);
  expect(getOrderListProfit(profitable, true)?.amountText).toBe(getOrderListProfit(profitable)?.amountText);
  expect(getOrderListProfit({ ...profitable, profitAvailable: false })).toBeNull();
  expect(getOrderListProfit({ ...profitable, profit: null })).toBeNull();
  expect(getOrderListProfit({ ...profitable, profit: Infinity })).toBeNull();
});

test.each(['status-READY_FOR_SUPPLY', 'status-AWAITING_SUPPLY', 'status-IN_RESERVE', 'status-legacy-sent', 'status-legacy-posted', 'sync-SYNCED'])(
  'folds technical and warehouse states into the manager stage (%s)', id => {
    expect(getOrderListPresentation(order(id), 'NOT_REQUESTED')).toMatchObject({ stage: { text: 'В работе' }, note: undefined });
  },
);

test('retains distinct shipping, payment and terminal stages', () => {
  expect(getOrderListPresentation(order('status-READY_FOR_SHIPMENT'), 'NOT_REQUESTED').stage.text).toBe('К отгрузке');
  expect(getOrderListPresentation(order('status-SHIPPING_IN_PROGRESS'), 'NOT_REQUESTED').stage.text).toBe('Отгружается');
  expect(getOrderListPresentation(order('status-PARTIAL'), 'NOT_REQUESTED').stage.text).toBe('Частично выполнен');
  expect(getOrderListPresentation(order('status-AWAITING_PAYMENT_AFTER_SHIPMENT'), 'NOT_REQUESTED')).toMatchObject({
    stage: { text: 'Ждёт оплату' }, note: { text: 'Оплата после отгрузки' },
  });
  expect(getOrderListPresentation(order('display-read-only'), 'NOT_REQUESTED').stage.text).toBe('Завершён');
  expect(getOrderListPresentation({ ...order('status-CANCELLED'), syncState: 'CANCEL_REQUESTED' }, 'NOT_REQUESTED').stage.text).toBe('Отмена запрошена');
});

test('shows one short reason without hiding the stage of the registered order', () => {
  expect(getOrderListPresentation(order('error-lines'), 'AVAILABLE')).toMatchObject({
    stage: { text: 'В работе' }, note: { text: 'Состав заказа в 1С отличается', tone: 'danger' },
  });
  expect(getOrderListPresentation(order('error-conflict'), 'ERROR')).toMatchObject({
    stage: { text: 'В работе' }, note: { text: 'Конфликт версий', tone: 'danger' },
  });
  expect(getOrderListPresentation(order('device-NEEDS_EDIT'), 'NOT_REQUESTED').note?.text).toBe('Адрес недоступен');
  expect(getOrderListPresentation(order('device-PRICE_REVIEW'), 'NOT_REQUESTED').note?.text).toBe('Цены изменились');
  expect(getOrderListPresentation(order('status-DEBT'), 'AVAILABLE').stage.text).toBe('Отгрузка запрещена');
});

test.each([
  ['device-SEND_ERROR', 'Ошибка отправки'],
  ['error-network', 'Ошибка отправки'],
  ['error-technical', 'Ошибка отправки'],
  ['error-no-details', 'Ошибка отправки'],
  ['error-stock', 'Недостаточно остатка'],
  ['error-address', 'Адрес недоступен'],
  ['error-price-type', 'Вид цены недоступен'],
  ['error-forbidden', 'Нет доступа к виду цены'],
  ['error-cancel', 'Ошибка отмены'],
])('shows a short notification for %s', (id, text) => {
  expect(getOrderListPresentation(order(id), 'NOT_REQUESTED').note).toEqual({ text, tone: 'danger' });
});

test('separates unposted documents in 1C from local drafts, stale readings and cancellations', () => {
  const unposted = order('error-posting');
  const expected = { stage: { text: 'Не проведен', tone: 'danger' }, note: { text: 'Ошибка проведения', tone: 'danger' } };
  expect(getOrderListPresentation(unposted, 'NOT_REQUESTED')).toMatchObject(expected);
  expect(getOrderListPresentation({ ...unposted, isPostedIn1c: undefined }, 'NOT_REQUESTED')).toMatchObject(expected);
  expect(getOrderListPresentation({ ...unposted, last1cError: null }, 'NOT_REQUESTED')).toMatchObject(expected);
  expect(getOrderListPresentation({ ...order('status-DRAFT'), isPostedIn1c: false }, 'NOT_REQUESTED')).toMatchObject({
    stage: { text: 'Черновик' }, note: undefined,
  });
  expect(getOrderListPresentation({ ...order('display-stale-status'), isPostedIn1c: false }, 'NOT_REQUESTED')).toMatchObject({
    stage: { text: 'Статус уточняется' }, note: undefined,
  });
  expect(getOrderListPresentation({ ...order('status-CANCELLED'), isPostedIn1c: false }, 'NOT_REQUESTED')).toMatchObject({
    stage: { text: 'Отменён' }, note: undefined,
  });
});

test('distinguishes an unsent queue, queued edits and verification of a device submission', () => {
  expect(getOrderListPresentation(order('sync-queue-position'), 'NOT_REQUESTED').stage.text).toBe('В очереди');
  expect(getOrderListPresentation({ ...order('sync-SYNCED'), syncState: 'QUEUED' }, 'NOT_REQUESTED')).toMatchObject({
    stage: { text: 'В работе' }, note: { text: 'Изменения в очереди' },
  });
  expect(getOrderListPresentation({ ...order('sync-SYNCED'), origin: 'device', offlineDraftStatus: 'ON_DEVICE' }, 'NOT_REQUESTED')).toMatchObject({
    stage: { text: 'В работе' }, note: { text: 'Изменения на телефоне' },
  });
  expect(getOrderListPresentation({ ...order('device-SENDING-accepted'), lastExportError: 'Предыдущая ошибка' }, 'NOT_REQUESTED')).toMatchObject({
    stage: { text: 'Отправка проверяется' }, note: undefined,
  });
});

test('does not imply that stale or unrecognised 1C states are confirmed', () => {
  expect(getOrderListPresentation(order('display-stale-status'), 'NOT_REQUESTED').stage.text).toBe('Статус уточняется');
  expect(getOrderListPresentation(order('status-unknown-onec'), 'NOT_REQUESTED').stage.text).toBe('Статус неизвестен');
});

test('classifies the card edge by the current stage and gives errors priority', () => {
  expect(getOrderListPresentation(order('status-DRAFT'), 'NOT_REQUESTED').edgeTone).toBe('neutral');
  expect(getOrderListPresentation(order('sync-queue-position'), 'NOT_REQUESTED').edgeTone).toBe('waiting');
  expect(getOrderListPresentation(order('status-AWAITING_PREPAYMENT_BEFORE_SHIPMENT'), 'NOT_REQUESTED').edgeTone).toBe('waiting');
  expect(getOrderListPresentation(order('status-SHIPPING_IN_PROGRESS'), 'NOT_REQUESTED').edgeTone).toBe('info');
  expect(getOrderListPresentation(order('display-read-only'), 'NOT_REQUESTED').edgeTone).toBe('success');
  expect(getOrderListPresentation(order('error-stock'), 'NOT_REQUESTED').edgeTone).toBe('danger');
  expect(getOrderListPresentation(order('display-read-only'), 'ERROR').edgeTone).toBe('danger');
});

test('highlights actionable invoices and hides sent and unrequested invoices', () => {
  const active = order('sync-SYNCED');
  for (const state of ['WAITING', 'QUEUED', 'SENDING'] as const) {
    expect(getOrderListPresentation(active, state).note?.text).toBe('Счёт готовится');
  }
  expect(getOrderListPresentation(active, 'AVAILABLE').note?.text).toBe('Счёт готов');
  expect(getOrderListPresentation(active, 'PARTIAL').note?.text).toBe('Счёт отправлен частично');
  expect(getOrderListPresentation(active, 'ERROR').note?.text).toBe('Ошибка счёта');
  expect(getOrderListPresentation(active, 'SENT').note).toBeUndefined();
  expect(getOrderListPresentation(active, 'NOT_REQUESTED').note).toBeUndefined();
});
