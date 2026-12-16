import type { ClientOrder, ClientOrderInvoiceState } from '@/utils/clientOrdersService';
import { STATUS_LABELS, SYNC_LABELS } from '../../clientOrdersShared';
import type { OfflineDraftStatus } from '../../offline/offlineOrdersDatabase';

export type OrderListExample = {
  id: string;
  label: string;
  order: ClientOrder;
  loading?: boolean;
};

type OrderExamplePatch = Partial<ClientOrder> & {
  offlineDraftStatus?: OfflineDraftStatus;
  inboxReceipt?: { accepted: boolean };
};

const date = '2026-12-12T11:00:00.000Z';
const baseOrder: ClientOrder = {
  guid: 'preview-order',
  number1c: 'ПР-000123',
  date1c: date,
  createdAt: date,
  deliveryDate: '2026-12-14',
  source: 'MANAGER_APP',
  origin: 'onec',
  revision: 1,
  status: 'CONFIRMED',
  syncState: 'SYNCED',
  counterparty: { guid: 'f1000000-preview', name: 'ООО «Макет»' },
  totalAmount: 12_480.5,
  currency: 'RUB',
  itemsCount: 6,
  items: [],
  events: [],
};

const localDraft: OrderExamplePatch = {
  number1c: null, date1c: null, origin: 'local', status: 'DRAFT', syncState: 'DRAFT',
};

function example(id: string, label: string, patch: OrderExamplePatch = {}, loading?: boolean): OrderListExample {
  return {
    id,
    label,
    order: { ...baseOrder, guid: `preview-order-${id}`, ...patch },
    ...(loading === undefined ? {} : { loading }),
  };
}

const orderStatuses = Object.entries(STATUS_LABELS).map(([status, label]) => {
  const patch: OrderExamplePatch = status === 'DRAFT' ? localDraft
    : status === 'QUEUED' ? { ...localDraft, syncState: 'QUEUED' }
    : status === 'DEBT' ? { ...localDraft, shipmentProhibited: true, debtReason: 'У контрагента есть просроченная задолженность.' }
    : {};
  return example(`status-${status}`, label, { ...patch, status });
});

const syncStatuses = Object.entries(SYNC_LABELS).map(([syncState, label]) => {
  const patch: OrderExamplePatch = syncState === 'DRAFT' || syncState === 'QUEUED'
    ? { ...localDraft, status: syncState }
    : syncState === 'SENT_TO_1C' ? { status: 'SENT_TO_1C' } : {};
  return example(`sync-${syncState}`, label, { ...patch, syncState });
});

const offlineLabels: Record<OfflineDraftStatus, string> = {
  ON_DEVICE: 'Черновик на устройстве',
  READY_TO_SEND: 'В очереди на устройстве',
  PRICE_REVIEW: 'Цены изменились',
  NEEDS_EDIT: 'Требует исправления',
  SENDING: 'Проверяется приём сервером',
  API_ACCEPTED: 'Принят сервером, обрабатывается',
  SEND_ERROR: 'Ошибка отправки с устройства',
};

const offlineErrors: Partial<Record<OfflineDraftStatus, string>> = {
  PRICE_REVIEW: 'Цены изменились. Проверьте позиции перед повторной отправкой.',
  NEEDS_EDIT: 'Адрес доставки больше недоступен. Обновите офлайн-данные и выберите значение заново.',
  SEND_ERROR: 'Связь с сервером прервалась. Изменения сохранены на устройстве.',
};

function deviceExample(status: OfflineDraftStatus, label: string, patch: OrderExamplePatch = {}) {
  return example(`device-${status}${patch.inboxReceipt?.accepted ? '-accepted' : ''}`, label, {
    ...localDraft,
    origin: 'device',
    offlineDraftStatus: status,
    lastExportError: offlineErrors[status],
    ...patch,
  });
}

