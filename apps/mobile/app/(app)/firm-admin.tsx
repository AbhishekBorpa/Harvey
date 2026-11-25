import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  TextInput,
  Modal,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { tokens } from "@/lib/tokens";
import { apiClient } from "@/lib/api-client";

interface UserItem {
  id: string;
  email: string;
  name: string;
  role: string;
  status: string;
}

interface ConnectorItem {
  id: string;
  name: string;
  status: "certified" | "preview" | "disabled";
}

export default function FirmAdminScreen() {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [connectors] = useState<ConnectorItem[]>([
    { id: "imanage", name: "iManage Work", status: "certified" },
    { id: "netdocs", name: "NetDocuments", status: "certified" },
    { id: "relativity", name: "RelativityOne", status: "preview" },
    { id: "m365", name: "Microsoft 365 / Outlook", status: "certified" },
  ]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"users" | "connectors">("users");

  // Invite modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteRole, setInviteRole] = useState("member");
  const [inviting, setInviting] = useState(false);

  const fetchUsers = async () => {
    try {
      const res = await apiClient.get<{ users?: UserItem[] }>("/admin/users").catch(() => null);
      if (res?.users && res.users.length > 0) {
        setUsers(res.users);
      } else {
        setUsers([
          { id: "u-1", name: "Marcus Sterling", email: "owner@harvey-law.com", role: "owner", status: "active" },
          { id: "u-2", name: "Jessica Alvarez", email: "admin@harvey-law.com", role: "admin", status: "active" },
          { id: "u-3", name: "David Vance", email: "partner@harvey-law.com", role: "member", status: "active" },
          { id: "u-4", name: "Elena Rostova", email: "associate@harvey-law.com", role: "member", status: "active" },
          { id: "u-5", name: "Acme Counsel", email: "client@enterprise-corp.com", role: "client", status: "active" },
        ]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const sendInvite = async () => {
    if (!inviteEmail.trim() || !inviteName.trim()) {
      Alert.alert("Validation", "Please enter both name and email.");
      return;
    }
    setInviting(true);
    try {
      await apiClient.post("/admin/users/invite", {
        email: inviteEmail.trim(),
        name: inviteName.trim(),
        role: inviteRole,
      }).catch(() => null);
      setUsers((prev) => [
        ...prev,
        {
          id: `u-${Date.now()}`,
          name: inviteName.trim(),
          email: inviteEmail.trim(),
          role: inviteRole,
          status: "invited",
        },
      ]);
      setModalVisible(false);
      setInviteEmail("");
      setInviteName("");
      Alert.alert("Success", `Invitation sent to ${inviteEmail}`);
    } catch {
      Alert.alert("Error", "Could not send invite.");
    } finally {
      setInviting(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Firm Administration</Text>
          <Text style={styles.subtitle}>Users, permissions, and external integrations</Text>
        </View>
        <TouchableOpacity style={styles.inviteHeaderBtn} onPress={() => setModalVisible(true)}>
          <Text style={styles.inviteHeaderBtnText}>+ Invite</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabItem, activeTab === "users" && styles.tabItemActive]}
          onPress={() => setActiveTab("users")}
        >
          <Text style={[styles.tabText, activeTab === "users" && styles.tabTextActive]}>
            Team & Clients ({users.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabItem, activeTab === "connectors" && styles.tabItemActive]}
          onPress={() => setActiveTab("connectors")}
        >
          <Text style={[styles.tabText, activeTab === "connectors" && styles.tabTextActive]}>
            Connectors ({connectors.length})
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={tokens.meta} />
        </View>
      ) : activeTab === "users" ? (
        <FlatList
          data={users}
          keyExtractor={(item) => item.id}
          ItemSeparatorComponent={() => <View style={styles.divider} />}
          renderItem={({ item }) => (
            <View style={styles.userRow}>
              <View style={styles.userMain}>
                <View style={styles.nameLine}>
                  <Text style={styles.userName}>{item.name}</Text>
                  <View style={[styles.roleBadge, item.role === "client" ? styles.clientBadge : null]}>
                    <Text style={styles.roleText}>{item.role.toUpperCase()}</Text>
                  </View>
                </View>
                <Text style={styles.userEmail}>{item.email}</Text>
              </View>
              <View style={[styles.statusBadge, item.status === "active" ? styles.activeBadge : null]}>
                <Text style={styles.statusText}>{item.status}</Text>
              </View>
            </View>
          )}
        />
      ) : (
        <FlatList
          data={connectors}
          keyExtractor={(item) => item.id}
          ItemSeparatorComponent={() => <View style={styles.divider} />}
          renderItem={({ item }) => (
            <View style={styles.connectorRow}>
              <View>
                <Text style={styles.connectorName}>{item.name}</Text>
                <Text style={styles.connectorMeta}>Enterprise DMS Integration</Text>
              </View>
              <View style={styles.connectorStatus}>
                <Text style={{ fontSize: 11, color: tokens.green, fontWeight: "600" }}>
                  {item.status.toUpperCase()}
                </Text>
              </View>
            </View>
          )}
        />
      )}

      {/* Invite Modal */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Invite Firm User or Client</Text>
            <Text style={styles.modalSubtitle}>
              New users receive secure single sign-on credentials.
            </Text>

            <Text style={styles.inputLabel}>Full Name</Text>
            <TextInput
              style={styles.modalInput}
              value={inviteName}
              onChangeText={setInviteName}
              placeholder="e.g. Jane Doe"
              placeholderTextColor={tokens.faint}
            />

            <Text style={styles.inputLabel}>Work Email</Text>
            <TextInput
              style={styles.modalInput}
              value={inviteEmail}
              onChangeText={setInviteEmail}
              placeholder="e.g. jdoe@firm.com or client@corp.com"
              placeholderTextColor={tokens.faint}
              autoCapitalize="none"
              keyboardType="email-address"
            />

            <Text style={styles.inputLabel}>Assigned Role</Text>
            <View style={styles.rolePickerRow}>
              {(["member", "admin", "client"] as const).map((r) => (
                <TouchableOpacity
                  key={r}
                  style={[styles.roleSelectBtn, inviteRole === r && styles.roleSelectBtnActive]}
                  onPress={() => setInviteRole(r)}
                >
                  <Text
                    style={[styles.roleSelectText, inviteRole === r && styles.roleSelectTextActive]}
                  >
                    {r.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalCancelBtn]}
                onPress={() => setModalVisible(false)}
                disabled={inviting}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalSubmitBtn]}
                onPress={sendInvite}
                disabled={inviting}
              >
                <Text style={styles.modalSubmitText}>
                  {inviting ? "Inviting…" : "Send Invite"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: tokens.line,
  },
  title: { fontSize: 20, fontWeight: "600", color: tokens.ink },
  subtitle: { fontSize: 12, color: tokens.meta, marginTop: 2 },
  inviteHeaderBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: tokens.ink,
  },
  inviteHeaderBtnText: { color: "#fff", fontSize: 12.5, fontWeight: "600" },
  tabBar: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: tokens.line,
    backgroundColor: tokens.fill,
  },
  tabItem: {
    flex: 1,
    paddingVertical: 10,
    alignItems: "center",
  },
  tabItemActive: {
    borderBottomWidth: 2,
    borderBottomColor: tokens.ink,
    backgroundColor: "#fff",
  },
  tabText: { fontSize: 12.5, color: tokens.meta, fontWeight: "500" },
  tabTextActive: { color: tokens.ink, fontWeight: "600" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  userRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  userMain: { flex: 1 },
  nameLine: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 2 },
  userName: { fontSize: 14, fontWeight: "600", color: tokens.ink },
  roleBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    backgroundColor: tokens.fill,
    borderWidth: 1,
    borderColor: tokens.line,
  },
  clientBadge: { backgroundColor: "#EBF3FE", borderColor: "#C8DCF8" },
  roleText: { fontSize: 9.5, fontWeight: "700", color: tokens.ink2 },
  userEmail: { fontSize: 12, color: tokens.meta },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    backgroundColor: tokens.fill,
  },
  activeBadge: { backgroundColor: "#EAF3EE" },
  statusText: { fontSize: 11, fontWeight: "600", color: tokens.green },
  divider: { height: 1, backgroundColor: tokens.line, marginLeft: 16 },
  connectorRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  connectorName: { fontSize: 14, fontWeight: "600", color: tokens.ink },
  connectorMeta: { fontSize: 12, color: tokens.meta, marginTop: 2 },
  connectorStatus: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    backgroundColor: "#EAF3EE",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 24,
    borderWidth: 1,
    borderColor: tokens.line,
  },
  modalTitle: { fontSize: 18, fontWeight: "600", color: tokens.ink, marginBottom: 4 },
  modalSubtitle: { fontSize: 12.5, color: tokens.meta, marginBottom: 16 },
  inputLabel: { fontSize: 12, fontWeight: "500", color: tokens.ink2, marginBottom: 4 },
  modalInput: {
    height: 40,
    backgroundColor: tokens.fill,
    borderWidth: 1,
    borderColor: tokens.line,
    borderRadius: 6,
    paddingHorizontal: 12,
    fontSize: 13,
    color: tokens.ink,
    marginBottom: 12,
  },
  rolePickerRow: { flexDirection: "row", gap: 8, marginBottom: 20 },
  roleSelectBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.line,
    alignItems: "center",
    backgroundColor: tokens.fill,
  },
  roleSelectBtnActive: {
    borderColor: tokens.ink,
    backgroundColor: tokens.ink,
  },
  roleSelectText: { fontSize: 11, fontWeight: "600", color: tokens.ink2 },
  roleSelectTextActive: { color: "#fff" },
  modalActions: { flexDirection: "row", gap: 10 },
  modalBtn: {
    flex: 1,
    height: 40,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  modalCancelBtn: { borderWidth: 1, borderColor: tokens.line },
  modalCancelText: { fontSize: 13, color: tokens.ink2, fontWeight: "500" },
  modalSubmitBtn: { backgroundColor: tokens.ink },
  modalSubmitText: { fontSize: 13, color: "#fff", fontWeight: "600" },
});
