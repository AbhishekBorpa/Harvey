import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Switch,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { tokens } from "@/lib/tokens";
import { apiClient } from "@/lib/api-client";

interface AgentItem {
  id: string;
  name: string;
  schedule: string;
  triggerType: "cron" | "event";
  matterScope: string;
  status: "active" | "paused";
  lastRunAt: string;
  runsCount: number;
}

export default function AgentsScreen() {
  const [agents, setAgents] = useState<AgentItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get<{ agents?: AgentItem[] }>("/agents")
      .then((res) => {
        if (res?.agents && res.agents.length > 0) {
          setAgents(res.agents);
        } else {
          setAgents([
            {
              id: "ag-1",
              name: "FTC Docket & Regulatory Monitor",
              schedule: "Daily at 08:00 UTC",
              triggerType: "cron",
              matterScope: "Antitrust Compliance Audit",
              status: "active",
              lastRunAt: new Date(Date.now() - 3600000 * 5).toISOString(),
              runsCount: 142,
            },
            {
              id: "ag-2",
              name: "M&A Due Diligence Disclosures Triage",
              schedule: "On new document upload",
              triggerType: "event",
              matterScope: "Project Titan Acquisition",
              status: "active",
              lastRunAt: new Date(Date.now() - 3600000 * 12).toISOString(),
              runsCount: 88,
            },
            {
              id: "ag-3",
              name: "Patent Claim Expiry & Citation Alert",
              schedule: "Weekly on Mondays",
              triggerType: "cron",
              matterScope: "Global Tech Patent Portfolio",
              status: "paused",
              lastRunAt: new Date(Date.now() - 3600000 * 96).toISOString(),
              runsCount: 31,
            },
          ]);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const toggleStatus = (id: string) => {
    setAgents((prev) =>
      prev.map((a) =>
        a.id === id ? { ...a, status: a.status === "active" ? "paused" : "active" } : a,
      ),
    );
  };

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Autonomous Agents</Text>
        <View style={{ width: 44 }} />
      </View>

      <View style={styles.subHeader}>
        <Text style={styles.subtitle}>
          Scheduled & event-driven AI agents running with human approval gates
        </Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={tokens.meta} />
        </View>
      ) : (
        <FlatList
          data={agents}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 16, gap: 12 }}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.card}
              onPress={() => router.push({ pathname: "/(app)/agent/[id]", params: { id: item.id } })}
            >
              <View style={styles.cardTop}>
                <View style={styles.triggerBadge}>
                  <Text style={styles.triggerText}>
                    {item.triggerType === "cron" ? "⏰ SCHEDULED" : "⚡ EVENT TRIGGER"}
                  </Text>
                </View>
                <Switch
                  value={item.status === "active"}
                  onValueChange={() => toggleStatus(item.id)}
                  trackColor={{ false: tokens.line, true: tokens.green }}
                  thumbColor="#fff"
                />
              </View>

              <Text style={styles.agentName}>{item.name}</Text>
              <Text style={styles.matterTag}>{item.matterScope}</Text>

              <View style={styles.scheduleBox}>
                <Text style={styles.scheduleText}>Trigger: {item.schedule}</Text>
              </View>

              <View style={styles.cardFooter}>
                <Text style={styles.runsText}>{item.runsCount} executions to date</Text>
                <Text style={styles.viewLink}>Configure ›</Text>
              </View>
            </TouchableOpacity>
          )}
        />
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
  title: { fontSize: 16, fontWeight: "600", color: tokens.ink },
  subHeader: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: tokens.fill,
    borderBottomWidth: 1,
    borderBottomColor: tokens.line,
  },
  subtitle: { fontSize: 12, color: tokens.meta },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  card: {
    padding: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: tokens.card,
  },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  triggerBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: tokens.fill,
    borderWidth: 1,
    borderColor: tokens.line,
  },
  triggerText: { fontSize: 9.5, fontWeight: "700", color: tokens.ink2 },
  agentName: { fontSize: 15.5, fontWeight: "600", color: tokens.ink, marginBottom: 2 },
  matterTag: { fontSize: 12, color: tokens.blue, fontWeight: "500", marginBottom: 10 },
  scheduleBox: {
    backgroundColor: tokens.fill,
    padding: 8,
    borderRadius: 6,
    marginBottom: 12,
  },
  scheduleText: { fontSize: 12, color: tokens.ink2 },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: tokens.line,
    paddingTop: 10,
  },
  runsText: { fontSize: 11.5, color: tokens.meta },
  viewLink: { fontSize: 12, fontWeight: "600", color: tokens.blue },
});
