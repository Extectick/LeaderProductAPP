import { Platform } from 'react-native';
import { extractAppErrorFrames, redactDiagnosticText } from '@/src/shared/monitoring/privacy';
import { getAppVersionInfo } from '@/utils/appVersion';

const uuidPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const identifierPattern = /^[a-z0-9_-]{1,96}$/i;

export type OrderListDiagnostic = ReturnType<typeof describeOrderListFailure>;

export function describeOrderListFailure(error: unknown, operation: 'list' | 'settings' | 'action') {
  const failure = error && typeof error === 'object' ? error as {
    status?: unknown; code?: unknown; diagnosticId?: unknown; requestId?: unknown;
    durationMs?: unknown; gatewayResponse?: unknown; stack?: unknown;
  } : {};
  return {
    operation,
    occurredAt: new Date().toISOString(),
    status: typeof failure.status === 'number' && Number.isInteger(failure.status) && failure.status >= 0 && failure.status <= 599
      ? failure.status : undefined,
    code: typeof failure.code === 'string' && identifierPattern.test(failure.code) ? failure.code : undefined,
    diagnosticId: typeof failure.diagnosticId === 'string' && uuidPattern.test(failure.diagnosticId) ? failure.diagnosticId : undefined,
    requestId: typeof failure.requestId === 'string' && identifierPattern.test(failure.requestId) ? failure.requestId : undefined,
    durationMs: typeof failure.durationMs === 'number' && Number.isFinite(failure.durationMs) && failure.durationMs >= 0
      ? Math.round(failure.durationMs) : undefined,
    gatewayResponse: failure.gatewayResponse === true,
    jsFrames: extractAppErrorFrames(null, failure.stack).jsFrames,
  };
}

const operationLabels = {
  list: 'Загрузка списка заказов (GET /api/client-orders)',
  settings: 'Загрузка настроек заказов (GET /api/client-orders/settings)',
  action: 'Действие в списке заказов',
};

export function formatOrderListDiagnostic(diagnostic: OrderListDiagnostic, summary: string, userId: number | undefined, serverReport: string | null) {
  const version = getAppVersionInfo();
  return [
    'Диагностика сервиса «Заказы клиентов»',
    `Время сбоя (UTC): ${diagnostic.occurredAt}`,
    userId && `Пользователь: ID ${userId}`,
    'Экран: /services/client_orders',
    `Операция: ${operationLabels[diagnostic.operation]}`,
    `Приложение: ${version.fullVersionLabel}${version.nativeBuild ? ` (сборка ${version.nativeBuild})` : ''}`,
    version.runtimeVersion && `Runtime: ${version.runtimeVersion}`,
    version.updateId && `OTA: ${version.updateId}`,
    `Платформа: ${Platform.OS} ${Platform.Version}`,
    `Сообщение: ${redactDiagnosticText(summary)}`,
    diagnostic.status !== undefined && (diagnostic.status === 0 ? 'HTTP: ответа нет' : `HTTP: ${diagnostic.status}`),
    diagnostic.code && `Код: ${diagnostic.code}`,
    diagnostic.gatewayResponse && 'Получена страница ошибки шлюза.',
    diagnostic.durationMs !== undefined && `Запрос: ${diagnostic.durationMs} мс`,
    diagnostic.requestId && `ID запроса: ${diagnostic.requestId}`,
    diagnostic.diagnosticId && `ID диагностики: ${diagnostic.diagnosticId}`,
    diagnostic.jsFrames.length > 0 && `Позиции в JS: ${diagnostic.jsFrames.join(', ')}`,
    serverReport ? `\nДиагностика сервера\n${serverReport}` : diagnostic.diagnosticId && 'Отчёт сервера сейчас недоступен.',
  ].filter(Boolean).join('\n');
}
