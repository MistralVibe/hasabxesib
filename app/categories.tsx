import React, { useMemo, useRef, useState } from 'react';
import {
  Alert, Modal, Pressable, ScrollView, StyleProp, StyleSheet, Text, TextInput, View,
  type ScrollViewInstance, type ViewStyle,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useShallow } from 'zustand/react/shallow';
import { useTheme } from '@/theme/ThemeProvider';
import { useI18n, type TranslationPath } from '@/i18n';
import { useCategoryLabel } from '@/hooks/useCategoryLabel';
import { useDataStore } from '@/stores/useDataStore';
import {
  CATEGORY_NAME_MAX_LENGTH, planCategoryDeletion, validateCategoryName,
  type CategoryDeletionPlan, type CategoryEdit,
} from '@/domain/categories';
import { CATEGORY_COLORS, CATEGORY_ICONS } from '@/domain/categoryStyle';
import { Category, TransactionType } from '@/domain/types';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Button } from '@/components/ui/Button';
import { CHIP_HIT_SLOP, DOT_HIT_SLOP, ICON_HIT_SLOP, PRESSED_OPACITY, ROW_HIT_SLOP } from '@/components/ui/press';
import { useKeyboardInset } from '@/hooks/useKeyboardInset';
import { useKeepFocusedInputAboveKeyboard } from '@/hooks/useKeepFocusedInputAboveKeyboard';

type Mode = 'list' | 'editor';

/** The slice of the i18n context the text helpers below need. */
export type Translate = (path: TranslationPath, params?: Record<string, string | number>) => string;

/** Validation messages, each rendered next to the field it belongs to. */
type FormErrors = {
  name?: string;
  /** Errors reported by the store that have no single offending field. */
  general?: string;
};

/**
 * The screen's scroll insets (the Accounts screen's): 6 under the header, and
 * the prototype's 26 under the last control plus whatever the keyboard covers.
 */
const SCROLL_TOP = 6;
const SCROLL_BOTTOM = 26;

// — text helpers: the screen's words, pure so the rules can be tested —

/** A category's type in the screen's own words: the group it is listed under. */
export function categoryTypeName(t: Translate, type: TransactionType): string {
  return type === 'income' ? t('categoryManager.income') : t('categoryManager.expenses');
}

/**
 * What uses the category, as the deletion texts name it: the transactions and
 * the recurring rules, joined by "and", a count of one in its "one" form and a
 * kind with a zero count left out.
 */
export function usedByText(t: Translate, transactionCount: number, recurringRuleCount: number): string {
  const parts: string[] = [];
  if (transactionCount > 0) {
    parts.push(transactionCount === 1
      ? t('categoryManager.usedByTransactionsOne')
      : t('categoryManager.usedByTransactions', { count: transactionCount }));
  }
  if (recurringRuleCount > 0) {
    parts.push(recurringRuleCount === 1
      ? t('categoryManager.usedByRulesOne')
      : t('categoryManager.usedByRules', { count: recurringRuleCount }));
  }
  return parts.join(` ${t('common.and')} `);
}

/** The move sheet's body: where the used-by items go, and that the budget goes with the category. */
export function moveBodyText(t: Translate, transactionCount: number, recurringRuleCount: number, name: string): string {
  return t('categoryManager.moveBody', { items: usedByText(t, transactionCount, recurringRuleCount), name });
}

/**
 * What the editor's delete button offers for the plan: the caption instead of a
 * button when the type would be left with no category, the confirmation (which
 * names the budget that goes with it) when nothing uses the category, or the
 * move sheet when it is used.
 */
export type CategoryDeleteAction =
  | { kind: 'blocked'; caption: string }
  | { kind: 'confirm'; body: string }
  | { kind: 'move' };

