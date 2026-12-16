import type { ClientOrdersTodaySummary } from '@/utils/clientOrdersService';
import { startForegroundPoll } from './foregroundPoll';

type Options = {
  currentDate: string;
  readDate: () => string;
  onDayChange: (date: string) => void;
  hasNewOrders: () => boolean;
  canReuse: () => boolean;
  refresh: () => Promise<ClientOrdersTodaySummary | null>;
};

// Still check the calendar and mutations every minute. After two identical
// verified reads, skip one remote read, and at most two after the next match.
// Receipt times and recalculation timestamps are not business changes.
export function startOrderSummaryPolling(options: Options) {
  let previous: string | undefined;
  let idle = 0;
  let skip = 0;
  return startForegroundPoll({
    interval: 60_000,
    initialDelay: options.canReuse() ? 60_000 : 0,
    async poll(_signal, resumed) {
      const today = options.readDate();
      if (today !== options.currentDate) {
        options.onDayChange(today);
        return;
      }
      if (!resumed && skip > 0 && !options.hasNewOrders()) {
        skip--;
        return;
      }
      const result = await options.refresh();
      const key = result && !result.refreshPending && !result.stale ? JSON.stringify([
        result.date, result.ordersCount, result.clientsCount, result.totalAmount,
        result.profit, result.profitAvailable, result.profitBasisAmount, result.profitabilityPercent,
        result.missingReceiptPriceCount, result.skippedReceiptPriceCount,
      ]) : undefined;
      idle = key && key === previous ? Math.min(2, idle + 1) : 0;
      previous = key;
      skip = idle;
    },
  });
}
