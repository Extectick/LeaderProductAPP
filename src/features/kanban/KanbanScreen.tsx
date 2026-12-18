import { AppWorkspaceHeader } from '@/components/ui/AppWorkspaceHeader';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOptionalLastServiceRoute } from '@/src/features/navigation/LastServiceRouteContext';
import { UserAvatar } from '@/components/Profile/UserAvatar';
import { Colors, type ThemeKey } from '@/constants/Colors';
import { AuthContext } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { httpRequest } from '@/src/shared/api/httpClient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { uuid } from 'expo';
import { useCallback, useContext, useRef, useState } from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions,
} from 'react-native';
import { ActivityIndicator } from 'react-native-paper';
import { Draggable, DropColumn } from './KanbanDrag';
import { connectKanban } from './kanbanSocket';

type Column = { key: string; title: string };
type Person = { id: number; name: string; avatarUrl: string | null; assignable: boolean };
type Fields = { title: string; description: string; columnKey: string; assigneeId: number | null };
type Task = Fields & { id: number; revision: number };
type Board = { columns: Column[]; tasks: Task[]; people: Person[] };
type Draft = Fields & { previous?: Task; requestId?: string };
type Palette = (typeof Colors)[ThemeKey];

export default function KanbanScreen() {
  const auth = useContext(AuthContext);
  const userId = Number(auth?.profile?.id);
  return auth?.isAuthenticated && userId > 0 ? <KanbanBoard key={userId} userId={userId} /> : null;
}

