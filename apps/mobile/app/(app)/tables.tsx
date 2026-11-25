import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { tokens } from "@/lib/tokens";
import { apiClient } from "@/lib/api-client";

interface ReviewTableSummary {
  id: string;
  name: string;
  matterName: string;
  documentCount: number;
  columnCount: number;
  status: "complete" | "extracting" | "needs_review";
  updatedAt: string;
}

export default function TablesScreen() {
  const [tables, setTables] = useState<ReviewTableSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get<{ tables?: any[] }>("/review-tables")
      .then((res) => {
        if (res?.tables && res.tables.length > 0) {
          setTables(res.tables);
        } else {
          setTables([
            {
              id: "tbl-1",
              name: "M&A Indemnification & Liability Matrix",
              matterName: "Project Titan Acquisition",
              documentCount: 8,
              columnCount: 6,
              status: "complete",
              updatedAt: new Date().toISOString(),
            },
            {
              id: "tbl-2",
              name: "Commercial Lease Term & Renewal Options",
              matterName: "Real Estate Portfolio Holdings",
              documentCount: 24,
              columnCount: 8,
              status: "needs_review",
              updatedAt: new Date(Date.now() - 3600000 * 4).toISOString(),
            },
            {
              id: "tbl-3",
              name: "Executive Non-Compete & Severance Comparison",
              matterName: "Corporate Restructuring 2026",
              documentCount: 15,
              columnCount: 5,
              status: "complete",
              updatedAt: new Date(Date.now() - 3600000 * 24).toISOString(),
            },
          ]);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const getStatusColor = (status: ReviewTableSummary["status"]) => {
    switch (status) {
      case "complete":
        return { text: tokens.green, bg: "#EAF3EE" };
      case "extracting":
        return { text: tokens.blue, bg: "#EBF3FE" };
      case "needs_review":
        return { text: tokens.amber, bg: "#FBF2E3" };
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Review Tables</Text>
        <View style={{ width: 44 }} />
      </View>

      <View style={styles.subHeader}>
        <Text style={styles.subtitle}>
          Comparative multi-document clause extraction with verified citations
        </Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={tokens.meta} />
        </View>
      ) : tables.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>No review tables found.</Text>
        </View>
      ) : (
        <FlatList
          data={tables}
          keyExtractor={(t) => t.id}
          contentContainerStyle={{ padding: 16, gap: 12 }}
          renderItem={({ item }) => {
            const badge = getStatusColor(item.status);
            return (
              <TouchableOpacity
                style={styles.card}
                onPress={() => router.push({ pathname: "/(app)/table/[id]", params: { id: item.id } })}
              >
                <View style={styles.cardTop}>
                  <Text style={styles.matterTag}>{item.matterName}</Text>
                  <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                    <Text style={[styles.statusText, { color: badge.text }]}>
                      {item.status.replace("_", " ").toUpperCase()}
                    </Text>
                  </View>
                </View>

                <Text style={styles.tableName}>{item.name}</Text>

                <View style={styles.statsRow}>
                  <Text style={styles.statItem}>
                    📄 <Text style={styles.statVal}>{item.documentCount}</Text> documents
                  </Text>
                  <Text style={styles.statItem}>
                    📊 <Text style={styles.statVal}>{item.columnCount}</Text> criteria
                  </Text>
                  <Text style={styles.statDate}>
                    Updated {new Date(item.updatedAt).toLocaleDateString()}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          }}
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
  emptyText: { fontSize: 13.5, color: tokens.meta },
  card: {
    padding: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: tokens.card,
  },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  matterTag: { fontSize: 11.5, fontWeight: "600", color: tokens.blue },
  statusBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  statusText: { fontSize: 9.5, fontWeight: "700" },
  tableName: { fontSize: 15, fontWeight: "600", color: tokens.ink, marginBottom: 10 },
  statsRow: { flexDirection: "row", alignItems: "center", gap: 12, flexWrap: "wrap" },
  statItem: { fontSize: 11.5, color: tokens.ink2 },
  statVal: { fontWeight: "600", color: tokens.ink },
  statDate: { fontSize: 11, color: tokens.faint, marginLeft: "auto" },
});
