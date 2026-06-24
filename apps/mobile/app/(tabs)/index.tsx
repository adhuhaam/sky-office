import { Feather } from "@expo/vector-icons";
import type { Passport } from "@leo/api-client-react";
import {
  getGetPassportStatsQueryKey,
  getListBillingDocumentsQueryKey,
  getListClientsQueryKey,
  getListCompaniesQueryKey,
  getListExpensesQueryKey,
  getListUsersQueryKey,
  useGetPassportStats,
  useListBillingDocuments,
  useListClients,
  useListCompanies,
  useListExpenses,
  useListUsers,
} from "@leo/api-client-react";
import { router } from "expo-router";
import { useMemo, type ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { VisitingCard } from "@/components/VisitingCard";
import { useTheme } from "@/hooks/useTheme";
import { useTabBarInset } from "@/hooks/useTabBarInset";
import { useAuth } from "@/lib/auth";
import { fmtMVRCompact } from "@/lib/currency";
import { pageLayoutStyles } from "@/lib/page-layout-styles";

function getInitials(name: string | null | undefined): string {
  const parts = (name ?? "U").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function passportStatusStyle(status: string) {
  if (status === "completed") return { bg: "#ccfbf1", text: "#0f766e", border: "#99f6e4" };
  if (status === "processing") return { bg: "#dbeafe", text: "#1d4ed8", border: "#93c5fd" };
  if (status === "employed") return { bg: "#d1fae5", text: "#047857", border: "#6ee7b7" };
  if (status === "failed") return { bg: "#ffe4e6", text: "#be123c", border: "#fecdd3" };
  return { bg: "#f1f5f9", text: "#475569", border: "#e2e8f0" };
}

function SectionCard({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={[styles.sectionCard, { borderColor: theme.colors.cardBorder, backgroundColor: theme.colors.card }]}>
      <View style={styles.sectionCardHead}>
        <Text style={[styles.sectionCardTitle, { color: theme.colors.foreground, fontFamily: theme.fonts.sansSemibold }]}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.sectionCardSub, { color: theme.colors.mutedForeground, fontFamily: theme.fonts.sans }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

function StatCell({
  label,
  value,
  icon,
  tint,
  loading,
  onPress,
}: {
  label: string;
  value: string | number;
  icon: keyof typeof Feather.glyphMap;
  tint?: { bg: string; icon: string };
  loading?: boolean;
  onPress?: () => void;
}) {
  const theme = useTheme();
  const colors = tint ?? { bg: theme.colors.accent, icon: theme.colors.primary };

  const content = (
    <View style={[styles.statCell, { borderColor: theme.colors.border, backgroundColor: theme.colors.background }]}>
      <View style={[styles.statCellIcon, { backgroundColor: colors.bg }]}>
        <Feather name={icon} size={14} color={colors.icon} />
      </View>
      <View style={styles.statCellBody}>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
          style={[styles.statCellValue, { color: theme.colors.foreground, fontFamily: theme.fonts.sansBold }]}
        >
          {loading ? "…" : value}
        </Text>
        <Text numberOfLines={1} style={[styles.statCellLabel, { color: theme.colors.mutedForeground, fontFamily: theme.fonts.sans }]}>
          {label}
        </Text>
      </View>
    </View>
  );

  if (onPress) return <Pressable onPress={onPress} style={styles.statCellWrap}>{content}</Pressable>;
  return <View style={styles.statCellWrap}>{content}</View>;
}

function AdminHero({
  name,
  role,
  email,
  phone,
  designation,
  org,
}: {
  name?: string | null;
  role?: string | null;
  email?: string | null;
  phone?: string | null;
  designation?: string | null;
  org?: string | null;
}) {
  return (
    <VisitingCard
      name={name}
      email={email}
      phone={phone}
      designation={designation}
      role={role}
      org={org}
    />
  );
}

function AlertBanner({
  text,
  tone,
  onPress,
}: {
  text: string;
  tone: "amber" | "blue" | "rose";
  onPress?: () => void;
}) {
  const theme = useTheme();
  const colors =
    tone === "amber"
      ? { bg: "#fffbeb", border: "#fcd34d", text: "#92400e" }
      : tone === "rose"
        ? { bg: "#fff1f2", border: "#fecdd3", text: "#be123c" }
        : { bg: "#eff6ff", border: "#93c5fd", text: "#1d4ed8" };

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={[styles.alertBanner, { backgroundColor: colors.bg, borderColor: colors.border }]}
    >
      <Feather name="alert-circle" size={14} color={colors.text} />
      <Text style={[styles.alertText, { color: colors.text, fontFamily: theme.fonts.sansMedium }]}>{text}</Text>
      {onPress ? <Feather name="chevron-right" size={14} color={colors.text} /> : null}
    </Pressable>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors = passportStatusStyle(status);
  const label = status === "completed" ? "OCR Done" : status.replace(/_/g, " ");
  return (
    <View style={[styles.statusBadge, { backgroundColor: colors.bg, borderColor: colors.border }]}>
      <Text style={[styles.statusBadgeText, { color: colors.text }]}>{label.toUpperCase()}</Text>
    </View>
  );
}

function RecentUploadRow({
  passport,
  onPress,
  isLast = false,
}: {
  passport: Passport;
  onPress: () => void;
  isLast?: boolean;
}) {
  const theme = useTheme();
  const colors = passportStatusStyle(passport.status);

  return (
    <Pressable
      onPress={onPress}
      style={[styles.recentRow, !isLast && { borderBottomColor: theme.colors.border, borderBottomWidth: StyleSheet.hairlineWidth }]}
    >
      <View style={[styles.recentAvatar, { backgroundColor: colors.bg, borderColor: colors.border }]}>
        <Text style={[styles.recentAvatarText, { color: colors.text, fontFamily: theme.fonts.sansBold }]}>
          {getInitials(passport.fullName)}
        </Text>
      </View>
      <View style={styles.recentText}>
        <Text numberOfLines={1} style={[styles.recentName, { color: theme.colors.foreground, fontFamily: theme.fonts.sansMedium }]}>
          {passport.fullName || passport.originalFilename || `Passport #${passport.id}`}
        </Text>
        <Text numberOfLines={1} style={[styles.recentMeta, { color: theme.colors.mutedForeground, fontFamily: theme.fonts.sans }]}>
          {passport.passportNumber || "No number"}
        </Text>
      </View>
      <StatusBadge status={passport.status} />
    </Pressable>
  );
}

function AdminDashboard() {
  const theme = useTheme();
  const tabBarInset = useTabBarInset(28);
  const { user } = useAuth();
  const isSuperuser = user?.role === "superuser";

  const statsQuery = useGetPassportStats({
    query: { queryKey: getGetPassportStatsQueryKey(), staleTime: 30_000 },
  });
  const companiesQuery = useListCompanies(undefined, {
    query: { queryKey: getListCompaniesQueryKey(), staleTime: 60_000 },
  });
  const clientsQuery = useListClients(undefined, {
    query: { queryKey: getListClientsQueryKey(), staleTime: 60_000 },
  });
  const invoicesQuery = useListBillingDocuments(
    { kind: "invoice" },
    { query: { queryKey: getListBillingDocumentsQueryKey({ kind: "invoice" }), staleTime: 60_000 } },
  );
  const expensesQuery = useListExpenses(undefined, {
    query: { queryKey: getListExpensesQueryKey(), staleTime: 60_000 },
  });
  const usersQuery = useListUsers({
    query: { queryKey: getListUsersQueryKey(), staleTime: 60_000 },
  });

  const loading =
    statsQuery.isLoading ||
    companiesQuery.isLoading ||
    clientsQuery.isLoading ||
    invoicesQuery.isLoading ||
    expensesQuery.isLoading ||
    usersQuery.isLoading;

  const stats = statsQuery.data;
  const expensesMtd = useMemo(() => {
    const now = new Date();
    const month = now.getMonth();
    const year = now.getFullYear();
    return (expensesQuery.data ?? [])
      .filter((e) => {
        if (!e.expenseDate) return false;
        const d = new Date(e.expenseDate);
        return d.getMonth() === month && d.getFullYear() === year;
      })
      .reduce((sum, e) => sum + Number(e.amount || 0), 0);
  }, [expensesQuery.data]);

  const pendingUsers = (usersQuery.data ?? []).filter((u) => !u.isApproved && !u.isBlocked).length;
  const recentUploads = stats?.recentUploads ?? [];
  const companyName = useMemo(() => {
    if (!user?.companyId) return undefined;
    return companiesQuery.data?.find((c) => c.id === user.companyId)?.name;
  }, [user?.companyId, companiesQuery.data]);

  const total = stats?.total ?? 0;
  const completed = stats?.completed ?? 0;
  const processing = stats?.processing ?? 0;
  const failed = stats?.failed ?? 0;
  const safeTotal = Math.max(total, 1);

  return (
    <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: tabBarInset }]} showsVerticalScrollIndicator={false}>
      <View style={pageLayoutStyles.brandRow}>
        <Feather name="home" size={14} color={theme.colors.mutedForeground} />
        <Text style={[pageLayoutStyles.brandLabel, { color: theme.colors.mutedForeground, fontFamily: theme.fonts.sansSemibold }]}>
          OVERVIEW
        </Text>
      </View>

      <AdminHero
        name={user?.name}
        role={user?.role}
        email={user?.email}
        phone={user?.phone}
        designation={user?.designation}
        org={companyName}
      />

      {pendingUsers > 0 ? (
        <AlertBanner
          tone="amber"
          text={`${pendingUsers} user${pendingUsers !== 1 ? "s" : ""} awaiting approval`}
          onPress={isSuperuser ? () => router.push("/(tabs)/more") : undefined}
        />
      ) : null}
      {processing > 0 ? (
        <AlertBanner
          tone="blue"
          text={`${processing} passport${processing !== 1 ? "s" : ""} processing`}
          onPress={() => router.push("/(tabs)/master")}
        />
      ) : null}
      {failed > 0 ? (
        <AlertBanner
          tone="rose"
          text={`${failed} passport${failed !== 1 ? "s" : ""} need attention`}
          onPress={() => router.push("/(tabs)/master")}
        />
      ) : null}

      <SectionCard title="Passport operations" subtitle={`${total} candidates in system`}>
        <View style={[styles.pipelineTrack, { backgroundColor: theme.colors.muted }]}>
          {loading ? (
            <View style={[styles.pipelineFill, { width: "30%", backgroundColor: theme.colors.border }]} />
          ) : total === 0 ? (
            <View style={[styles.pipelineFill, { width: "100%", backgroundColor: theme.colors.border }]} />
          ) : (
            <>
              {completed > 0 ? (
                <View style={[styles.pipelineFill, { flex: completed / safeTotal, backgroundColor: "#14b8a6" }]} />
              ) : null}
              {processing > 0 ? (
                <View style={[styles.pipelineFill, { flex: processing / safeTotal, backgroundColor: "#3b82f6" }]} />
              ) : null}
              {failed > 0 ? (
                <View style={[styles.pipelineFill, { flex: failed / safeTotal, backgroundColor: "#f43f5e" }]} />
              ) : null}
            </>
          )}
        </View>
        <View style={styles.statGrid}>
          <StatCell label="Total" value={total} icon="users" loading={loading} onPress={() => router.push("/(tabs)/master")} />
          <StatCell label="OCR done" value={completed} icon="check-circle" tint={{ bg: "#ccfbf1", icon: "#0f766e" }} loading={loading} />
          <StatCell label="Processing" value={processing} icon="clock" tint={{ bg: "#dbeafe", icon: "#1d4ed8" }} loading={loading} />
          <StatCell label="Failed" value={failed} icon="alert-circle" tint={{ bg: "#ffe4e6", icon: "#be123c" }} loading={loading} />
        </View>
      </SectionCard>

      <SectionCard title="Business overview" subtitle="Companies, billing & expenses">
        <View style={styles.statGrid}>
          <StatCell
            label="Companies"
            value={companiesQuery.data?.length ?? 0}
            icon="briefcase"
            tint={{ bg: "#ffedd5", icon: "#c2410c" }}
            loading={loading}
          />
          <StatCell
            label="Clients"
            value={clientsQuery.data?.length ?? 0}
            icon="home"
            tint={{ bg: "#ede9fe", icon: "#6d28d9" }}
            loading={loading}
          />
          <StatCell
            label="Invoices"
            value={invoicesQuery.data?.length ?? 0}
            icon="file-text"
            tint={{ bg: "#e0f2fe", icon: "#0369a1" }}
            loading={loading}
            onPress={() => router.push("/(tabs)/billing")}
          />
          <StatCell
            label="Expenses MTD"
            value={fmtMVRCompact(expensesMtd)}
            icon="dollar-sign"
            tint={{ bg: "#ecfdf5", icon: "#047857" }}
            loading={loading}
            onPress={() => router.push("/(tabs)/expenses")}
          />
        </View>
      </SectionCard>

      <SectionCard title="Recent uploads" subtitle="Latest passport submissions">
        {loading ? (
          <ActivityIndicator color={theme.colors.primary} style={styles.recentLoader} />
        ) : recentUploads.length === 0 ? (
          <Text style={[styles.emptyRecent, { color: theme.colors.mutedForeground, fontFamily: theme.fonts.sans }]}>
            No uploads yet
          </Text>
        ) : (
          <View style={styles.recentList}>
            {recentUploads.slice(0, 5).map((passport, index) => (
              <RecentUploadRow
                key={passport.id}
                passport={passport}
                onPress={() => router.push("/(tabs)/master")}
                isLast={index === Math.min(recentUploads.length, 5) - 1}
              />
            ))}
          </View>
        )}
        {!loading && recentUploads.length > 0 ? (
          <Pressable onPress={() => router.push("/(tabs)/master")} style={styles.viewAllBtn}>
            <Text style={[styles.viewAllText, { color: theme.colors.primary, fontFamily: theme.fonts.sansMedium }]}>
              View master list
            </Text>
            <Feather name="arrow-right" size={14} color={theme.colors.primary} />
          </Pressable>
        ) : null}
      </SectionCard>
    </ScrollView>
  );
}

function StaffDashboard() {
  const theme = useTheme();
  const tabBarInset = useTabBarInset(28);
  const { user } = useAuth();
  const role = user?.role ?? "";
  const canSeeStats = role === "agent";

  const { data: stats, isLoading } = useGetPassportStats({
    query: {
      queryKey: getGetPassportStatsQueryKey(),
      enabled: canSeeStats,
      staleTime: 30_000,
    },
  });

  return (
    <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: tabBarInset }]} showsVerticalScrollIndicator={false}>
      <AdminHero
        name={user?.name}
        role={user?.role}
        email={user?.email}
        phone={user?.phone}
        designation={user?.designation}
      />

      {canSeeStats ? (
        <SectionCard title="Your operations" subtitle="Passport pipeline">
          <View style={styles.statGrid}>
            <StatCell label="Total" value={isLoading ? "…" : (stats?.total ?? 0)} icon="users" />
            <StatCell label="OCR done" value={isLoading ? "…" : (stats?.completed ?? 0)} icon="check-circle" tint={{ bg: "#ccfbf1", icon: "#0f766e" }} />
            <StatCell label="Processing" value={isLoading ? "…" : (stats?.processing ?? 0)} icon="clock" tint={{ bg: "#dbeafe", icon: "#1d4ed8" }} />
            <StatCell label="Failed" value={isLoading ? "…" : (stats?.failed ?? 0)} icon="alert-circle" tint={{ bg: "#ffe4e6", icon: "#be123c" }} />
          </View>
        </SectionCard>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Welcome back</CardTitle>
            <CardDescription>Your workspace is ready.</CardDescription>
          </CardHeader>
          <CardContent>
            <Text style={{ color: theme.colors.mutedForeground, fontFamily: theme.fonts.sans, fontSize: 14 }}>
              Signed in as {user?.email ?? "unknown"}
            </Text>
          </CardContent>
        </Card>
      )}
    </ScrollView>
  );
}

