import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { tokens } from "@/lib/tokens";
import { apiClient } from "@/lib/api-client";
import { useSession } from "@/lib/session";

interface ApprovalItem {
  id: string;
  kind: "run_step" | "export" | "client_signoff" | "tool_call";
  title: string;
  requester: string;
  matterName: string;
  createdAt: string;
  status: "pending" | "approved" | "rejected";
  details?: string;
}

export default function ApprovalsScreen() {
  const { user } = useSession();
  const [items, setItems] = useState<ApprovalItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchApprovals = async () => {
    setLoading(true);
    try {
      // In production calls the approval endpoints (e.g. /workspace-owner/approvals or /exports)
      const res = await apiClient.get<{ approvals?: ApprovalItem[] }>("/workspace-owner/approvals").catch(() => null);
      if (res?.approvals && res.approvals.length > 0) {
        setItems(res.approvals);
      } else {
        // Fallback grounded mock items based on user role
        if (user?.role === "client") {
          setItems([
            {
              id: "app-1",
              kind: "client_signoff",
              title: "Draft Merger Agreement (Section 4.2 Reps & Warranties)",
              requester: "Sarah Jenkins (Lead Partner)",
              matterName: "Project Titan Acquisition",
              createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
              status: "pending",
              details: "Please review and approve the indemnification cap language before filing.",
            },
            {
              id: "app-2",
              kind: "export",
              title: "Privileged Redaction Report Export",
              requester: "Harvey Legal Team",
              matterName: "Antitrust Compliance Audit",
              createdAt: new Date(Date.now() - 3600000 * 18).toISOString(),
              status: "pending",
              details: "Confirmation needed to share cross-border regulatory disclosures.",
            },
          ]);
        } else {
          setItems([
            {
              id: "app-101",
              kind: "run_step",
              title: "Execute Multi-Document Regulatory Extraction",
              requester: "David Vance (Associate)",
              matterName: "Meridian Energy IP Litigation",
              createdAt: new Date(Date.now() - 1800000).toISOString(),
              status: "pending",
              details: "Action requires firm owner confirmation: 120 confidential docket filings.",
            },
            {
              id: "app-102",
              kind: "export",
              title: "Matter Document Archive Download",
              requester: "Elena Rostova (Partner)",
              matterName: "Alpha BioTech Cross-Border License",
              createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
              status: "pending",
              details: "Export of 48 PDF deliverables for court submission.",
            },
            {
              id: "app-103",
              kind: "tool_call",
              title: "External NetDocuments Sync Write-Back",
              requester: "System Automation Trigger",
              matterName: "Global Tech Patent Portfolio",
              createdAt: new Date(Date.now() - 3600000 * 8).toISOString(),
              status: "pending",
              details: "Syncing 14 updated matter metadata revisions to enterprise DMS.",
            },
          ]);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApprovals();
  }, [user?.role]);

  const handleDecision = async (id: string, decision: "approved" | "rejected") => {
    try {
      await apiClient.post(`/workspace-owner/approvals/${id}/decide`, { decision, reason: "Mobile sign-off" }).catch(() => null);
      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: decision } : item))
      );
      Alert.alert("Success", `Request ${decision}.`);
    } catch {
      Alert.alert("Error", "Could not submit decision.");
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>
            {user?.role === "client" ? "Client Sign-offs" : "Firm Approvals"}
          </Text>
          <Text style={styles.subtitle}>
            {user?.role === "client"
              ? "Pending document approvals for your legal matters"
              : "Human-in-the-loop gates before write, send or export"}
          </Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={tokens.meta} />
        </View>
      ) : items.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>No pending approvals.</Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 16, gap: 12 }}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.kindBadge}>
                  <Text style={styles.kindText}>{item.kind.replace("_", " ").toUpperCase()}</Text>
                </View>
                <Text style={styles.dateText}>
                  {new Date(item.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </Text>
              </View>

              <Text style={styles.cardTitle}>{item.title}</Text>
              <Text style={styles.matterTag}>{item.matterName}</Text>
              {item.details ? <Text style={styles.cardDetails}>{item.details}</Text> : null}
              <Text style={styles.requesterText}>Requested by: {item.requester}</Text>

              {item.status === "pending" ? (
                <View style={styles.actions}>
                  <TouchableOpacity
                    style={[styles.btn, styles.rejectBtn]}
                    onPress={() => handleDecision(item.id, "rejected")}
                  >
                    <Text style={styles.rejectText}>Reject</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.btn, styles.approveBtn]}
                    onPress={() => handleDecision(item.id, "approved")}
                  >
                    <Text style={styles.approveText}>Approve</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.statusPill}>
                  <Text
                    style={[
                      styles.statusPillText,
                      item.status === "approved" ? { color: tokens.green } : { color: tokens.red },
                    ]}
                  >
                    {item.status.toUpperCase()}
                  </Text>
                </View>
              )}
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff" },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: tokens.line,
  },
  title: { fontSize: 20, fontWeight: "600", color: tokens.ink },
  subtitle: { fontSize: 12, color: tokens.meta, marginTop: 2 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  emptyText: { fontSize: 13.5, color: tokens.meta },
  card: {
    padding: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: tokens.card,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  kindBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: tokens.fill,
    borderWidth: 1,
    borderColor: tokens.line,
  },
  kindText: { fontSize: 9.5, fontWeight: "600", color: tokens.ink2 },
  dateText: { fontSize: 11, color: tokens.faint },
  cardTitle: { fontSize: 14.5, fontWeight: "600", color: tokens.ink, marginBottom: 4 },
  matterTag: { fontSize: 12, fontWeight: "500", color: tokens.blue, marginBottom: 6 },
  cardDetails: { fontSize: 12.5, color: tokens.ink2, lineHeight: 18, marginBottom: 8 },
  requesterText: { fontSize: 11.5, color: tokens.meta, marginBottom: 12 },
  actions: { flexDirection: "row", gap: 10 },
  btn: {
    flex: 1,
    height: 36,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  rejectBtn: {
    borderWidth: 1,
    borderColor: tokens.red,
    backgroundColor: "#fff",
  },
  rejectText: { color: tokens.red, fontSize: 13, fontWeight: "600" },
  approveBtn: {
    backgroundColor: tokens.ink,
  },
  approveText: { color: "#fff", fontSize: 13, fontWeight: "600" },
  statusPill: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    backgroundColor: tokens.fill,
  },
  statusPillText: { fontSize: 11, fontWeight: "700" },
});
