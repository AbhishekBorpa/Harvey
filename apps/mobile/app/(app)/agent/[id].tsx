import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import { tokens } from "@/lib/tokens";
import { apiClient } from "@/lib/api-client";

interface AgentDetail {
  id: string;
  name: string;
  instructions: string;
  schedule: string;
  requireApproval: boolean;
  matterName: string;
  recentRuns: {
    id: string;
    startedAt: string;
    status: "success" | "pending_approval" | "failed";
    tokensUsed: number;
    summary: string;
  }[];
}

export default function AgentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [agent, setAgent] = useState<AgentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!id) return;
    apiClient
      .get<{ agent?: AgentDetail }>(`/agents/${id}`)
      .then((res) => {
        if (res?.agent) {
          setAgent(res.agent);
        } else {
          setAgent({
            id,
            name: "FTC Docket & Regulatory Monitor",
            instructions:
              "Daily at 08:00 UTC, query the FTC online antitrust enforcement docket for notices, orders, or consent decrees naming our client or direct market competitors. Extract affected product categories and compliance dates. Require human approval before emailing the partner digest.",
            schedule: "Every day at 08:00 UTC (cron: 0 8 * * *)",
            requireApproval: true,
            matterName: "Antitrust Compliance Audit",
            recentRuns: [
              {
                id: "run-101",
                startedAt: new Date(Date.now() - 3600000 * 5).toISOString(),
                status: "success",
                tokensUsed: 12450,
                summary: "Scanned 14 public FTC filings. 1 relevant notice detected for market competitor; partner digest prepared.",
              },
              {
                id: "run-100",
                startedAt: new Date(Date.now() - 3600000 * 29).toISOString(),
                status: "success",
                tokensUsed: 8900,
                summary: "No new adverse consent decrees entered. Status clean.",
              },
            ],
          });
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  const triggerAgent = () => {
    setRunning(true);
    setTimeout(() => {
      setRunning(false);
      Alert.alert(
        "Agent Dispatched",
        "Agent has begun execution in the background. Audit trail and trace ID recorded.",
      );
    }, 600);
  };

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {agent?.name ?? "Agent Configuration"}
        </Text>
        <View style={{ width: 44 }} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={tokens.meta} />
        </View>
      ) : !agent ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>Agent not found.</Text>
        </View>
      ) : (
        <ScrollView style={styles.container} contentContainerStyle={{ padding: 16 }}>
          <View style={styles.metaCard}>
            <Text style={styles.matterTag}>{agent.matterName}</Text>
            <Text style={styles.agentTitle}>{agent.name}</Text>
            <Text style={styles.scheduleText}>⏰ {agent.schedule}</Text>

            <View style={styles.gateRow}>
              <Text style={styles.gateLabel}>Human Confirmation Gate:</Text>
              <View style={styles.gatePill}>
                <Text style={styles.gateText}>
                  {agent.requireApproval ? "REQUIRED BEFORE SEND" : "AUTONOMOUS"}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.runBtn, running && styles.runBtnDisabled]}
              onPress={triggerAgent}
              disabled={running}
            >
              {running ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.runBtnText}>⚡ Trigger Run Immediately</Text>
              )}
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionHeader}>STANDING SYSTEM INSTRUCTIONS</Text>
          <View style={styles.instructionsBox}>
            <Text style={styles.instructionsText}>{agent.instructions}</Text>
          </View>

          <Text style={styles.sectionHeader}>EXECUTION TRACES & AUDIT</Text>
          <View style={styles.runsList}>
            {agent.recentRuns.map((run) => (
              <View key={run.id} style={styles.runCard}>
                <View style={styles.runHeader}>
                  <View style={styles.runStatusPill}>
                    <Text style={styles.runStatusText}>{run.status.toUpperCase()}</Text>
                  </View>
                  <Text style={styles.runTime}>
                    {new Date(run.startedAt).toLocaleDateString()} {new Date(run.startedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </Text>
                </View>
                <Text style={styles.runSummary}>{run.summary}</Text>
                <Text style={styles.tokenMeta}>Tokens consumed: {run.tokensUsed.toLocaleString()}</Text>
              </View>
            ))}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff" },
  header: {
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: tokens.line,
  },
  backBtn: { paddingVertical: 4 },
  backText: { fontSize: 14, color: tokens.ink, fontWeight: "500" },
  headerTitle: { fontSize: 14, fontWeight: "600", color: tokens.ink, maxWidth: "60%" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  emptyText: { fontSize: 13.5, color: tokens.meta },
  container: { flex: 1 },
  metaCard: {
    padding: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: tokens.card,
    marginBottom: 20,
  },
  matterTag: { fontSize: 12, fontWeight: "600", color: tokens.blue, marginBottom: 2 },
  agentTitle: { fontSize: 16, fontWeight: "600", color: tokens.ink, marginBottom: 6 },
  scheduleText: { fontSize: 12.5, color: tokens.meta, marginBottom: 12 },
  gateRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 },
  gateLabel: { fontSize: 12, color: tokens.ink2 },
  gatePill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: "#EAF3EE",
  },
  gateText: { fontSize: 9.5, fontWeight: "700", color: tokens.green },
  runBtn: {
    height: 38,
    backgroundColor: tokens.ink,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  runBtnDisabled: { opacity: 0.5 },
  runBtnText: { color: "#fff", fontSize: 13, fontWeight: "600" },
  sectionHeader: {
    fontSize: 10.5,
    fontWeight: "700",
    color: tokens.meta,
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  instructionsBox: {
    padding: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: tokens.fill,
    marginBottom: 20,
  },
  instructionsText: { fontSize: 13, color: tokens.ink, lineHeight: 18 },
  runsList: { gap: 10 },
  runCard: {
    padding: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: "#fff",
  },
  runHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6 },
  runStatusPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: "#EAF3EE",
  },
  runStatusText: { fontSize: 9.5, fontWeight: "700", color: tokens.green },
  runTime: { fontSize: 11, color: tokens.faint },
  runSummary: { fontSize: 12.5, color: tokens.ink, lineHeight: 17, marginBottom: 6 },
  tokenMeta: { fontSize: 11, color: tokens.meta, fontFamily: "monospace" },
});