const invoiceLabels: Record<ClientOrderInvoiceState, string> = {
  NOT_REQUESTED: 'Счёт не запрошен',
  WAITING: 'Счёт ожидает готовности',
  QUEUED: 'Счёт в очереди',
  SENDING: 'Счёт отправляется',
  AVAILABLE: 'Счёт готов к скачиванию',
  PARTIAL: 'Счёт отправлен частично',
  SENT: 'Счёт отправлен',
  ERROR: 'Ошибка счёта',
};

const invoiceStates = (Object.keys(invoiceLabels) as ClientOrderInvoiceState[]).map(invoiceState =>
  example(`invoice-${invoiceState}`, invoiceLabels[invoiceState], {
    invoiceState,
    invoiceRequested: invoiceState !== 'NOT_REQUESTED',
    invoiceDownloadAvailable: ['AVAILABLE', 'PARTIAL', 'SENT', 'ERROR'].includes(invoiceState),
  }),
);

const orderErrors = [
  example('error-stock', 'Недостаточно остатков', {
    ...localDraft, syncState: 'ERROR', lastExportError: 'Недостаточно доступного остатка по одной или нескольким позициям.',
  }),
  example('error-network', '1С недоступна', {
    ...localDraft, syncState: 'ERROR', lastExportError: '1С временно недоступна. Очередь повторит отправку автоматически.',
  }),
  example('error-posting', '1С не провела заказ', {
    status: 'SENT_TO_1C', syncState: 'SYNCED', isPostedIn1c: false,
    last1cError: '1С не смогла провести заказ. Проверьте реквизиты, товары и остатки, затем отправьте повторно.',
  }),
  example('error-conflict', 'Заказ изменён на сервере', {
    status: 'SENT_TO_1C', syncState: 'CONFLICT',
    lastExportError: 'Заказ изменён на сервере. Локальные изменения сохранены; сравните версии перед отправкой.',
  }),
  example('error-lines', 'Состав в 1С отличается', {
    status: 'SENT_TO_1C', syncState: 'ERROR',
    last1cError: 'Состав заказа в ответе 1С отличается от отправленного. Автоматическая отправка остановлена; требуется проверка документа.',
  }),
  example('error-address', 'Адрес больше недоступен', {
    ...localDraft, syncState: 'ERROR',
    lastExportError: 'Адрес доставки больше недоступен. Обновите офлайн-данные и выберите значение заново.',
  }),
  example('error-price-type', 'Вид цены больше недоступен', {
    ...localDraft, syncState: 'ERROR',
    lastExportError: 'Выбранный вид цены больше недоступен. Обновите список видов цен.',
  }),
  example('error-forbidden', 'Нет прав на вид цены', {
    ...localDraft, syncState: 'ERROR',
    lastExportError: 'Выбранный вид цены недоступен этому сотруднику.',
  }),
  example('error-cancel', '1С отклонила отмену', {
    syncState: 'CANCEL_REQUESTED', hasRealization: true,
    last1cError: 'Заказ уже отгружен. Отмените связанные документы в 1С.',
  }),
  example('error-technical', 'Техническая ошибка со скрытыми деталями', {
    ...localDraft, syncState: 'ERROR', lastExportError: 'HTTP 500: INTERNAL_ERROR',
  }),
  example('error-no-details', 'Ошибка без сообщения от 1С', { syncState: 'ERROR' }),
  example('error-rejected', 'Заказ отклонён без пояснения', { status: 'REJECTED' }),
];

const freshness = {
  source: 'verified-snapshot',
  checkedAt: date,
  stale: true,
  refreshPending: true,
  verificationRequired: true,
} satisfies NonNullable<ClientOrder['readState']>;