export default function DashboardScreen() {
  const theme = useTheme();
  const { user } = useAuth();
  const role = user?.role ?? "";
  const isAdminDashboard = role === "admin" || role === "superuser";

  return (
    <SafeAreaView style={[pageLayoutStyles.safe, { backgroundColor: theme.colors.background }]} edges={["top"]}>
      {isAdminDashboard ? <AdminDashboard /> : <StaffDashboard />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 14, paddingTop: 8, gap: 12 },
  alertBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  alertText: { flex: 1, fontSize: 13 },
  sectionCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 12,
  },
  sectionCardHead: { gap: 2 },
  sectionCardTitle: { fontSize: 15, letterSpacing: -0.2 },
  sectionCardSub: { fontSize: 12 },
  pipelineTrack: {
    flexDirection: "row",
    height: 6,
    borderRadius: 999,
    overflow: "hidden",
  },
  pipelineFill: { height: "100%", minWidth: 4 },
  statGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  statCellWrap: {
    width: "48%",
    maxWidth: "48%",
    flexGrow: 0,
    flexShrink: 0,
  },
  statCell: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 10,
    minHeight: 58,
  },
  statCellIcon: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  statCellBody: { flex: 1, gap: 2, minWidth: 0 },
  statCellValue: { fontSize: 17, letterSpacing: -0.3 },
  statCellLabel: { fontSize: 11 },
  recentLoader: { paddingVertical: 16 },
  emptyRecent: { fontSize: 13, textAlign: "center", paddingVertical: 12 },
  recentList: { gap: 0 },
  recentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
  },
  recentAvatar: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  recentAvatarText: { fontSize: 11 },
  recentText: { flex: 1, gap: 2, minWidth: 0 },
  recentName: { fontSize: 14 },
  recentMeta: { fontSize: 12 },
  statusBadge: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  statusBadgeText: { fontSize: 8, fontWeight: "700", letterSpacing: 0.25 },
  viewAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingTop: 4,
  },
  viewAllText: { fontSize: 13 },
});
