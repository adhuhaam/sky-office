import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useChangePassword, useUpdateProfile } from "@leo/api-client-react";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { KeyboardSheet } from "@/components/KeyboardAvoid";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { useTheme } from "@/hooks/useTheme";
import { useTabBarInset } from "@/hooks/useTabBarInset";
import { pageLayoutStyles } from "@/lib/page-layout-styles";
import { useAuth } from "@/lib/auth";
import { APP_NAME } from "@/lib/brand";

function getInitials(name: string | null | undefined): string {
  const parts = (name ?? "U").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function formatRole(role: string | null | undefined): string {
  if (!role) return "Member";
  return role.charAt(0).toUpperCase() + role.slice(1);
}

function extractError(err: unknown): string {
  if (err && typeof err === "object" && "message" in err && typeof err.message === "string") {
    return err.message;
  }
  return "Something went wrong. Please try again.";
}

function SectionLabel({ children }: { children: string }) {
  const theme = useTheme();
  return (
    <Text style={[styles.sectionLabel, { color: theme.colors.mutedForeground, fontFamily: theme.fonts.sansSemibold }]}>
      {children}
    </Text>
  );
}

function SettingsGroup({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={[styles.settingsGroup, { borderColor: theme.colors.cardBorder, backgroundColor: theme.colors.card }]}>
      {children}
    </View>
  );
}

function SettingsRow({
  icon,
  label,
  value,
  onPress,
  showChevron = false,
  destructive = false,
  isLast = false,
}: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  value?: string;
  onPress?: () => void;
  showChevron?: boolean;
  destructive?: boolean;
  isLast?: boolean;
}) {
  const theme = useTheme();
  const content = (
    <View style={[styles.settingsRow, !isLast && { borderBottomColor: theme.colors.border, borderBottomWidth: StyleSheet.hairlineWidth }]}>
      <View style={[styles.settingsIcon, { backgroundColor: destructive ? "#ffe4e6" : theme.colors.accent }]}>
        <Feather name={icon} size={16} color={destructive ? theme.colors.destructive : theme.colors.primary} />
      </View>
      <View style={styles.settingsText}>
        <Text
          style={[
            styles.settingsLabel,
            {
              color: destructive ? theme.colors.destructive : theme.colors.foreground,
              fontFamily: theme.fonts.sansMedium,
            },
          ]}
        >
          {label}
        </Text>
        {value ? (
          <Text
            numberOfLines={1}
            style={[styles.settingsValue, { color: theme.colors.mutedForeground, fontFamily: theme.fonts.sans }]}
          >
            {value}
          </Text>
        ) : null}
      </View>
      {showChevron ? <Feather name="chevron-right" size={18} color={theme.colors.mutedForeground} /> : null}
    </View>
  );

  if (onPress) {
    return <Pressable onPress={onPress}>{content}</Pressable>;
  }
  return content;
}