export function deleteActionFor(t: Translate, plan: CategoryDeletionPlan): CategoryDeleteAction {
  if (plan.kind === 'lastOfType') {
    return { kind: 'blocked', caption: t('categoryManager.lastOfType', { type: categoryTypeName(t, plan.category.type) }) };
  }
  if (plan.kind === 'unused') {
    const body = plan.budget
      ? `${t('categoryManager.deleteBody')}\n\n${t('categoryManager.deleteBodyBudget')}`
      : t('categoryManager.deleteBody');
    return { kind: 'confirm', body };
  }
  return { kind: 'move' };
}

/**
 * The edit the editor submits: the icon and the colour always, the name only
 * when the field's text differs from the text the editor opened with. A
 * predefined category is shown under its translated name, which differs from
 * its stored one, so submitting the untouched field would rename it.
 */
export function categoryEdit(
  fieldText: string, openedText: string, name: string, icon: string, color: string,
): CategoryEdit {
  const edit: CategoryEdit = { icon, color };
  if (fieldText !== openedText) edit.name = name;
  return edit;
}

/** The list's two groups, Expenses first, each keeping the store's order. */
export function categoryGroups(categories: Category[]): { type: TransactionType; items: Category[] }[] {
  return (['expense', 'income'] as const).map((type) => ({
    type,
    items: categories.filter((cat) => cat.type === type),
  }));
}

// — pills: the Accounts screen's action pills, the same two shapes —

/** Primary action pill — accent→accent2 gradient (prototype .pill.grad). */
function GradientPill({
  title, onPress, disabled = false, style,
}: { title: string; onPress: () => void; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.flex,
        { opacity: disabled ? 0.5 : pressed ? PRESSED_OPACITY : 1 },
        style,
      ]}
    >
      <LinearGradient
        colors={[c.accent, c.accent2]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.pill,
          { borderRadius: theme.radii.full, borderCurve: 'continuous', boxShadow: `0px 8px 22px ${c.accent}61` },
        ]}
      >
        <Text style={[theme.type.body.buttonLabel, { color: '#FFFFFF' }]}>{title}</Text>
      </LinearGradient>
    </Pressable>
  );
}

/** Tertiary pill — borderless, muted text (prototype .pill.ghost). */
function GhostPill({
  title, onPress, style,
}: { title: string; onPress: () => void; style?: StyleProp<ViewStyle> }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [styles.pill, styles.flex, { opacity: pressed ? PRESSED_OPACITY : 1 }, style]}
    >
      <Text style={[theme.type.body.buttonLabel, { color: c.textSecondary }]}>{title}</Text>
    </Pressable>
  );
}

/**
 * The move sheet: what uses the category and the categories of the same type it
 * can move them to. Choosing a chip enables the confirm button; Cancel closes
 * it and changes nothing.
 */
