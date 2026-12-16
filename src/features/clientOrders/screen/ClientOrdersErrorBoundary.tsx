import React from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';
import { AuthContext } from '@/context/AuthContext';
import { captureException } from '@/src/shared/monitoring';
import { extractAppErrorFrames, redactDiagnosticText } from '@/src/shared/monitoring/privacy';
import { getServerStatus } from '@/src/shared/network/serverStatus';
import { getAppVersionInfo } from '@/utils/appVersion';
import * as Updates from 'expo-updates';
import { OrderLoopStageContext, type OrderLoopStage } from './orderLoopStage';
import { OrderScreenFailed } from './orderErrorRecovery';

type ErrorBoundaryProps = {
  children: React.ReactNode;
  onExit: () => void;
};

type ErrorBoundaryState = {
  error: Error | null;
};

export class ClientOrdersErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  static contextType = AuthContext;

  state: ErrorBoundaryState = { error: null };
  private report = '';
  private lastStage: OrderLoopStage = 'unknown';
  private recordStage = (stage: OrderLoopStage) => { this.lastStage = stage; };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    const auth = this.context as React.ContextType<typeof AuthContext>;
    const profile = auth?.isAuthenticated ? auth.profile : null;
    const name = [profile?.lastName, profile?.firstName, profile?.middleName]
      .filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
    const user = [name ? redactDiagnosticText(name).slice(0, 160) : null, profile?.id ? `ID ${profile.id}` : null]
      .filter(Boolean).join(', ');
    const version = getAppVersionInfo();
    const { components, jsFrames } = extractAppErrorFrames(info.componentStack, error.stack);
    this.report = [
      'Ошибка в сервисе «Заказы клиентов»',
      `Время сбоя (UTC): ${new Date().toISOString()}`,
      `Пользователь: ${user || 'не определён'}`,
      `Экран: /services/client_orders (${this.lastStage})`,
      `Приложение: ${version.fullVersionLabel}${version.nativeBuild ? ` (сборка ${version.nativeBuild})` : ''}`,
      version.runtimeVersion && `Runtime: ${version.runtimeVersion}`,
      `OTA: ${version.updateId || version.otaLabel || 'встроенная сборка'}`,
      Updates.channel && `Канал: ${Updates.channel}`,
      __DEV__ && 'Режим: разработка',
      `Платформа: ${[Platform.OS, Platform.Version].filter(Boolean).join(' ')}`,
      `Связь с сервером: ${getServerStatus().isReachable ? 'онлайн' : 'оффлайн'}`,
      `Ошибка: ${redactDiagnosticText(error.name || 'Error')}: ${redactDiagnosticText(error.message || 'Произошла ошибка интерфейса.')}`,
      components.length > 0 && `Компоненты React: ${components.join(' → ')}`,
      jsFrames.length > 0 && `Позиции в JS: ${jsFrames.join(', ')}`,
    ].filter(Boolean).join('\n');
    captureException(error, { contexts: { react_native_context: { componentStack: info.componentStack } }, source: 'router_error_boundary', extra: { orderUpdateId: Updates.updateId } }, { screen: 'orders', stage: this.lastStage, componentStack: info.componentStack });
  }

  private readonly screenFailed = () => this.state.error !== null;

  render() {
    if (!this.state.error) return (
      <OrderScreenFailed.Provider value={this.screenFailed}>
        <OrderLoopStageContext.Provider value={this.recordStage}>{this.props.children}</OrderLoopStageContext.Provider>
      </OrderScreenFailed.Provider>
    );

    return (
      <OrdersErrorScreen
        message={redactDiagnosticText(this.state.error.message || 'Произошла ошибка интерфейса.')}
        getReport={() => this.report}
        onRetry={() => {
          this.lastStage = 'unknown';
          this.report = '';
          this.setState({ error: null });
        }}
        onExit={this.props.onExit}
      />
    );
  }
}

function OrdersErrorScreen({ message, getReport, onRetry, onExit }: {
  message: string;
  getReport: () => string;
  onRetry: () => void;
  onExit: () => void;
}) {
  const colors = useAppSurfaceTheme();
  const insets = React.useContext(SafeAreaInsetsContext);
  const [copyState, setCopyState] = React.useState<'idle' | 'copied' | 'failed'>('idle');

  const copyMessage = async () => {
    try {
      const copied = await Clipboard.setStringAsync(getReport() || message);
      setCopyState(copied === false ? 'failed' : 'copied');
    } catch {
      setCopyState('failed');
    }
  };

  return (
    <View
      testID="orders-error-screen"
      style={[styles.root, {
        backgroundColor: colors.background,
        paddingTop: insets?.top ?? 0,
        paddingBottom: insets?.bottom ?? 0,
      }]}
    >
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.content}>
          <Ionicons name="alert-circle-outline" size={29} color={colors.danger} accessible={false} />
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
            Не удалось открыть заказы клиентов
          </Text>
          <Text testID="orders-error-message" selectable style={[styles.message, { color: colors.muted }]}>
            {message}
          </Text>
          <Pressable
            testID="orders-error-copy"
            accessibilityRole="button"
            onPress={() => void copyMessage()}
            style={({ pressed }) => [styles.inlineAction, pressed && styles.pressed]}
          >
            <Ionicons name={copyState === 'copied' ? 'checkmark-outline' : 'copy-outline'} size={17} color={colors.accentText} />
            <Text accessibilityLiveRegion="polite" style={[styles.actionLabel, { color: colors.accentText }]}>
              {copyState === 'copied' ? 'Скопировано' : 'Копировать сообщение'}
            </Text>
          </Pressable>
          {copyState === 'failed' ? (
            <Text accessibilityLiveRegion="polite" style={[styles.details, { color: colors.danger }]}>
              Не удалось скопировать сообщение.
            </Text>
          ) : null}
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <Pressable
          testID="orders-error-retry"
          accessibilityRole="button"
          onPress={onRetry}
          style={({ pressed }) => [styles.primaryButton, { backgroundColor: colors.accentText }, pressed && styles.pressed]}
        >
          <Text style={[styles.primaryLabel, { color: colors.dark ? colors.background : '#FFFFFF' }]}>Вернуться в заказы</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={onExit}
          style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
        >
          <Text style={[styles.actionLabel, { color: colors.accentText }]}>В каталог сервисов</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1, minHeight: 0 },
  scrollContent: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 24 },
  content: { alignSelf: 'center', width: '100%', maxWidth: 520, gap: 12 },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '600' },
  message: { fontSize: 15, lineHeight: 22 },
  inlineAction: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  actionLabel: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  details: { fontSize: 13, lineHeight: 19 },
  footer: { alignSelf: 'center', width: '100%', maxWidth: 568, paddingHorizontal: 24, paddingBottom: 8, gap: 2 },
  primaryButton: { minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 8 },
  primaryLabel: { fontSize: 15, lineHeight: 21, fontWeight: '600', textAlign: 'center' },
  secondaryButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
});
