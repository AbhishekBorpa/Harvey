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
import { useLocalSearchParams, router } from "expo-router";
import { tokens } from "@/lib/tokens";
import { apiClient } from "@/lib/api-client";

interface DocumentItem {
  id: string;
  name: string;
  mime?: string;
  status?: string;
  created_at?: string;
}

interface MatterDetail {
  id: string;
  name: string;
  client: string;
  number?: string;
  status: string;
  documents?: DocumentItem[];
}

export default function MatterDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [matter, setMatter] = useState<MatterDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    apiClient
      .get(`/matters/${id}`)
      .then((res) => {
        setMatter(res.matter ?? res);
      })
      .catch(() => {
        setMatter(null);
      })
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {matter?.name || "Matter Detail"}
        </Text>
        <View style={{ width: 44 }} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={tokens.meta} />
        </View>
      ) : !matter ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>Matter not found.</Text>
        </View>
      ) : (
        <View style={styles.content}>
          <View style={styles.card}>
            <Text style={styles.matterName}>{matter.name}</Text>
            <Text style={styles.metaRow}>Client: {matter.client}</Text>
            {matter.number ? (
              <Text style={styles.metaRow}>Number: {matter.number}</Text>
            ) : null}
            <View style={styles.statusRow}>
              <Text style={styles.statusLabel}>Status: </Text>
              <View
                style={[
                  styles.statusPill,
                  matter.status === "active" && styles.statusActive,
                ]}
              >
                <Text
                  style={[
                    styles.statusText,
                    matter.status === "active" && styles.statusTextActive,
                  ]}
                >
                  {matter.status}
                </Text>
              </View>
            </View>
          </View>

          <Text style={styles.sectionTitle}>Documents</Text>

          {(!matter.documents || matter.documents.length === 0) ? (
            <View style={styles.emptyDocs}>
              <Text style={styles.emptyText}>No documents in this matter.</Text>
            </View>
          ) : (
            <FlatList
              data={matter.documents}
              keyExtractor={(doc) => doc.id}
              ItemSeparatorComponent={() => <View style={styles.divider} />}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.docRow}
                  onPress={() => router.push({ pathname: "/(app)/document/[id]", params: { id: item.id } })}
                >
                  <Text style={styles.docName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.docMeta}>{item.status ?? "available"} · Tap to view text</Text>
                </TouchableOpacity>
              )}
            />
          )}
        </View>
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
  headerTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: tokens.ink,
    maxWidth: "60%",
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  emptyText: { fontSize: 13.5, color: tokens.meta },
  content: { flex: 1, padding: 16 },
  card: {
    padding: 16,
    backgroundColor: tokens.fill,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: tokens.line,
    marginBottom: 20,
  },
  matterName: {
    fontSize: 18,
    fontWeight: "600",
    color: tokens.ink,
    marginBottom: 8,
  },
  metaRow: { fontSize: 13, color: tokens.ink2, marginBottom: 4 },
  statusRow: { flexDirection: "row", alignItems: "center", marginTop: 4 },
  statusLabel: { fontSize: 13, color: tokens.ink2 },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: "#fff",
  },
  statusActive: { borderColor: tokens.green },
  statusText: { fontSize: 11, color: tokens.meta },
  statusTextActive: { color: tokens.green },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: tokens.ink,
    marginBottom: 12,
  },
  emptyDocs: { paddingVertical: 24, alignItems: "center" },
  docRow: { paddingVertical: 12 },
  docName: { fontSize: 13.5, color: tokens.ink, fontWeight: "500" },
  docMeta: { fontSize: 11.5, color: tokens.faint, marginTop: 2 },
  divider: { height: 1, backgroundColor: tokens.line },
});