const displayExamples = [
  example('display-delivery', 'Доставка по адресу', {
    deliveryMethod: 'ДоКлиента', deliveryAddress: { fullAddress: 'Омск, ул. Ленина, 20' },
  }),
  example('display-pickup', 'Самовывоз', { deliveryMethod: 'Самовывоз' }),
  example('display-opening', 'Открытие заказа', {}, true),
  example('display-stale-status', 'Предыдущий статус ждёт проверки', { readState: freshness }),
  example('display-read-only', 'Закрытый заказ из 1С', { status: 'CLOSED', readOnly: true, hasRealization: true }),
  example('display-profit', 'Прибыль с наценкой', { profitAvailable: true, profit: 1_650, profitBasisAmount: 12_480.5 }),
  example('display-loss', 'Убыток', { profitAvailable: true, profit: -386.42, profitBasisAmount: 12_480.5 }),
  example('display-zero-profit', 'Нулевая прибыль', { profitAvailable: true, profit: 0, profitBasisAmount: 12_480.5 }),
  example('display-stale-profit', 'Предыдущий расчёт прибыли', {
    profitAvailable: true,
    profit: 1_650,
    profitBasisAmount: 12_480.5,
    profitFreshness: { source: 'profit-snapshot', status: 'stale', checkedAt: date, refreshPending: true },
  }),
  example('display-overflow', 'Длинное имя, большая сумма, счёт', {
    number1c: 'СИБ-ДЕМО-0000001234567',
    counterparty: {
      guid: 'f2000000-preview',
      name: 'ООО «Демонстрационный торговый дом с длинным наименованием»',
    },
    status: 'AWAITING_PREPAYMENT_BEFORE_SHIPMENT',
    deliveryMethod: 'ДоКлиента',
    deliveryAddress: { fullAddress: 'Омская область, рп Москаленки, ул. Комсомольская, д. 80, корпус 2' },
    totalAmount: 123_456_789.01,
    profitAvailable: true,
    profit: 1_234_567.89,
    profitBasisAmount: 123_456_789.01,
    itemsCount: 1248,
    invoiceRequested: true,
    invoiceState: 'SENT',
    latestInvoiceVersion: 12,
  }),
  example('display-empty', 'Пустой черновик', {
    ...localDraft, counterparty: null, totalAmount: 0, itemsCount: 0, deliveryDate: null,
  }),
];

export const orderListExampleSections: { title: string; data: OrderListExample[] }[] = [
  {
    title: 'Статусы заказа',
    data: [
      ...orderStatuses,
      example('status-legacy-sent', 'Отправлен · старый код SENT', { status: 'SENT' }),
      example('status-legacy-posted', 'Проведён · старый код POSTED', { status: 'POSTED', isPostedIn1c: true }),
      example('status-unknown-onec', 'Нестандартный статус из 1С', { status: '', currentState1c: 'На сборке у логиста' }),
    ],
  },
  {
    title: 'Синхронизация',
    data: [
      ...syncStatuses,
      example('sync-queue-position', 'Место в очереди', { ...localDraft, syncState: 'QUEUED', status: 'QUEUED', queuePosition: 12 }),
    ],
  },
  {
    title: 'Черновики на устройстве',
    data: [
      ...(Object.keys(offlineLabels) as OfflineDraftStatus[]).map(status => deviceExample(status, offlineLabels[status])),
      deviceExample('SENDING', 'Сервер принял заказ, проверяется 1С', { inboxReceipt: { accepted: true } }),
    ],
  },
  {
    title: 'Ошибки и предупреждения',
    data: orderErrors,
  },
  {
    title: 'Счета',
    data: [
      ...invoiceStates,
      example('invoice-request-pending', 'Ожидается ответ на запрос счёта', { invoiceRequestPending: true }),
      example('invoice-versions', 'Несколько версий счёта', {
        invoiceRequested: true, invoiceState: 'AVAILABLE', invoiceDownloadAvailable: true, invoiceCount: 2, latestInvoiceVersion: 2,
      }),
    ],
  },
  {
    title: 'Загрузка, суммы и длинные значения',
    data: displayExamples,
  },
];
