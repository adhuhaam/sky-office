import { Feather } from "@expo/vector-icons";
import type { Expense, ExpenseCategory } from "@leo/api-client-react";
import {
  getListExpenseCategoriesQueryKey,
  getListExpensesQueryKey,
  useCreateExpense,
  useDeleteExpense,
  useListExpenseCategories,
  useListExpenses,
  useUpdateExpense,
} from "@leo/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Swipeable from "react-native-gesture-handler/Swipeable";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { DatePickerField } from "@/components/ui/DatePickerField";
import { Field, Input, Label } from "@/components/ui/Input";
import { KeyboardSheet } from "@/components/KeyboardAvoid";
import { useTheme } from "@/hooks/useTheme";
import { useTabBarInset } from "@/hooks/useTabBarInset";
import { getCategoryColor, getCategoryPill } from "@/lib/category-colors";
import { fmtMVR } from "@/lib/currency";
import { pageLayoutStyles } from "@/lib/page-layout-styles";

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

type ExpenseForm = {
  categoryId: string;
  amount: string;
  expenseDate: string;
  remarks: string;
};

function SummaryChip({
  label,
  count,
  colorId,
  active,
  onPress,
}: {
  label: string;
  count: number;
  colorId?: string | null;
  active: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const color = colorId ? getCategoryColor(colorId) : null;
  const accent = color?.dot ?? "#0f172a";

  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.filterChip,
        {
          backgroundColor: active ? (color?.bg ?? "#f1f5f9") : theme.colors.card,
          borderColor: active ? accent : theme.colors.border,
        },
        active && styles.filterChipActive,
      ]}
    >
      <View style={[styles.filterDot, { backgroundColor: accent }]} />
      <Text numberOfLines={1} style={[styles.filterChipLabel, { color: color?.text ?? theme.colors.foreground }]}>
        {label}
      </Text>
      <View style={[styles.filterChipBadge, { backgroundColor: active ? accent : theme.colors.muted }]}>
        <Text style={[styles.filterChipBadgeText, { color: active ? "#ffffff" : theme.colors.mutedForeground }]}>
          {count}
        </Text>
      </View>
    </Pressable>
  );
}

function CategoryTotalBanner({
  filterCat,
  grandTotal,
  categoryName,
  categoryTotal,
  categoryColor,
  entryCount,
}: {
  filterCat: string;
  grandTotal: number;
  categoryName: string;
  categoryTotal: number;
  categoryColor?: string | null;
  entryCount: number;
}) {
  const theme = useTheme();
  const isAll = filterCat === "all";
  const color = isAll ? null : getCategoryColor(categoryColor);
  const amount = isAll ? grandTotal : categoryTotal;
  const title = isAll ? "Total expenses" : categoryName;

  return (
    <View
      style={[
        styles.totalBanner,
        {
          backgroundColor: isAll ? theme.colors.card : (color?.bg ?? theme.colors.card),
          borderColor: isAll ? theme.colors.border : (color?.border ?? theme.colors.border),
        },
      ]}
    >
      <View style={styles.totalBannerTop}>
        {!isAll && color ? <View style={[styles.totalBannerDot, { backgroundColor: color.dot }]} /> : null}
        <Text style={[styles.totalBannerLabel, { color: isAll ? theme.colors.mutedForeground : color?.text, fontFamily: theme.fonts.sansMedium }]}>
          {title}
        </Text>
      </View>
      <Text style={[styles.totalBannerAmount, { color: theme.colors.foreground, fontFamily: theme.fonts.sansBold }]}>
        {fmtMVR(amount)}
      </Text>
      <Text style={[styles.totalBannerMeta, { color: theme.colors.mutedForeground, fontFamily: theme.fonts.sans }]}>
        {entryCount} {entryCount === 1 ? "entry" : "entries"}
      </Text>
    </View>
  );
}