function ProfileEditSheet({
  visible,
  name,
  phone,
  designation,
  role,
  saving,
  error,
  onChangeName,
  onChangePhone,
  onChangeDesignation,
  onClose,
  onSave,
}: {
  visible: boolean;
  name: string;
  phone: string;
  designation: string;
  role: string | null | undefined;
  saving: boolean;
  error: string | null;
  onChangeName: (v: string) => void;
  onChangePhone: (v: string) => void;
  onChangeDesignation: (v: string) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  const theme = useTheme();

  return (
    <KeyboardSheet
      visible={visible}
      onClose={onClose}
      title="Edit profile"
      footer={
        <>
          <Button variant="outline" onPress={onClose} style={styles.footerBtn}>
            Cancel
          </Button>
          <Button onPress={onSave} loading={saving} style={styles.footerBtn}>
            Save changes
          </Button>
        </>
      }
    >
      {error ? <Alert>{error}</Alert> : null}
      <Field label="Full name">
        <Input value={name} onChangeText={onChangeName} placeholder="Your name" autoComplete="name" />
      </Field>
      <Field label="Phone">
        <Input
          value={phone}
          onChangeText={onChangePhone}
          placeholder="Phone number"
          keyboardType="phone-pad"
          autoComplete="tel"
        />
      </Field>
      <Field label="Designation">
        <Input
          value={designation}
          onChangeText={onChangeDesignation}
          placeholder="e.g. Operations manager"
          autoComplete="organization-title"
        />
      </Field>
      <Field label="Role">
        <View style={[styles.readonlyField, { backgroundColor: theme.colors.muted, borderColor: theme.colors.border }]}>
          <Text style={[styles.readonlyFieldText, { color: theme.colors.mutedForeground, fontFamily: theme.fonts.sansMedium }]}>
            {formatRole(role)}
          </Text>
        </View>
      </Field>
    </KeyboardSheet>
  );
}

function PasswordSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const theme = useTheme();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const changeMutation = useChangePassword({
    mutation: {
      onSuccess: () => {
        setSuccess(true);
        setError(null);
        setNewPassword("");
        setConfirmPassword("");
        setTimeout(() => {
          setSuccess(false);
          onClose();
        }, 1200);
      },
      onError: (err) => setError(extractError(err)),
    },
  });

  useEffect(() => {
    if (!visible) {
      setNewPassword("");
      setConfirmPassword("");
      setError(null);
      setSuccess(false);
      setShowNew(false);
    }
  }, [visible]);

  function save() {
    setError(null);
    if (newPassword.length < 6) {
      setError("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New passwords do not match.");
      return;
    }
    changeMutation.mutate({ data: { newPassword } });
  }

  return (
    <KeyboardSheet
      visible={visible}
      onClose={onClose}
      title="Change password"
      footer={
        <>
          <Button variant="outline" onPress={onClose} style={styles.footerBtn}>
            Cancel
          </Button>
          <Button onPress={save} loading={changeMutation.isPending} style={styles.footerBtn}>
            Update password
          </Button>
        </>
      }
    >
      <Text style={[styles.sheetHint, { color: theme.colors.mutedForeground, fontFamily: theme.fonts.sans }]}>
        Choose a strong password with at least 6 characters.
      </Text>

      {success ? (
        <View style={[styles.successBanner, { backgroundColor: theme.colors.accent }]}>
          <Feather name="check-circle" size={16} color={theme.colors.primary} />
          <Text style={[styles.successText, { color: theme.colors.accentForeground, fontFamily: theme.fonts.sansMedium }]}>
            Password updated successfully
          </Text>
        </View>
      ) : null}

      {error ? <Alert>{error}</Alert> : null}

      <Field label="New password">
        <View>
          <Input
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry={!showNew}
            autoComplete="new-password"
            placeholder="Min 6 characters"
            style={styles.passwordInput}
          />
          <Pressable onPress={() => setShowNew((v) => !v)} style={styles.eyeBtn} hitSlop={8}>
            <Feather name={showNew ? "eye-off" : "eye"} size={18} color={theme.colors.mutedForeground} />
          </Pressable>
        </View>
      </Field>

      <Field label="Confirm new password">
        <Input
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry={!showNew}
          autoComplete="new-password"
          placeholder="Repeat new password"
        />
      </Field>
    </KeyboardSheet>
  );
}

