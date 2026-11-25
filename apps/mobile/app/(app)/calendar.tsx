import React, { useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { tokens } from "@/lib/tokens";

interface MilestoneItem {
  id: string;
  title: string;
  matterName: string;
  dueDate: string;
  daysRemaining: number;
  priority: "critical" | "high" | "normal";
  type: "court_filing" | "closing" | "statute" | "client_signoff";
  assignedTo: string;
}

export default function CalendarScreen() {
  const [filter, setFilter] = useState<"all" | "critical">("all");

  const milestones: MilestoneItem[] = [
    {
      id: "ms-1",
      title: "Summary Judgment Opposition Brief Filing",
      matterName: "Meridian Energy IP Litigation",
      dueDate: "Nov 25, 2026",
      daysRemaining: 3,
      priority: "critical",
      type: "court_filing",
      assignedTo: "David Vance",
    },
    {
      id: "ms-2",
      title: "Series D Closing Deliverables & Capitalization Sign-off",
      matterName: "Project Titan Acquisition",
      dueDate: "Dec 01, 2026",
      daysRemaining: 9,
      priority: "critical",
      type: "closing",
      assignedTo: "Sarah Jenkins",
    },
    {
      id: "ms-3",
      title: "Antitrust Hart-Scott-Rodino Waiting Period Expiry",
      matterName: "Antitrust Compliance Audit",
      dueDate: "Dec 12, 2026",
      daysRemaining: 20,
      priority: "high",
      type: "statute",
      assignedTo: "Elena Rostova",
    },
    {
      id: "ms-4",
      title: "Client Execution of Escrow Holdback Agreement",
      matterName: "General Corporate Advisory",
      dueDate: "Dec 18, 2026",
      daysRemaining: 26,
      priority: "normal",
      type: "client_signoff",
      assignedTo: "Sarah Jenkins",
    },
  ];

  const filtered = filter === "critical"
    ? milestones.filter((m) => m.priority === "critical")
    : milestones;

  const getPriorityBadge = (p: MilestoneItem["priority"]) => {
    switch (p) {
      case "critical":
        return { text: tokens.red, bg: "#FDEAEA" };
      case "high":
        return { text: tokens.amber, bg: "#FBF2E3" };
      default:
        return { text: tokens.green, bg: "#EAF3EE" };
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Deadlines & Milestones</Text>
        <View style={{ width: 44 }} />
      </View>

      <View style={styles.filterRow}>
        <TouchableOpacity
          style={[styles.filterBtn, filter === "all" && styles.filterBtnActive]}
          onPress={() => setFilter("all")}
        >
          <Text style={[styles.filterText, filter === "all" && styles.filterTextActive]}>
            All Deadlines ({milestones.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterBtn, filter === "critical" && styles.filterBtnActive]}
          onPress={() => setFilter("critical")}
        >
          <Text style={[styles.filterText, filter === "critical" && styles.filterTextActive]}>
            ⚠️ Critical Priority ({milestones.filter((m) => m.priority === "critical").length})
          </Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        renderItem={({ item }) => {
          const badge = getPriorityBadge(item.priority);
          return (
            <View style={styles.card}>
              <View style={styles.cardTop}>
                <View style={[styles.priorityPill, { backgroundColor: badge.bg }]}>
                  <Text style={[styles.priorityText, { color: badge.text }]}>
                    {item.priority.toUpperCase()}
                  </Text>
                </View>
                <Text style={styles.daysText}>
                  {item.daysRemaining <= 3 ? `🔥 Due in ${item.daysRemaining} days` : `${item.daysRemaining} days left`}
                </Text>
              </View>

              <Text style={styles.itemTitle}>{item.title}</Text>
              <Text style={styles.matterTag}>{item.matterName}</Text>

              <View style={styles.footerRow}>
                <Text style={styles.dateLabel}>Due: <Text style={styles.dateVal}>{item.dueDate}</Text></Text>
                <Text style={styles.assignedLabel}>Lead: <Text style={styles.assignedVal}>{item.assignedTo}</Text></Text>
              </View>
            </View>
          );
        }}
      />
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
  title: { fontSize: 15, fontWeight: "600", color: tokens.ink },
  filterRow: {
    flexDirection: "row",
    padding: 10,
    backgroundColor: tokens.fill,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: tokens.line,
  },
  filterBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: "center",
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: tokens.line,
  },
  filterBtnActive: { backgroundColor: tokens.ink, borderColor: tokens.ink },
  filterText: { fontSize: 11.5, fontWeight: "500", color: tokens.ink2 },
  filterTextActive: { color: "#fff", fontWeight: "600" },
  card: {
    padding: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: tokens.card,
  },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  priorityPill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  priorityText: { fontSize: 9.5, fontWeight: "700" },
  daysText: { fontSize: 11, fontWeight: "600", color: tokens.meta },
  itemTitle: { fontSize: 15, fontWeight: "600", color: tokens.ink, marginBottom: 4 },
  matterTag: { fontSize: 12, fontWeight: "500", color: tokens.blue, marginBottom: 12 },
  footerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: tokens.line,
    paddingTop: 10,
  },
  dateLabel: { fontSize: 11.5, color: tokens.meta },
  dateVal: { fontWeight: "600", color: tokens.ink },
  assignedLabel: { fontSize: 11.5, color: tokens.meta },
  assignedVal: { fontWeight: "600", color: tokens.ink },
});
