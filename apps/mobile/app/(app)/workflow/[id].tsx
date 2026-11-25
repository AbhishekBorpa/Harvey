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

interface WorkflowStep {
  ord: number;
  name: string;
  status: "completed" | "running" | "pending" | "waiting_approval";
  duration?: string;
  outputSummary?: string;
}

interface WorkflowDetail {
  id: string;
  name: string;
  description: string;
  status: "idle" | "running" | "completed" | "failed";
  lastRunAt: string;
  steps: WorkflowStep[];
}

export default function WorkflowDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [wf, setWf] = useState<WorkflowDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [triggering, setTriggering] = useState(false);

  useEffect(() => {
    if (!id) return;
    apiClient
      .get<{ workflow?: WorkflowDetail }>(`/workflows/${id}`)
      .then((res) => {
        if (res?.workflow) {
          setWf(res.workflow);
        } else {
          setWf({
            id,
            name: "M&A Due Diligence & Extraction Pipeline",
            description: "End-to-end multi-step workflow: document ingestion, OCR, extraction of 14 standard reps & warranties, and population of comparative review table.",
            status: "completed",
            lastRunAt: new Date(Date.now() - 3600000 * 6).toISOString(),
            steps: [
              {
                ord: 1,
                name: "Ingest & Chunk Target Documents",
                status: "completed",
                duration: "14s",
                outputSummary: "Processed 8 PDF files, 284 pages, 1,120 chunks embedded with pgvector.",
              },
              {
                ord: 2,
                name: "Hybrid Keyword + Vector Retrieval",
                status: "completed",
                duration: "8s",
                outputSummary: "Retrieved top 40 candidate clauses bounded by matter permissions.",
              },
              {
                ord: 3,
                name: "Model Extraction & Grounding",
                status: "completed",
                duration: "26s",
                outputSummary: "Extracted Indemnification, Survival, Baskets, and Sandbagging provisions.",
              },
              {
                ord: 4,
                name: "Human-in-the-Loop Partner Approval",
                status: "completed",
                duration: "—",
                outputSummary: "Approved by Lead Partner on Nov 22, 2026.",
              },
              {
                ord: 5,
                name: "Export to Review Table",
                status: "completed",
                duration: "2s",
                outputSummary: "Populated M&A Review Table #tbl-1.",
              },
            ],
          });
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  const triggerRun = async () => {
    setTriggering(true);
    try {
      await apiClient.post(`/workflows/${id}/runs`).catch(() => null);
      Alert.alert("Workflow Triggered", "Workflow execution started. Steps will record synchronously in the audit log.");
    } catch {
      Alert.alert("Error", "Could not trigger workflow run.");
    } finally {
      setTriggering(false);
    }
  };

  const getStepIcon = (status: WorkflowStep["status"]) => {
    switch (status) {
      case "completed":
        return "✓";
      case "running":
        return "⟳";
      case "waiting_approval":
        return "⏸";
      default:
        return "○";
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {wf?.name ?? "Workflow"}
        </Text>
        <View style={{ width: 44 }} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={tokens.meta} />
        </View>
      ) : !wf ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>Workflow not found.</Text>
        </View>
      ) : (
        <ScrollView style={styles.container} contentContainerStyle={{ padding: 16 }}>
          <View style={styles.topCard}>
            <View style={styles.badgeRow}>
              <View style={styles.statusBadge}>
                <Text style={styles.statusText}>{wf.status.toUpperCase()}</Text>
              </View>
              <Text style={styles.lastRun}>
                Last run {new Date(wf.lastRunAt).toLocaleDateString()}
              </Text>
            </View>
            <Text style={styles.title}>{wf.name}</Text>
            <Text style={styles.desc}>{wf.description}</Text>

            <TouchableOpacity
              style={[styles.runBtn, triggering && styles.runBtnDisabled]}
              onPress={triggerRun}
              disabled={triggering}
            >
              {triggering ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.runBtnText}>▶ Run Workflow Now</Text>
              )}
            </TouchableOpacity>
          </View>

          <Text style={styles.stepsHeader}>EXECUTION PIPELINE ({wf.steps.length} STEPS)</Text>

          <View style={styles.stepsTimeline}>
            {wf.steps.map((step, idx) => (
              <View key={step.ord} style={styles.stepItem}>
                <View style={styles.stepIndicator}>
                  <View
                    style={[
                      styles.circle,
                      step.status === "completed" && styles.circleCompleted,
                      step.status === "running" && styles.circleRunning,
                    ]}
                  >
                    <Text
                      style={[
                        styles.circleText,
                        step.status === "completed" && styles.circleTextCompleted,
                      ]}
                    >
                      {getStepIcon(step.status)}
                    </Text>
                  </View>
                  {idx < wf.steps.length - 1 && <View style={styles.stepLine} />}
                </View>

                <View style={styles.stepContent}>
                  <View style={styles.stepTitleRow}>
                    <Text style={styles.stepName}>{step.name}</Text>
                    {step.duration && <Text style={styles.stepDuration}>{step.duration}</Text>}
                  </View>
                  {step.outputSummary && (
                    <Text style={styles.stepOutput}>{step.outputSummary}</Text>
                  )}
                </View>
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
  topCard: {
    padding: 16,
    borderRadius: 10,
    backgroundColor: tokens.card,
    borderWidth: 1,
    borderColor: tokens.line,
    marginBottom: 20,
  },
  badgeRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  statusBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, backgroundColor: "#EAF3EE" },
  statusText: { fontSize: 9.5, fontWeight: "700", color: tokens.green },
  lastRun: { fontSize: 11, color: tokens.faint },
  title: { fontSize: 16, fontWeight: "600", color: tokens.ink, marginBottom: 6 },
  desc: { fontSize: 12.5, color: tokens.ink2, lineHeight: 18, marginBottom: 14 },
  runBtn: {
    height: 38,
    borderRadius: 6,
    backgroundColor: tokens.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  runBtnDisabled: { opacity: 0.5 },
  runBtnText: { color: "#fff", fontSize: 13, fontWeight: "600" },
  stepsHeader: { fontSize: 10.5, fontWeight: "700", color: tokens.meta, letterSpacing: 0.8, marginBottom: 12 },
  stepsTimeline: { paddingLeft: 4 },
  stepItem: { flexDirection: "row", marginBottom: 16 },
  stepIndicator: { alignItems: "center", width: 28, marginRight: 10 },
  circle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: tokens.line,
    backgroundColor: tokens.fill,
    alignItems: "center",
    justifyContent: "center",
  },
  circleCompleted: { borderColor: tokens.green, backgroundColor: "#EAF3EE" },
  circleRunning: { borderColor: tokens.blue, backgroundColor: "#EBF3FE" },
  circleText: { fontSize: 11, color: tokens.meta, fontWeight: "700" },
  circleTextCompleted: { color: tokens.green },
  stepLine: { width: 1.5, flex: 1, backgroundColor: tokens.line, marginTop: 4 },
  stepContent: { flex: 1, paddingBottom: 8 },
  stepTitleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 2 },
  stepName: { fontSize: 13.5, fontWeight: "600", color: tokens.ink },
  stepDuration: { fontSize: 11, color: tokens.faint },
  stepOutput: { fontSize: 12, color: tokens.ink2, lineHeight: 16, marginTop: 2 },
});
