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

interface DraftItem {
  id: string;
  title: string;
  matterName: string;
  version: number;
  trackedChangesCount: number;
  status: "draft" | "review" | "final";
  updatedAt: string;
}

export default function DraftsScreen() {
  const [drafts, setDrafts] = useState<DraftItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get<{ drafts?: DraftItem[] }>("/drafts")
      .then((res) => {
        if (res?.drafts && res.drafts.length > 0) {
          setDrafts(res.drafts);
        } else {
          setDrafts([
            {
              id: "dft-1",
              title: "Mutual Non-Disclosure Agreement (Standard Delaware)",
              matterName: "General Corporate Advisory",
              version: 2,
              trackedChangesCount: 4,
              status: "review",
              updatedAt: new Date().toISOString(),
            },
            {
              id: "dft-2",
              title: "Indemnification Escrow Agreement",
              matterName: "Project Titan Acquisition",
              version: 4,
              trackedChangesCount: 12,
              status: "draft",
              updatedAt: new Date(Date.now() - 3600000 * 5).toISOString(),
            },
            {
              id: "dft-3",
              title: "Motion for Summary Judgment Memorandum",
              matterName: "Meridian Energy IP Litigation",
              version: 1,
              trackedChangesCount: 0,
              status: "final",
              updatedAt: new Date(Date.now() - 3600000 * 20).toISOString(),
            },
          ]);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Legal Drafts</Text>
        <View style={{ width: 44 }} />
      </View>

      <View style={styles.subHeader}>
        <Text style={styles.subtitle}>
          Work product in progress with AI-assisted drafting & tracked revisions
        </Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={tokens.meta} />
        </View>
      ) : (
        <FlatList
          data={drafts}
          keyExtractor={(d) => d.id}
          contentContainerStyle={{ padding: 16, gap: 12 }}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.card}
              onPress={() => router.push({ pathname: "/(app)/draft/[id]", params: { id: item.id } })}
            >
              <View style={styles.cardTop}>
                <Text style={styles.matterTag}>{item.matterName}</Text>
                <View style={styles.versionPill}>
                  <Text style={styles.versionText}>v{item.version}.0</Text>
                </View>
              </View>

              <Text style={styles.draftTitle}>{item.title}</Text>

              <View style={styles.metaRow}>
                <Text style={styles.changesText}>
                  ✏️ {item.trackedChangesCount} tracked changes
                </Text>
                <View
                  style={[
                    styles.statusPill,
                    item.status === "final" ? styles.statusFinal : styles.statusReview,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusPillText,
                      item.status === "final" ? { color: tokens.green } : { color: tokens.amber },
                    ]}
                  >
                    {item.status.toUpperCase()}
                  </Text>
                </View>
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
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  matterTag: { fontSize: 11.5, fontWeight: "600", color: tokens.blue },
  versionPill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, backgroundColor: tokens.fill },
  versionText: { fontSize: 10, fontWeight: "700", color: tokens.ink2 },
  draftTitle: { fontSize: 15, fontWeight: "600", color: tokens.ink, marginBottom: 10 },
  metaRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  changesText: { fontSize: 12, color: tokens.meta },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 },
  statusFinal: { backgroundColor: "#EAF3EE" },
  statusReview: { backgroundColor: "#FBF2E3" },
  statusPillText: { fontSize: 10, fontWeight: "700" },
});