export default function MoreScreen() {
  const theme = useTheme();
  const tabBarInset = useTabBarInset();
  const { user, logout, refresh } = useAuth();

  const [editOpen, setEditOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [designation, setDesignation] = useState(user?.designation ?? "");
  const [profileError, setProfileError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    setName(user?.name ?? "");
    setPhone(user?.phone ?? "");
    setDesignation(user?.designation ?? "");
  }, [user?.name, user?.phone, user?.designation]);

  const profileMutation = useUpdateProfile({
    mutation: {
      onSuccess: async () => {
        setProfileError(null);
        await refresh();
        setEditOpen(false);
        setToast("Profile updated");
        setTimeout(() => setToast(null), 2500);
      },
      onError: (err) => {
        setProfileError(extractError(err));
      },
    },
  });

  function openEdit() {
    setName(user?.name ?? "");
    setPhone(user?.phone ?? "");
    setDesignation(user?.designation ?? "");
    setProfileError(null);
    setEditOpen(true);
  }

  function saveProfile() {
    setProfileError(null);
    if (!name.trim()) {
      setProfileError("Name is required.");
      return;
    }
    profileMutation.mutate({
      data: {
        name: name.trim(),
        phone: phone.trim() || null,
        designation: designation.trim() || null,
      },
    });
  }

  const designationLabel = user?.designation?.trim() || "Not set";
  const roleLabel = formatRole(user?.role);

  return (
    <SafeAreaView style={[pageLayoutStyles.safe, { backgroundColor: theme.colors.background }]} edges={["top"]}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: tabBarInset }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={pageLayoutStyles.brandRow}>
          <Feather name="user" size={14} color={theme.colors.mutedForeground} />
          <Text style={[pageLayoutStyles.brandLabel, { color: theme.colors.mutedForeground, fontFamily: theme.fonts.sansSemibold }]}>
            ACCOUNT
          </Text>
        </View>

        <Text style={[pageLayoutStyles.pageTitle, { color: theme.colors.foreground, fontFamily: theme.fonts.sansBold }]}>
          More
        </Text>
        <Text style={[pageLayoutStyles.pageSub, { color: theme.colors.mutedForeground, fontFamily: theme.fonts.sans }]}>
          Manage your profile, security, and sign-in.
        </Text>

        {toast ? (
          <View style={[styles.toast, { backgroundColor: theme.colors.primary }]}>
            <Feather name="check" size={14} color={theme.colors.primaryForeground} />
            <Text style={[styles.toastText, { color: theme.colors.primaryForeground, fontFamily: theme.fonts.sansMedium }]}>
              {toast}
            </Text>
          </View>
        ) : null}

        <View style={[styles.profileCard, { borderColor: theme.colors.cardBorder }]}>
          <LinearGradient
            colors={[theme.colors.accent, theme.colors.card]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.profileGradient}
          >
            <View style={[styles.avatarRing, { borderColor: theme.colors.card }]}>
              <View style={[styles.avatar, { backgroundColor: theme.colors.primary }]}>
                <Text style={[styles.avatarText, { color: theme.colors.primaryForeground, fontFamily: theme.fonts.sansBold }]}>
                  {getInitials(user?.name)}
                </Text>
              </View>
            </View>
            <Text style={[styles.profileName, { color: theme.colors.foreground, fontFamily: theme.fonts.sansBold }]}>
              {user?.name ?? "User"}
            </Text>
            <Text style={[styles.profileEmail, { color: theme.colors.mutedForeground, fontFamily: theme.fonts.sans }]}>
              {user?.email ?? ""}
            </Text>
            <View style={[styles.rolePill, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
              <Feather name="shield" size={12} color={theme.colors.primary} />
              <Text style={[styles.rolePillText, { color: theme.colors.accentForeground, fontFamily: theme.fonts.sansSemibold }]}>
                {roleLabel}
              </Text>
            </View>
            {user?.designation?.trim() ? (
              <Text style={[styles.profileDesignation, { color: theme.colors.mutedForeground, fontFamily: theme.fonts.sans }]}>
                {user.designation.trim()}
              </Text>
            ) : null}
            <Pressable
              onPress={openEdit}
              style={[styles.editProfileBtn, { backgroundColor: theme.colors.primary, borderColor: theme.colors.primaryBorder }]}
            >
              <Feather name="edit-2" size={14} color={theme.colors.primaryForeground} />
              <Text style={[styles.editProfileText, { color: theme.colors.primaryForeground, fontFamily: theme.fonts.sansMedium }]}>
                Edit profile
              </Text>
            </Pressable>
          </LinearGradient>
        </View>

        <SectionLabel>Account</SectionLabel>
        <SettingsGroup>
          <SettingsRow icon="mail" label="Email" value={user?.email ?? "—"} />
          <SettingsRow icon="phone" label="Phone" value={phone.trim() || "Not set"} onPress={openEdit} showChevron />
          <SettingsRow
            icon="briefcase"
            label="Designation"
            value={designationLabel}
            onPress={openEdit}
            showChevron
          />
          <SettingsRow
            icon="shield"
            label="Role"
            value={roleLabel}
            isLast
          />
        </SettingsGroup>
        <Text style={[styles.groupHint, { color: theme.colors.mutedForeground, fontFamily: theme.fonts.sans }]}>
          Email and role are set by your administrator.
        </Text>

        <SectionLabel>Security</SectionLabel>
        <SettingsGroup>
          <SettingsRow
            icon="lock"
            label="Change password"
            value="Update your sign-in password"
            onPress={() => setPasswordOpen(true)}
            showChevron
            isLast
          />
        </SettingsGroup>

        <Pressable
          onPress={() => logout()}
          style={[styles.signOutBtn, { borderColor: "#fecaca", backgroundColor: "#fff1f2" }]}
        >
          <Feather name="log-out" size={18} color={theme.colors.destructive} />
          <Text style={[styles.signOutText, { color: theme.colors.destructive, fontFamily: theme.fonts.sansSemibold }]}>
            Sign out
          </Text>
        </Pressable>

        <Text style={[styles.versionHint, { color: theme.colors.mutedForeground, fontFamily: theme.fonts.sans }]}>
          {APP_NAME} · Signed in as {formatRole(user?.role)}
        </Text>
      </ScrollView>

      <ProfileEditSheet
        visible={editOpen}
        name={name}
        phone={phone}
        designation={designation}
        role={user?.role}
        saving={profileMutation.isPending}
        error={profileError}
        onChangeName={setName}
        onChangePhone={setPhone}
        onChangeDesignation={setDesignation}
        onClose={() => setEditOpen(false)}
        onSave={saveProfile}
      />

      <PasswordSheet visible={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 14,
    paddingTop: 10,
    gap: 14,
  },
  sectionLabel: {
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    marginTop: 4,
    marginBottom: -6,
    paddingHorizontal: 4,
  },
  settingsGroup: {
    borderWidth: 1,
    borderRadius: 14,
    overflow: "hidden",
  },
  settingsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  settingsIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  settingsText: { flex: 1, gap: 2, minWidth: 0 },
  settingsLabel: { fontSize: 15 },
  settingsValue: { fontSize: 12 },
  groupHint: {
    fontSize: 12,
    lineHeight: 16,
    paddingHorizontal: 4,
    marginTop: -6,
  },
  profileCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: "hidden",
    marginTop: 2,
  },
  profileGradient: {
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 20,
    gap: 6,
  },
  avatarRing: {
    borderWidth: 3,
    borderRadius: 999,
    padding: 3,
    marginBottom: 4,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 26, letterSpacing: 0.5 },
  profileName: { fontSize: 22, letterSpacing: -0.4, textAlign: "center" },
  profileEmail: { fontSize: 13, textAlign: "center" },
  rolePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: 4,
  },
  rolePillText: { fontSize: 12 },
  profileDesignation: { fontSize: 13, textAlign: "center", marginTop: 2 },
  readonlyField: {
    minHeight: 40,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    justifyContent: "center",
  },
  readonlyFieldText: { fontSize: 16 },
  editProfileBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginTop: 10,
  },
  editProfileText: { fontSize: 14 },
  signOutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 14,
    marginTop: 6,
  },
  signOutText: { fontSize: 15 },
  versionHint: {
    fontSize: 11,
    textAlign: "center",
    marginTop: 2,
  },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    alignSelf: "center",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  toastText: { fontSize: 13 },
  footerBtn: { flex: 1 },
  passwordInput: { paddingRight: 40 },
  eyeBtn: {
    position: "absolute",
    right: 12,
    top: 10,
  },
  sheetHint: { fontSize: 13, lineHeight: 18 },
  successBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  successText: { fontSize: 13 },
});