function formatExpenseDate(iso: string | null | undefined): string {
  if (!iso) return "No date";
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return iso;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${months[Number(m) - 1] ?? m} ${Number(d)}, ${y}`;
}

function ExpenseRecordRow({
  expense,
  categoryColor,
}: {
  expense: Expense;
  categoryColor?: string | null;
}) {
  const theme = useTheme();
  const color = getCategoryColor(categoryColor);
  const remarks = expense.remarks?.trim();

  return (
    <View style={[styles.recordRow, { backgroundColor: theme.colors.card }]}>
      <View style={[styles.recordAccent, { backgroundColor: color.dot }]} />
      <View style={styles.recordContent}>
        <View style={styles.recordTop}>
          <Text
            numberOfLines={1}
            style={[styles.recordCategory, { color: theme.colors.foreground, fontFamily: theme.fonts.sansSemibold }]}
          >
            {expense.categoryName}
          </Text>
          <Text style={[styles.recordAmount, { color: theme.colors.foreground, fontFamily: theme.fonts.sansBold }]}>
            {fmtMVR(Number(expense.amount))}
          </Text>
        </View>
        <View style={styles.recordMeta}>
          <View style={styles.metaItem}>
            <Feather name="calendar" size={11} color={theme.colors.mutedForeground} />
            <Text style={[styles.metaText, { color: theme.colors.mutedForeground, fontFamily: theme.fonts.sans }]}>
              {formatExpenseDate(expense.expenseDate)}
            </Text>
          </View>
          {remarks ? (
            <View style={[styles.metaItem, styles.metaRemarks]}>
              <Feather name="message-square" size={11} color={theme.colors.mutedForeground} />
              <Text
                numberOfLines={1}
                style={[styles.metaText, { color: theme.colors.mutedForeground, fontFamily: theme.fonts.sans }]}
              >
                {remarks}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

function SwipeableExpenseRow({
  expense,
  categoryColor,
  onEdit,
  onDelete,
}: {
  expense: Expense;
  categoryColor?: string | null;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const swipeRef = useRef<Swipeable>(null);

  function renderDeleteAction() {
    return (
      <Pressable
        onPress={() => {
          swipeRef.current?.close();
          onDelete();
        }}
        style={styles.swipeDelete}
      >
        <Feather name="trash-2" size={18} color="#ffffff" />
        <Text style={styles.swipeActionText}>Delete</Text>
      </Pressable>
    );
  }

  function renderEditAction() {
    return (
      <Pressable
        onPress={() => {
          swipeRef.current?.close();
          onEdit();
        }}
        style={styles.swipeEdit}
      >
        <Feather name="edit-2" size={18} color="#ffffff" />
        <Text style={styles.swipeActionText}>Edit</Text>
      </Pressable>
    );
  }

  return (
    <Swipeable
      ref={swipeRef}
      renderLeftActions={renderDeleteAction}
      renderRightActions={renderEditAction}
      overshootLeft={false}
      overshootRight={false}
      friction={2}
    >
      <ExpenseRecordRow expense={expense} categoryColor={categoryColor} />
    </Swipeable>
  );
}

function ExpenseFormModal({
  visible,
  editing,
  categories,
  form,
  saving,
  onChange,
  onClose,
  onSave,
}: {
  visible: boolean;
  editing: Expense | null;
  categories: ExpenseCategory[];
  form: ExpenseForm;
  saving: boolean;
  onChange: (next: ExpenseForm) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  const theme = useTheme();

  return (
    <KeyboardSheet
      visible={visible}
      onClose={onClose}
      title={editing ? "Edit expense" : "Add expense"}
      footer={
        <>
          <Button variant="outline" onPress={onClose} style={styles.footerBtn}>
            Cancel
          </Button>
          <Button onPress={onSave} loading={saving} style={styles.footerBtn}>
            Save
          </Button>
        </>
      }
    >
      <View style={styles.field}>
        <Label>Category</Label>
        <View style={styles.chipWrap}>
          {categories.map((c) => {
            const pill = getCategoryPill(c.color);
            const selected = form.categoryId === String(c.id);
            return (
              <Pressable
                key={c.id}
                onPress={() => onChange({ ...form, categoryId: String(c.id) })}
                style={[
                  styles.pickChip,
                  { backgroundColor: pill.bg },
                  selected && styles.pickChipSelected,
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[styles.pickChipText, { color: pill.text, fontFamily: theme.fonts.sansMedium }]}
                >
                  {c.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Field label="Amount (MVR)">
        <Input
          value={form.amount}
          onChangeText={(amount) => onChange({ ...form, amount })}
          keyboardType="decimal-pad"
          placeholder="0.00"
        />
      </Field>

      <Field label="Date">
        <DatePickerField
          value={form.expenseDate}
          onChange={(expenseDate) => onChange({ ...form, expenseDate })}
        />
      </Field>

      <Field label="Remarks">
        <TextInput
          value={form.remarks}
          onChangeText={(remarks) => onChange({ ...form, remarks })}
          placeholder="Optional notes"
          placeholderTextColor={theme.colors.mutedForeground}
          multiline
          numberOfLines={3}
          style={[
            styles.textarea,
            {
              backgroundColor: theme.colors.card,
              borderColor: theme.colors.input,
              color: theme.colors.foreground,
              borderRadius: theme.radii.md,
              fontFamily: theme.fonts.sans,
            },
          ]}
        />
      </Field>
    </KeyboardSheet>
  );
}

export default function ExpensesScreen() {
  const theme = useTheme();
  const tabBarInset = useTabBarInset();
  const queryClient = useQueryClient();

  const [filterCat, setFilterCat] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [form, setForm] = useState<ExpenseForm>({
    categoryId: "",
    amount: "",
    expenseDate: todayIso(),
    remarks: "",
  });

  const expensesQuery = useListExpenses(undefined, {
    query: { queryKey: getListExpensesQueryKey(), staleTime: 30_000 },
  });
  const categoriesQuery = useListExpenseCategories({
    query: { queryKey: getListExpenseCategoriesQueryKey(), staleTime: 60_000 },
  });

  const expenses = expensesQuery.data ?? [];
  const categories = categoriesQuery.data ?? [];
  const loading = expensesQuery.isLoading || categoriesQuery.isLoading;
  const refreshing = expensesQuery.isRefetching || categoriesQuery.isRefetching;

  const categoryById = useMemo(() => {
    const map = new Map<number, ExpenseCategory>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const totals = useMemo(() => {
    const map = new Map<number, number>();
    for (const e of expenses) map.set(e.categoryId, (map.get(e.categoryId) ?? 0) + Number(e.amount));
    return map;
  }, [expenses]);

  const counts = useMemo(() => {
    const map = new Map<number, number>();
    for (const e of expenses) map.set(e.categoryId, (map.get(e.categoryId) ?? 0) + 1);
    return map;
  }, [expenses]);

  const grandTotal = useMemo(() => expenses.reduce((s, e) => s + Number(e.amount), 0), [expenses]);

  const categoryFiltered =
    filterCat === "all" ? expenses : expenses.filter((e) => String(e.categoryId) === filterCat);

  const displayed = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return categoryFiltered;
    return categoryFiltered.filter(
      (e) =>
        e.categoryName.toLowerCase().includes(q) ||
        (e.remarks?.toLowerCase().includes(q) ?? false) ||
        (e.expenseDate?.includes(q) ?? false) ||
        e.amount.includes(q),
    );
  }, [categoryFiltered, search]);

  const createMutation = useCreateExpense({
    mutation: {
      onSuccess: async () => {
        await queryClient.invalidateQueries({ queryKey: getListExpensesQueryKey() });
        setModalOpen(false);
      },
    },
  });

  const updateMutation = useUpdateExpense({
    mutation: {
      onSuccess: async () => {
        await queryClient.invalidateQueries({ queryKey: getListExpensesQueryKey() });
        setModalOpen(false);
      },
    },
  });

  const deleteMutation = useDeleteExpense({
    mutation: {
      onSuccess: async () => {
        await queryClient.invalidateQueries({ queryKey: getListExpensesQueryKey() });
      },
    },
  });

  function openCreate() {
    setEditing(null);
    setForm({
      categoryId: categories[0] ? String(categories[0].id) : "",
      amount: "",
      expenseDate: todayIso(),
      remarks: "",
    });
    setModalOpen(true);
  }

  function openEdit(expense: Expense) {
    setEditing(expense);
    setForm({
      categoryId: String(expense.categoryId),
      amount: expense.amount,
      expenseDate: expense.expenseDate ?? "",
      remarks: expense.remarks ?? "",
    });
    setModalOpen(true);
  }

  function saveExpense() {
    if (!form.categoryId || !form.amount.trim()) return;
    const body = {
      categoryId: Number(form.categoryId),
      amount: form.amount.trim(),
      expenseDate: form.expenseDate || undefined,
      remarks: form.remarks.trim() || undefined,
    };
    if (editing) {
      updateMutation.mutate({ id: editing.id, data: body });
    } else {
      createMutation.mutate({ data: body });
    }
  }

  function confirmDelete(expense: Expense) {
    Alert.alert("Delete expense", "Remove this expense permanently?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => deleteMutation.mutate({ id: expense.id }),
      },
    ]);
  }

  function onRefresh() {
    void Promise.all([expensesQuery.refetch(), categoriesQuery.refetch()]);
  }

  function toggleFilter(id: string) {
    setFilterCat((prev) => (id === "all" ? "all" : prev === id ? "all" : id));
  }

  function openCategoryPicker() {
    Alert.alert(
      "Filter by category",
      undefined,
      [
        { text: "All categories", onPress: () => setFilterCat("all") },
        ...categories.map((c) => ({
          text: c.name,
          onPress: () => setFilterCat(String(c.id)),
        })),
        { text: "Cancel", style: "cancel" },
      ],
    );
  }

  const saving = createMutation.isPending || updateMutation.isPending;
  const activeCategoryName =
    filterCat === "all" ? "All categories" : (categoryById.get(Number(filterCat))?.name ?? "Category");
  const activeCategory = filterCat === "all" ? null : categoryById.get(Number(filterCat));
  const activeFilterTotal = filterCat === "all" ? grandTotal : (totals.get(Number(filterCat)) ?? 0);
  const activeFilterCount = filterCat === "all" ? expenses.length : (counts.get(Number(filterCat)) ?? 0);
  const hasRecords = displayed.length > 0;

  return (
    <SafeAreaView style={[pageLayoutStyles.safe, { backgroundColor: theme.colors.background }]} edges={["top"]}>
      <FlatList
        data={displayed}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={[pageLayoutStyles.list, { paddingBottom: tabBarInset }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListHeaderComponent={
          <View style={pageLayoutStyles.headerBlock}>
            <View style={pageLayoutStyles.brandRow}>
              <Feather name="folder" size={14} color={theme.colors.mutedForeground} />
              <Text style={[pageLayoutStyles.brandLabel, { color: theme.colors.mutedForeground, fontFamily: theme.fonts.sansSemibold }]}>
                CASH FLOW
              </Text>
            </View>

            <View style={pageLayoutStyles.titleRow}>
              <Text style={[pageLayoutStyles.pageTitle, { color: theme.colors.foreground, fontFamily: theme.fonts.sansBold }]}>
                Expense Manager
              </Text>
              <Button onPress={openCreate} style={pageLayoutStyles.addBtn}>
                + Add expense
              </Button>
            </View>
            <Text style={[pageLayoutStyles.pageSub, { color: theme.colors.mutedForeground, fontFamily: theme.fonts.sans }]}>
              Track and filter expenses by category.
            </Text>

            {categories.length > 0 ? (
              <>
                <CategoryTotalBanner
                  filterCat={filterCat}
                  grandTotal={grandTotal}
                  categoryName={activeCategoryName}
                  categoryTotal={activeFilterTotal}
                  categoryColor={activeCategory?.color}
                  entryCount={activeFilterCount}
                />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipScroll}
                >
                  <SummaryChip
                    label="Total"
                    count={expenses.length}
                    active={filterCat === "all"}
                    onPress={() => toggleFilter("all")}
                  />
                  {categories.map((c) => (
                    <SummaryChip
                      key={c.id}
                      label={c.name}
                      count={counts.get(c.id) ?? 0}
                      colorId={c.color}
                      active={filterCat === String(c.id)}
                      onPress={() => toggleFilter(String(c.id))}
                    />
                  ))}
                </ScrollView>
              </>
            ) : null}

            <View style={pageLayoutStyles.toolbar}>
              <View style={[pageLayoutStyles.searchBox, { flex: 1, backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
                <Feather name="search" size={15} color={theme.colors.mutedForeground} />
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Search remarks, category, date..."
                  placeholderTextColor={theme.colors.mutedForeground}
                  style={[pageLayoutStyles.searchInput, { color: theme.colors.foreground, fontFamily: theme.fonts.sans }]}
                />
                {search ? (
                  <Pressable onPress={() => setSearch("")} hitSlop={8}>
                    <Feather name="x" size={15} color={theme.colors.mutedForeground} />
                  </Pressable>
                ) : null}
              </View>

              <Pressable
                onPress={openCategoryPicker}
                style={[pageLayoutStyles.filterBtn, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}
              >
                <Text
                  numberOfLines={1}
                  style={[pageLayoutStyles.filterBtnText, { color: theme.colors.foreground, fontFamily: theme.fonts.sansMedium }]}
                >
                  {activeCategoryName}
                </Text>
                <Feather name="chevron-down" size={14} color={theme.colors.mutedForeground} />
              </Pressable>
            </View>

            <View
              style={[
                styles.recordsCard,
                {
                  borderColor: theme.colors.cardBorder,
                  backgroundColor: theme.colors.card,
                  borderBottomLeftRadius: !hasRecords ? 12 : 0,
                  borderBottomRightRadius: !hasRecords ? 12 : 0,
                },
              ]}
            >
              <View style={[styles.recordsHeader, { borderBottomColor: theme.colors.border }]}>
                <View style={styles.recordsHeaderLeft}>
                  <Text style={[styles.recordsTitle, { color: theme.colors.foreground, fontFamily: theme.fonts.sansSemibold }]}>
                    Records
                  </Text>
                  <Text style={[styles.recordsMeta, { color: theme.colors.mutedForeground, fontFamily: theme.fonts.sans }]}>
                    {displayed.length} {displayed.length === 1 ? "entry" : "entries"}
                    {filterCat !== "all" ? ` · ${activeCategoryName}` : ""}
                  </Text>
                </View>
                {hasRecords ? (
                  <View style={[styles.swipeHintPill, { backgroundColor: theme.colors.muted, borderColor: theme.colors.border }]}>
                    <Feather name="chevrons-right" size={11} color={theme.colors.mutedForeground} />
                    <Text style={[styles.swipeHintText, { color: theme.colors.mutedForeground, fontFamily: theme.fonts.sans }]}>
                      Swipe
                    </Text>
                  </View>
                ) : null}
              </View>

              {!hasRecords ? (
                loading ? (
                  <View style={styles.recordsEmpty}>
                    <ActivityIndicator color={theme.colors.primary} />
                  </View>
                ) : (
                  <View style={styles.recordsEmpty}>
                    <Feather name="inbox" size={22} color={theme.colors.mutedForeground} />
                    <Text style={[pageLayoutStyles.emptyText, { color: theme.colors.mutedForeground, fontFamily: theme.fonts.sans }]}>
                      {expenses.length === 0
                        ? "No expenses yet. Tap + Add expense to get started."
                        : "No entries match your search or filter."}
                    </Text>
                  </View>
                )
              ) : null}
            </View>
          </View>
        }
        ListEmptyComponent={null}
        renderItem={({ item, index }) => (
          <View
            style={[
              styles.recordWrap,
              {
                borderColor: theme.colors.cardBorder,
                backgroundColor: theme.colors.card,
                borderBottomLeftRadius: index === displayed.length - 1 ? 12 : 0,
                borderBottomRightRadius: index === displayed.length - 1 ? 12 : 0,
              },
            ]}
          >
            <SwipeableExpenseRow
              expense={item}
              categoryColor={categoryById.get(item.categoryId)?.color}
              onEdit={() => openEdit(item)}
              onDelete={() => confirmDelete(item)}
            />
            {index < displayed.length - 1 ? (
              <View style={[styles.recordDivider, { backgroundColor: theme.colors.border }]} />
            ) : null}
          </View>
        )}
      />

      <ExpenseFormModal
        visible={modalOpen}
        editing={editing}
        categories={categories}
        form={form}
        saving={saving}
        onChange={setForm}
        onClose={() => setModalOpen(false)}
        onSave={saveExpense}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chipScroll: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 2,
  },
  totalBanner: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 4,
  },
  totalBannerTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  totalBannerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  totalBannerLabel: {
    fontSize: 13,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  totalBannerAmount: {
    fontSize: 28,
    letterSpacing: -0.5,
  },
  totalBannerMeta: {
    fontSize: 12,
  },
  filterChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    paddingLeft: 10,
    paddingRight: 6,
    paddingVertical: 7,
  },
  filterChipActive: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  filterDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  filterChipLabel: {
    fontSize: 12,
    fontWeight: "600",
    maxWidth: 88,
  },
  filterChipBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
  },
  filterChipBadgeText: {
    fontSize: 10,
    fontWeight: "700",
  },
  recordsCard: {
    borderWidth: 1,
    borderRadius: 12,
    overflow: "hidden",
  },
  recordsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  recordsHeaderLeft: {
    flex: 1,
    gap: 2,
  },
  recordsTitle: {
    fontSize: 14,
    letterSpacing: -0.2,
  },
  recordsMeta: {
    fontSize: 12,
  },
  swipeHintPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  swipeHintText: {
    fontSize: 10,
  },
  recordsEmpty: {
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 32,
    paddingHorizontal: 20,
  },
  recordWrap: {
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    marginTop: -1,
    overflow: "hidden",
  },
  recordDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 14,
  },
  recordRow: {
    flexDirection: "row",
    alignItems: "stretch",
  },
  recordAccent: {
    width: 4,
  },
  recordContent: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 6,
  },
  recordTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  recordCategory: {
    flex: 1,
    fontSize: 14,
    letterSpacing: -0.1,
  },
  recordAmount: {
    fontSize: 15,
    letterSpacing: -0.3,
  },
  recordMeta: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  metaRemarks: {
    flex: 1,
    minWidth: 0,
  },
  metaText: {
    fontSize: 12,
  },
  swipeDelete: {
    width: 80,
    backgroundColor: "#e11d48",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  swipeEdit: {
    width: 80,
    backgroundColor: "#ea580c",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  swipeActionText: {
    color: "#ffffff",
    fontSize: 10,
    fontWeight: "700",
  },
  footerBtn: { flex: 1 },
  field: { gap: 8 },
  pickChip: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  pickChipSelected: {
    borderWidth: 2,
    borderColor: "#ffffff",
  },
  pickChipText: { fontSize: 11 },
  formRow: { flexDirection: "row", gap: 10 },
  formCol: { flex: 1 },
  textarea: {
    minHeight: 80,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    textAlignVertical: "top",
  },
});