function KanbanBoard({ userId }: { userId: number }) {
  const { theme } = useTheme();
  const colors = Colors[theme as ThemeKey] ?? Colors.light;
  const { width } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const router = useRouter();
  const lastService = useOptionalLastServiceRoute();
  const [boardWidth, setBoardWidth] = useState(width);
  const wide = boardWidth >= 900;
  const [board, setBoard] = useState<Board | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const active = useRef(false);
  const dragging = useRef(false);
  const dirty = useRef(false);
  const pending = useRef(false);
  const readRef = useRef<AbortController | null>(null);
  const retry = useRef<ReturnType<typeof setTimeout> | null>(null);

  const deny = useCallback(() => {
    readRef.current?.abort();
    readRef.current = null;
    dirty.current = false;
    if (retry.current) clearTimeout(retry.current);
    retry.current = null;
    setBoard(null);
    setDraft(null);
    setLoadError('Доступ к канбану выдаёт администратор.');
  }, []);

  const load = useCallback(async function refresh() {
    if (!active.current) return;
    dirty.current = true;
    if (pending.current || dragging.current || readRef.current) return;
    dirty.current = false;
    if (retry.current) clearTimeout(retry.current);
    retry.current = null;
    const controller = new AbortController();
    readRef.current = controller;
    try {
      const response = await httpRequest<undefined, Board>('/api/kanban', { expectedUserId: userId, signal: controller.signal });
      if (controller.signal.aborted) return;
      if ([401, 403, 404].includes(response.status)) {
        deny();
      } else if (response.ok && response.data) {
        if (dragging.current) {
          dirty.current = true;
          return;
        }
        setBoard(response.data);
        setLoadError('');
      } else {
        setLoadError('Не удалось загрузить доску. Ожидаем подключения.');
        retry.current = setTimeout(() => void refresh(), 5_000);
      }
    } finally {
      if (readRef.current === controller) {
        readRef.current = null;
        if (dirty.current && !dragging.current) void refresh();
      }
    }
  }, [deny, userId]);

  useFocusEffect(useCallback(() => {
    active.current = true;
    void load();
    const connection = connectKanban(userId, () => void load(), deny);
    return () => {
      active.current = false;
      dragging.current = false;
      connection.disconnect();
      readRef.current?.abort();
      readRef.current = null;
      dirty.current = false;
      if (retry.current) clearTimeout(retry.current);
      retry.current = null;
    };
  }, [deny, load, userId]));

  function onDragChange(value: boolean) {
    dragging.current = value;
    if (!value && dirty.current) void load();
  }

  async function save(input: Partial<Fields> & { requestId?: string }, previous?: Task, closeEditor = false) {
    if (pending.current) return;
    pending.current = true;
    readRef.current?.abort();
    readRef.current = null;
    setBusy(true);
    setError('');
    try {
      const response = await httpRequest<Partial<Fields> & { revision?: number; requestId?: string }, Task>(
        previous ? `/api/kanban/tasks/${previous.id}` : '/api/kanban/tasks',
        { expectedUserId: userId, method: previous ? 'PATCH' : 'POST', body: { ...input, revision: previous?.revision } },
      );
      const task = response.data;
      if (response.ok && task) {
        setBoard((current) => current && ({
          ...current,
          tasks: previous ? current.tasks.map((item) => item.id === task.id ? task : item) : [task, ...current.tasks],
        }));
        if (closeEditor) setDraft(null);
      } else {
        setError(response.message || 'Не удалось сохранить задачу.');
        if ([401, 403, 404].includes(response.status)) {
          deny();
        }
        if (response.status === 409 && closeEditor) setDraft(null);
      }
    } finally {
      pending.current = false;
      setBusy(false);
      void load();
    }
  }

  function submit() {
    if (!draft) return;
    const { previous, requestId, ...fields } = draft;
    const input: Partial<Fields> = { ...fields, title: fields.title.trim() };
    if (!input.title) return;
    if (previous && fields.assigneeId === previous.assigneeId) delete input.assigneeId;
    void save({ ...input, requestId }, previous, true);
  }

  return (
    <View style={[styles.page, { backgroundColor: colors.background, paddingTop: top, paddingBottom: bottom }]}>
      <View style={[styles.header, { borderBottomColor: colors.inputBorder }]}>
        <AppWorkspaceHeader colors={{ panel: colors.cardBackground, text: colors.text, muted: colors.secondaryText }} contentSurface="plain"
          leading={<Action label="К сервисам" icon="arrow-back" iconOnly colors={colors} onPress={() => {
            lastService?.clearLastServiceRoute();
            router.replace('/services');
          }} />}>
          <Text accessibilityRole="header" style={[styles.pageTitle, { color: colors.text }]}>Канбан</Text>
        </AppWorkspaceHeader>
      </View>
      {!board ? (
        <View style={styles.center}>
          {loadError ? <Text accessibilityRole="alert" style={{ color: colors.text }}>{loadError}</Text>
            : <ActivityIndicator color={colors.tint} accessibilityLabel="Загружаем канбан" />}
        </View>
      ) : (
        <>
          {!draft && error ? (
            <Text accessibilityLiveRegion="polite" style={[styles.feedback, { color: colors.error }]}>{error}</Text>
          ) : null}
          <ScrollView horizontal onLayout={(event) => setBoardWidth(event.nativeEvent.layout.width)} style={styles.board} contentContainerStyle={styles.columns} showsHorizontalScrollIndicator>
            {board.columns.map((column, index) => {
              const tasks = board.tasks.filter((task) => task.columnKey === column.key);
              const statusColor = [colors.secondaryText, colors.tint, colors.success][index] ?? colors.secondaryText;
              return (
                <View key={column.key} style={[
                  styles.column, { width: wide ? Math.max(270, (boardWidth - 24 - 12 * (board.columns.length - 1)) / board.columns.length) : Math.max(180, Math.min(boardWidth - 44, 345)),
                    borderColor: colors.inputBorder, backgroundColor: colors.cardBackground },
                ]}>
                  <DropColumn onDropTask={(id) => {
                    const task = board.tasks.find((item) => item.id === id);
                    if (task && task.columnKey !== column.key) void save({ columnKey: column.key }, task);
                  }}>
                    <View style={styles.columnHeader}>
                      <View style={[styles.dot, { backgroundColor: statusColor }]} />
                      <Text accessibilityRole="header" style={{ color: colors.text, fontWeight: '700', fontSize: 16 }}>{column.title}</Text>
                      <Text style={[styles.count, { color: colors.secondaryText }]}>{tasks.length}</Text>
                      {column.key === 'new' ? (
                        <Action label="Новая задача" icon="add" compact colors={colors} disabled={busy} onPress={() => {
                          setError('');
                          setDraft({ title: '', description: '', columnKey: column.key, assigneeId: null, requestId: uuid.v4() });
                        }} />
                      ) : null}
                    </View>
                    <ScrollView nestedScrollEnabled contentContainerStyle={styles.cards}>
                      {tasks.length === 0 ? <Text style={{ color: colors.secondaryText }}>Пока нет задач</Text> : null}
                      {tasks.map((task) => (
                        <Draggable key={task.id} id={task.id} onDragChange={onDragChange}>
                          <Pressable accessibilityRole="button" disabled={busy} onPress={() => {
                            setError('');
                            setDraft({ title: task.title, description: task.description,
                              columnKey: task.columnKey, assigneeId: task.assigneeId, previous: task });
                          }} style={({ pressed }) => [
                            styles.task, { borderColor: colors.inputBorder, backgroundColor: colors.background, opacity: pressed ? 0.75 : 1 },
                          ]}>
                            <Text style={[styles.taskTitle, { color: colors.text }]}>{task.title}</Text>
                            {task.description ? <Text numberOfLines={3} style={{ color: colors.secondaryText }}>{task.description}</Text> : null}
                            <Assignee person={board.people.find((person) => person.id === task.assigneeId)} colors={colors} />
                          </Pressable>
                        </Draggable>
                      ))}
                    </ScrollView>
                  </DropColumn>
                </View>
              );
            })}
          </ScrollView>
        </>
      )}
      {draft && board ? <TaskEditor draft={draft} setDraft={setDraft} board={board} colors={colors} busy={busy} error={error}
        onClose={() => { if (!pending.current) setDraft(null); }} onSubmit={submit} /> : null}
    </View>
  );
}