function MoveSheet({
  visible, body, candidates, selectedId, onSelect, onCancel, onConfirm,
}: {
  visible: boolean;
  body: string;
  candidates: Category[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { theme } = useTheme();
  const { t } = useI18n();
  const categoryLabel = useCategoryLabel();
  const c = theme.colors;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={[styles.overlay, { backgroundColor: c.overlay }]} onPress={onCancel}>
        <Pressable
          style={[
            styles.sheet,
            { backgroundColor: c.surfaceElevated, borderColor: c.border, borderRadius: theme.radii.xl, borderCurve: 'continuous' },
          ]}
          onPress={(event) => event.stopPropagation()}
        >
          <Text accessibilityRole="header" style={[theme.type.display.sheetTitle, { color: c.text }]}>
            {t('categoryManager.moveTitle')}
          </Text>
          <Text style={[theme.type.body.rowSubtitleLg, { color: c.textSecondary, marginTop: theme.spacing.sm }]}>
            {body}
          </Text>
          <View style={[styles.chips, { marginTop: theme.spacing.md }]}>
            {candidates.map((cat) => {
              const selected = selectedId === cat.id;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => onSelect(cat.id)}
                  hitSlop={CHIP_HIT_SLOP}
                  accessibilityRole="button"
                  accessibilityLabel={categoryLabel(cat)}
                  accessibilityState={{ selected }}
                  style={({ pressed }) => [
                    styles.chip,
                    {
                      borderColor: selected ? cat.color : c.border,
                      backgroundColor: selected ? `${cat.color}22` : c.surface,
                      borderRadius: theme.radii.full,
                      borderCurve: 'continuous',
                      opacity: pressed ? PRESSED_OPACITY : 1,
                    },
                  ]}
                >
                  <CategoryIcon icon={cat.icon} color={cat.color} size={16} bare />
                  <Text style={[theme.type.body.chipLabelSm, { color: c.text }]}>{categoryLabel(cat)}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={[styles.sheetFooter, { marginTop: theme.spacing.inset }]}>
            <Button title={t('common.cancel')} variant="ghost" onPress={onCancel} style={styles.flex} />
            <Button
              title={t('categoryManager.confirmMove')}
              onPress={onConfirm}
              disabled={selectedId === null}
              style={styles.flex}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export default function CategoriesScreen() {
  const { theme } = useTheme();
  const { t } = useI18n();
  const categoryLabel = useCategoryLabel();
  const router = useRouter();
  const {
    categories, transactions, recurringRules, budgets,
    addCategory, updateCategory, deleteCategory, moveCategoryAndDelete,
  } = useDataStore(
    useShallow((s) => ({
      categories: s.categories,
      transactions: s.transactions,
      recurringRules: s.recurringRules,
      budgets: s.budgets,
      addCategory: s.addCategory,
      updateCategory: s.updateCategory,
      deleteCategory: s.deleteCategory,
      moveCategoryAndDelete: s.moveCategoryAndDelete,
    })),
  );

  const c = theme.colors;
  // The editor's blocks: a caption 8 above its control, 24 above each block.
  const fieldGroupStyle: StyleProp<ViewStyle> = { gap: theme.spacing.sm };
  const [mode, setMode] = useState<Mode>('list');
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState('');
  /** The field's text when the editor opened: a save that leaves it alone sends no name. */
  const [openedName, setOpenedName] = useState('');
  const [type, setType] = useState<TransactionType>('expense');
  const [icon, setIcon] = useState(CATEGORY_ICONS[0]);
  const [color, setColor] = useState(CATEGORY_COLORS[0]);
  const [errors, setErrors] = useState<FormErrors>({});
  const [moveOpen, setMoveOpen] = useState(false);
  const [moveTargetId, setMoveTargetId] = useState<string | null>(null);

  const scrollRef = useRef<ScrollViewInstance>(null);
  const keyboardInset = useKeyboardInset(scrollRef);
  const keepInputAboveKeyboard = useKeepFocusedInputAboveKeyboard(scrollRef);

  /** Drop stale messages as soon as the user edits anything. */
  const clearErrors = () => setErrors((prev) => (Object.keys(prev).length === 0 ? prev : {}));

  const groups = useMemo(() => categoryGroups(categories), [categories]);

  // What deleting the category being edited would do; the screen only draws it.
  const plan = useMemo(
    () => (editing
      ? planCategoryDeletion({ category: editing, categories, transactions, recurringRules, budgets })
      : null),
    [editing, categories, transactions, recurringRules, budgets],
  );
  const deleteAction = plan ? deleteActionFor(t, plan) : null;

  const resetEditor = () => {
    setEditing(null);
    setName('');
    setOpenedName('');
    setType('expense');
    setIcon(CATEGORY_ICONS[0]);
    setColor(CATEGORY_COLORS[0]);
    setErrors({});
    setMoveOpen(false);
    setMoveTargetId(null);
  };

  const openAdd = () => {
    resetEditor();
    setMode('editor');
  };

  const openEdit = (category: Category) => {
    const label = categoryLabel(category);
    setEditing(category);
    setName(label);
    setOpenedName(label);
    setType(category.type);
    setIcon(category.icon);
    setColor(category.color);
    setErrors({});
    setMode('editor');
  };

  const closeEditor = () => {
    resetEditor();
    setMode('list');
  };

  const save = () => {
    const check = validateCategoryName(name);
    if (!check.ok) {
      // `tooLong` is unreachable: the field stops at CATEGORY_NAME_MAX_LENGTH.
      setErrors({ name: t(`errors.${check.error}` as never) });
      return;
    }
    setErrors({});
    if (editing) {
      // The name goes along only when it was typed; the icon and the colour always do.
      const result = updateCategory(editing.id, categoryEdit(name, openedName, check.name, icon, color));
      if (!result.ok) {
        // The name was checked above, so the only failure left is a category that is gone.
        setErrors({ general: t('errors.categoryNotFound') });
        return;
      }
    } else {
      addCategory({ name: check.name, nameKey: null, icon, color, type });
    }
    closeEditor();
  };

  const confirmDeleteUnused = (category: Category, body: string) => {
    Alert.alert(t('categoryManager.deleteTitle', { name: categoryLabel(category) }), body, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          const outcome = deleteCategory(category.id);
          if (outcome.deleted) closeEditor();
        },
      },
    ]);
  };

  const requestDelete = () => {
    if (!editing || !deleteAction) return;
    if (deleteAction.kind === 'blocked') return;
    if (deleteAction.kind === 'confirm') {
      confirmDeleteUnused(editing, deleteAction.body);
      return;
    }
    setMoveTargetId(null);
    setMoveOpen(true);
  };

  const confirmMove = () => {
    if (!editing || !moveTargetId) return;
    const outcome = moveCategoryAndDelete(editing.id, moveTargetId);
    // The plan's candidates are other categories of the same type, so a refusal
    // is a bug: nothing changes and the sheet stays as it was.
    if (!outcome.ok) return;
    closeEditor();
  };

  const title = mode === 'list'
    ? t('categoryManager.title')
    : editing ? t('categoryManager.edit') : t('categoryManager.add');
  const movePlan = plan?.kind === 'move' ? plan : null;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: c.background }]} edges={['top', 'bottom']}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingHorizontal: theme.spacing.inset,
            paddingTop: SCROLL_TOP,
            paddingBottom: SCROLL_BOTTOM + keyboardInset,
          },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.headerRow}>
          <Text accessibilityRole="header" style={[theme.type.display.sheetTitle, { color: c.text }]}>{title}</Text>
          <Pressable
            onPress={() => router.back()}
            hitSlop={ICON_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? PRESSED_OPACITY : 1 }]}
          >
            <Ionicons name="close" size={22} color={c.text} />
          </Pressable>
        </View>

        {mode === 'list' ? (
          <>
            {/* The last category of a type is never deleted, so a group is never
                empty; one that somehow is draws nothing rather than a bare surface. */}
            {groups.filter((group) => group.items.length > 0).map((group, groupIndex) => (
              <View key={group.type}>
                <Text
                  accessibilityRole="header"
                  style={[
                    theme.type.body.captionSection,
                    styles.groupCaption,
                    { color: c.textSecondary, marginTop: groupIndex === 0 ? theme.spacing.md : theme.spacing.lg },
                  ]}
                >
                  {categoryTypeName(t, group.type)}
                </Text>
                <View
                  style={[
                    styles.group,
                    {
                      backgroundColor: c.surface,
                      borderColor: c.border,
                      borderRadius: theme.radii.lg,
                      borderCurve: 'continuous',
                    },
                  ]}
                >
                  {group.items.map((category, index) => (
                    <Pressable
                      key={category.id}
                      onPress={() => openEdit(category)}
                      hitSlop={ROW_HIT_SLOP}
                      accessibilityRole="button"
                      accessibilityLabel={categoryLabel(category)}
                      style={({ pressed }) => [
                        styles.row,
                        index < group.items.length - 1 && { borderBottomWidth: 1, borderBottomColor: c.border },
                        pressed && { opacity: PRESSED_OPACITY },
                      ]}
                    >
                      <CategoryIcon icon={category.icon} color={category.color} size={20} badgeSize={40} />
                      <Text numberOfLines={1} style={[theme.type.body.rowTitle, styles.flex, { color: c.text }]}>
                        {categoryLabel(category)}
                      </Text>
                      <Ionicons name="chevron-forward" size={18} color={c.textSecondary} />
                    </Pressable>
                  ))}
                </View>
              </View>
            ))}
            <View style={[styles.pillRow, { marginTop: theme.spacing.md }]}>
              <GradientPill title={t('categoryManager.add')} onPress={openAdd} />
            </View>
          </>
        ) : (
          <>
            <View style={[fieldGroupStyle, { marginTop: theme.spacing.inset }]}>
              <Text style={[theme.type.body.label, { color: c.textSecondary }]}>{t('categoryManager.name')}</Text>
              <TextInput
                value={name}
                onChangeText={(value) => { setName(value); clearErrors(); }}
                onFocus={() => keepInputAboveKeyboard()}
                placeholder={t('categoryManager.namePlaceholder')}
                placeholderTextColor={c.textSecondary}
                maxLength={CATEGORY_NAME_MAX_LENGTH}
                accessibilityLabel={t('categoryManager.name')}
                style={[
                  theme.type.body.fieldInput,
                  styles.field,
                  {
                    color: c.text,
                    borderColor: errors.name ? c.danger : c.border,
                    backgroundColor: c.surfaceElevated,
                    borderRadius: theme.radii.field,
                    borderCurve: 'continuous',
                  },
                ]}
              />
              {errors.name ? (
                <Text accessibilityLiveRegion="polite" style={[theme.type.body.label, { color: c.danger }]}>{errors.name}</Text>
              ) : null}
            </View>

            {editing ? (
              // The type is fixed once a category exists: a caption line, not a control.
              <Text
                style={[
                  theme.type.body.captionSection,
                  styles.groupCaption,
                  { color: c.textSecondary, marginTop: theme.spacing.lg },
                ]}
              >
                {categoryTypeName(t, editing.type)}
              </Text>
            ) : (
              <View style={[fieldGroupStyle, { marginTop: theme.spacing.lg }]}>
                <SegmentedControl
                  options={[
                    { value: 'expense', label: t('common.expense') },
                    { value: 'income', label: t('common.income') },
                  ]}
                  value={type}
                  onChange={setType}
                />
                <Text style={[theme.type.body.small, { color: c.textSecondary }]}>{t('categoryManager.typeHint')}</Text>
              </View>
            )}

            <View style={[fieldGroupStyle, { marginTop: theme.spacing.lg }]}>
              <Text style={[theme.type.body.label, { color: c.textSecondary }]}>{t('categoryManager.icon')}</Text>
              <View style={[styles.chips, { gap: theme.spacing.sm }]}>
                {CATEGORY_ICONS.map((glyph, index) => {
                  const selected = icon === glyph;
                  return (
                    <Pressable
                      key={glyph}
                      onPress={() => setIcon(glyph)}
                      hitSlop={CHIP_HIT_SLOP}
                      accessibilityRole="button"
                      accessibilityLabel={`${t('categoryManager.icon')} ${index + 1}`}
                      accessibilityState={{ selected }}
                      style={({ pressed }) => [
                        styles.iconChip,
                        {
                          borderColor: selected ? color : c.border,
                          backgroundColor: selected ? `${color}22` : c.surfaceElevated,
                          borderRadius: theme.radii.md,
                          borderCurve: 'continuous',
                          opacity: pressed ? PRESSED_OPACITY : 1,
                        },
                      ]}
                    >
                      <Ionicons name={glyph as never} size={20} color={selected ? color : c.text} />
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={[fieldGroupStyle, { marginTop: theme.spacing.lg }]}>
              <Text style={[theme.type.body.label, { color: c.textSecondary }]}>{t('categoryManager.color')}</Text>
              <View style={[styles.chips, { gap: theme.spacing.sm }]}>
                {CATEGORY_COLORS.map((choice, index) => {
                  const selected = color === choice;
                  return (
                    <Pressable
                      key={choice}
                      onPress={() => setColor(choice)}
                      hitSlop={DOT_HIT_SLOP}
                      accessibilityRole="button"
                      accessibilityLabel={`${t('categoryManager.color')} ${index + 1}`}
                      accessibilityState={{ selected }}
                      style={({ pressed }) => [
                        styles.colorDot,
                        {
                          backgroundColor: choice,
                          borderColor: selected ? c.text : 'transparent',
                          borderRadius: theme.radii.full,
                          borderCurve: 'continuous',
                          opacity: pressed ? PRESSED_OPACITY : 1,
                        },
                      ]}
                    />
                  );
                })}
              </View>
            </View>

            {errors.general ? (
              <Text
                accessibilityLiveRegion="polite"
                style={[theme.type.body.bodyLg, { color: c.danger, marginTop: theme.spacing.md }]}
              >
                {errors.general}
              </Text>
            ) : null}

            {/* Pinned to the bottom when the form fits the screen, scrolling with it when it does not. */}
            <View style={[styles.actions, { paddingTop: theme.spacing.xxl }]}>
              <View style={[styles.pillRow, { gap: theme.spacing.md }]}>
                <GhostPill title={t('common.cancel')} onPress={closeEditor} />
                <GradientPill title={t('common.save')} onPress={save} />
              </View>
              {editing && deleteAction ? (
                <>
                  <Button
                    title={t('common.delete')}
                    variant="danger"
                    onPress={requestDelete}
                    disabled={deleteAction.kind === 'blocked'}
                    style={{ marginTop: theme.spacing.md }}
                  />
                  {deleteAction.kind === 'blocked' ? (
                    <Text
                      style={[
                        theme.type.body.small,
                        styles.deleteCaption,
                        { color: c.textSecondary, marginTop: theme.spacing.sm },
                      ]}
                    >
                      {deleteAction.caption}
                    </Text>
                  ) : null}
                </>
              ) : null}
            </View>
          </>
        )}
      </ScrollView>

      <MoveSheet
        visible={moveOpen && movePlan !== null}
        body={movePlan ? moveBodyText(t, movePlan.transactionCount, movePlan.recurringRuleCount, editing ? categoryLabel(editing) : '') : ''}
        candidates={movePlan ? movePlan.candidates : []}
        selectedId={moveTargetId}
        onSelect={setMoveTargetId}
        onCancel={() => { setMoveOpen(false); setMoveTargetId(null); }}
        onConfirm={confirmMove}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  // grows to the screen so the editor's actions can be pinned to its bottom
  scrollContent: { flexGrow: 1 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  closeBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },

  // — the list: two grouped surfaces with 1px row separators (the Accounts rows) —
  groupCaption: { textTransform: 'uppercase' },
  group: { borderWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },

  // — the editor: a caption over its control, then the next block —

  field: {
    height: 50,
    paddingHorizontal: 16,
    borderWidth: 1,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  iconChip: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  colorDot: { width: 32, height: 32, borderWidth: 2 },

  // — actions: cancel and save side by side, delete under them, caption last —
  actions: { marginTop: 'auto' },
  pillRow: { flexDirection: 'row' },
  pill: {
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteCaption: { textAlign: 'center' },

  // — the move sheet (the TimePicker sheet's frame) —
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  sheet: { width: '100%', maxWidth: 380, padding: 20, borderWidth: 1 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
  },
  sheetFooter: { flexDirection: 'row', gap: 10 },
});
