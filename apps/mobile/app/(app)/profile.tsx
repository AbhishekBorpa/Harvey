import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { tokens } from "@/lib/tokens";
import { useSession } from "@/lib/session";

export default function ProfileScreen() {
  const { user, signOut } = useSession();

  const handleSignOut = async () => {
    Alert.alert("Sign Out", "Are you sure you want to end this mobile session?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: async () => {
          await signOut();
          router.replace("/(auth)/login");
        },
      },
    ]);
  };

  const getRoleBadgeStyle = (role?: string) => {
    switch (role) {
      case "owner":
        return { bg: "#FBF2E3", border: "#F2DCB9", text: tokens.amber };
      case "admin":
        return { bg: "#EAF3EE", border: "#C5E2D2", text: tokens.green };
      case "client":
        return { bg: "#EBF3FE", border: "#C8DCF8", text: tokens.blue };
      default:
        return { bg: tokens.fill, border: tokens.line, text: tokens.ink };
    }
  };

  const badge = getRoleBadgeStyle(user?.role);

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>Account & Workspace</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.userCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {user?.name ? user.name.slice(0, 2).toUpperCase() : "HA"}
            </Text>
          </View>
          <Text style={styles.userName}>{user?.name ?? "Firm User"}</Text>
          <Text style={styles.userEmail}>{user?.email ?? "name@firm.com"}</Text>

          <View style={[styles.rolePill, { backgroundColor: badge.bg, borderColor: badge.border }]}>
            <Text style={[styles.rolePillText, { color: badge.text }]}>
              {(user?.role ?? "MEMBER").toUpperCase()}
            </Text>
          </View>
        </View>

        {/* Quick Module Navigation */}
        <View style={styles.section}>
          <Text style={styles.sectionHeader}>WORKSPACE MODULES</Text>
          <TouchableOpacity
            style={styles.featureRow}
            onPress={() => router.push("/(app)/tables")}
          >
            <View>
              <Text style={styles.featureName}>📊 Review Tables</Text>
              <Text style={styles.featureDesc}>Cross-document clause extraction</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.featureRow}
            onPress={() => router.push("/(app)/spaces")}
          >
            <View>
              <Text style={styles.featureName}>👥 Shared Spaces</Text>
              <Text style={styles.featureDesc}>Client-firm collaborative rooms</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.featureRow}
            onPress={() => router.push("/(app)/search")}
          >
            <View>
              <Text style={styles.featureName}>🔍 Global Discovery</Text>
              <Text style={styles.featureDesc}>Hybrid semantic & vector search</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.featureRow}
            onPress={() => router.push("/(app)/upload")}
          >
            <View>
              <Text style={styles.featureName}>📤 Upload & Ingest</Text>
              <Text style={styles.featureDesc}>Mobile document OCR & indexing</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.featureRow}
            onPress={() => router.push("/(app)/guidance")}
          >
            <View>
              <Text style={styles.featureName}>📚 Precedents & Playbooks</Text>
              <Text style={styles.featureDesc}>Approved clauses & fallback terms</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.featureRow}
            onPress={() => router.push("/(app)/calendar")}
          >
            <View>
              <Text style={styles.featureName}>📅 Deadlines & Milestones</Text>
              <Text style={styles.featureDesc}>Court filings, closings & statutes</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.featureRow}
            onPress={() => router.push("/(app)/notifications")}
          >
            <View>
              <Text style={styles.featureName}>🔔 Activity & Alerts</Text>
              <Text style={styles.featureDesc}>Real-time updates & sign-off feeds</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.featureRow}
            onPress={() => router.push("/(app)/agents")}
          >
            <View>
              <Text style={styles.featureName}>🤖 Autonomous Agents</Text>
              <Text style={styles.featureDesc}>Scheduled monitors & triggers</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.featureRow}
            onPress={() => router.push("/(app)/conflicts")}
          >
            <View>
              <Text style={styles.featureName}>⚖️ Conflict of Interest Check</Text>
              <Text style={styles.featureDesc}>Adverse parties & ethical clearance</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.featureRow}
            onPress={() => router.push("/(app)/time-tracker")}
          >
            <View>
              <Text style={styles.featureName}>⏱️ Billable Time Tracker</Text>
              <Text style={styles.featureDesc}>0.1h increments & ABA task codes</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.featureRow}
            onPress={() => router.push("/(app)/matter-access")}
          >
            <View>
              <Text style={styles.featureName}>🛡️ Ethical Walls & Matter ACL</Text>
              <Text style={styles.featureDesc}>Permission gates & screened personnel</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.featureRow}
            onPress={() => router.push("/(app)/voice-briefing")}
          >
            <View>
              <Text style={styles.featureName}>🎧 Audio Briefs & Dictation</Text>
              <Text style={styles.featureDesc}>Spoken matter digest & voice memos</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.featureRow}
            onPress={() => router.push("/(app)/client-intake")}
          >
            <View>
              <Text style={styles.featureName}>📝 Client Intake & Onboarding</Text>
              <Text style={styles.featureDesc}>Entity registration & engagement</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.featureRow}
            onPress={() => router.push("/(app)/offline-vault")}
          >
            <View>
              <Text style={styles.featureName}>💼 Courtroom Offline Binder</Text>
              <Text style={styles.featureDesc}>Encrypted local trial storage</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.featureRow}
            onPress={() => router.push("/(app)/exports")}
          >
            <View>
              <Text style={styles.featureName}>📦 Deliverables & Binders</Text>
              <Text style={styles.featureDesc}>Generated PDFs, redlines & CSVs</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>

          {(user?.role === "owner" || user?.role === "admin") && (
            <TouchableOpacity
              style={styles.featureRow}
              onPress={() => router.push("/(app)/analytics")}
            >
              <View>
                <Text style={styles.featureName}>📈 Firm Intelligence</Text>
                <Text style={styles.featureDesc}>Spend, tokens & system health</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </TouchableOpacity>
          )}

          {(user?.role === "client" || user?.role === "owner") && (
            <TouchableOpacity
              style={[styles.featureRow, { borderBottomWidth: 0 }]}
              onPress={() => router.push("/(app)/client-billing")}
            >
              <View>
                <Text style={styles.featureName}>💳 Billing & Invoices</Text>
                <Text style={styles.featureDesc}>Retainers & itemized fees</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionHeader}>WORKSPACE DETAILS</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Firm / Tenant</Text>
            <Text style={styles.infoVal}>{user?.workspaceName || "Harvey Law LLP"}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Data Residency</Text>
            <Text style={styles.infoVal}>{user?.region || "eu-west-1"}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Role Scope</Text>
            <Text style={styles.infoVal}>
              {user?.role === "owner"
                ? "Full Firm Oversight & Executive Approvals"
                : user?.role === "admin"
                ? "User Provisioning & Audit Compliance"
                : user?.role === "client"
                ? "Restricted External Client Portal"
                : "Active Legal Practice & Document Vault"}
            </Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionHeader}>SECURITY & AUDIT</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Authentication</Text>
            <Text style={styles.infoVal}>SAML / OIDC SSO with Hardware MFA</Text>
          </View>
          <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
            <Text style={styles.infoKey}>Permissions</Text>
            <Text style={styles.infoVal}>Resolved before retrieval (Fail Closed)</Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.switchRoleBtn}
          onPress={async () => {
            await signOut();
            router.replace("/(auth)/login");
          }}
        >
          <Text style={styles.switchRoleText}>Switch Role / Test Another Persona</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
          <Text style={styles.signOutText}>Sign Out of Harvey</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff" },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: tokens.line,
  },
  title: { fontSize: 20, fontWeight: "600", color: tokens.ink },
  content: { padding: 20 },
  userCard: {
    alignItems: "center",
    padding: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: tokens.card,
    marginBottom: 20,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: tokens.ink,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  avatarText: { color: "#fff", fontSize: 20, fontWeight: "600" },
  userName: { fontSize: 18, fontWeight: "600", color: tokens.ink, marginBottom: 2 },
  userEmail: { fontSize: 13, color: tokens.meta, marginBottom: 12 },
  rolePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  rolePillText: { fontSize: 11, fontWeight: "700" },
  section: {
    marginBottom: 18,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: tokens.line,
    padding: 16,
    backgroundColor: "#fff",
  },
  sectionHeader: { fontSize: 10, fontWeight: "700", color: tokens.meta, letterSpacing: 0.8, marginBottom: 10 },
  featureRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: tokens.line,
  },
  featureName: { fontSize: 13.5, fontWeight: "600", color: tokens.ink },
  featureDesc: { fontSize: 11.5, color: tokens.meta, marginTop: 2 },
  chevron: { fontSize: 18, color: tokens.faint, fontWeight: "500" },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: tokens.line,
  },
  infoKey: { fontSize: 12.5, color: tokens.meta },
  infoVal: { fontSize: 12.5, fontWeight: "500", color: tokens.ink, maxWidth: "60%", textAlign: "right" },
  switchRoleBtn: {
    height: 42,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: tokens.fill,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  switchRoleText: { fontSize: 13, fontWeight: "600", color: tokens.ink },
  signOutBtn: {
    height: 42,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: tokens.red,
    alignItems: "center",
    justifyContent: "center",
  },
  signOutText: { fontSize: 13, fontWeight: "600", color: tokens.red },
});