function TaskEditor({ draft, setDraft, board, colors, busy, error, onClose, onSubmit }: {
  draft: Draft; setDraft: (draft: Draft) => void; board: Board; colors: Palette; busy: boolean; error: string;
  onClose: () => void; onSubmit: () => void;
}) {
  const [search, setSearch] = useState('');
  const query = search.trim().toLocaleLowerCase('ru');
  const selected = board.people.find((person) => person.id === draft.assigneeId);
  const people = board.people.filter((person) => person.assignable && person.name.toLocaleLowerCase('ru').includes(query)).slice(0, 30);
  const fieldStyle = [styles.input, { color: colors.text, backgroundColor: colors.inputBackground, borderColor: colors.inputBorder }];
  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View accessibilityViewIsModal style={[styles.dialog, { backgroundColor: colors.cardBackground }]}>
          <View style={styles.dialogHeader}>
            <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>{draft.previous ? 'Редактировать задачу' : 'Новая задача'}</Text>
            <Action label="Закрыть" colors={colors} disabled={busy} onPress={onClose} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.form}>
            <Text style={{ color: colors.text }}>Название</Text>
            <TextInput accessibilityLabel="Название" value={draft.title} maxLength={160} editable={!busy}
              onChangeText={(title) => setDraft({ ...draft, title })} style={fieldStyle} />
            <Text style={{ color: colors.text }}>Описание</Text>
            <TextInput accessibilityLabel="Описание" value={draft.description} maxLength={4000} multiline editable={!busy}
              onChangeText={(description) => setDraft({ ...draft, description })} style={[...fieldStyle, styles.description]} />
            <Text style={{ color: colors.text }}>Колонка</Text>
            <View style={styles.options}>
              {board.columns.map((column) => (
                <Action key={column.key} label={column.title} colors={colors} selected={column.key === draft.columnKey} disabled={busy}
                  onPress={() => setDraft({ ...draft, columnKey: column.key })} />
              ))}
            </View>
            <Text style={{ color: colors.text }}>Исполнитель</Text>
            <Assignee person={selected} colors={colors} />
            <TextInput accessibilityLabel="Поиск сотрудника" placeholder="Поиск сотрудника" placeholderTextColor={colors.placeholder}
              value={search} onChangeText={setSearch} editable={!busy} style={fieldStyle} />
            <View style={styles.options}>
              <Action label="Без исполнителя" colors={colors} selected={draft.assigneeId === null} disabled={busy}
                onPress={() => setDraft({ ...draft, assigneeId: null })} />
              {people.map((person) => (
                <Action key={person.id} label={person.name} colors={colors} selected={person.id === draft.assigneeId} disabled={busy}
                  onPress={() => { setDraft({ ...draft, assigneeId: person.id }); setSearch(''); }} />
              ))}
            </View>
            {people.length === 0 ? <Text style={{ color: colors.secondaryText }}>Сотрудники не найдены</Text> : null}
            {error ? <Text accessibilityRole="alert" style={{ color: colors.error }}>{error}</Text> : null}
          </ScrollView>
          <View style={styles.dialogFooter}>
            <Action label={busy ? 'Сохраняем…' : 'Сохранить'} primary colors={colors} disabled={busy || !draft.title.trim()} onPress={onSubmit} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Assignee({ person, colors }: { person?: Person; colors: Palette }) {
  return (
    <View style={styles.assignee}>
      {person ? <UserAvatar identityKey={person.id} uri={person.avatarUrl} size={24}
        initials={person.name.split(' ').slice(0, 2).map((part) => part[0]).join('')} /> : null}
      <Text numberOfLines={1} style={{ color: colors.secondaryText, flexShrink: 1 }}>
        {person?.name ?? 'Без исполнителя'}
      </Text>
    </View>
  );
}

function Action({ label, icon, colors, selected, primary, disabled, compact, iconOnly, onPress }: {
  label: string; icon?: keyof typeof Ionicons.glyphMap; colors: Palette; selected?: boolean;
  primary?: boolean; disabled?: boolean; compact?: boolean; iconOnly?: boolean; onPress: () => void;
}) {
  const foreground = primary ? colors.buttonText : selected ? colors.tint : colors.text;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.action, compact && styles.compactAction, iconOnly && styles.iconAction, {
        backgroundColor: primary ? colors.button : colors.cardBackground,
        borderColor: primary || selected ? colors.tint : colors.inputBorder,
        opacity: disabled ? 0.5 : pressed ? 0.75 : 1,
      }]}>
      {icon ? <Ionicons name={icon} size={17} color={foreground} /> : null}
      {iconOnly ? null : <Text style={{ color: foreground, fontWeight: '600', fontSize: compact ? 12 : 14 }}>{label}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, gap: 12 },
  header: { borderBottomWidth: StyleSheet.hairlineWidth },
  pageTitle: { fontSize: 20, fontWeight: '700' },
  feedback: { paddingHorizontal: 12, paddingBottom: 8 },
  board: { flex: 1 },
  columns: { padding: 12, gap: 12 },
  column: { borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
  columnHeader: { flexDirection: 'row', alignItems: 'center', gap: 7, padding: 10, minHeight: 56 },
  count: { marginRight: 'auto', fontVariant: ['tabular-nums'] },
  dot: { width: 8, height: 8, borderRadius: 4 },
  cards: { gap: 8, paddingHorizontal: 10, paddingBottom: 12 },
  task: { borderWidth: 1, borderRadius: 10, padding: 12, gap: 8 },
  taskTitle: { fontSize: 15, fontWeight: '700' },
  assignee: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 24 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 10, borderRadius: 9, borderWidth: 1 },
  compactAction: { minHeight: 34, paddingHorizontal: 7, gap: 4 },
  iconAction: { width: 40, paddingHorizontal: 0, justifyContent: 'center', borderRadius: 20 },
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 12, backgroundColor: '#0008' },
  dialog: { width: '100%', maxWidth: 560, maxHeight: '95%', flexShrink: 1, borderRadius: 16, overflow: 'hidden' },
  dialogHeader: { padding: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  heading: { fontSize: 19, fontWeight: '700', flexShrink: 1 },
  form: { paddingHorizontal: 14, gap: 10 },
  input: { minHeight: 42, borderWidth: 1, borderRadius: 8, padding: 9, fontSize: 15 },
  description: { minHeight: 82, textAlignVertical: 'top' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  dialogFooter: { alignItems: 'flex-end', padding: 14 },
});
