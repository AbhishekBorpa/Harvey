import React, { useEffect, useState } from "react";
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { tokens } from "@/lib/tokens";
import { apiClient } from "@/lib/api-client";

interface Thread {
  id: string;
  title: string;
  createdAt: string;
}

export default function ThreadsScreen() {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient.get("/threads")
      .then((res) => setThreads(res.threads ?? []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>Threads</Text>
        <TouchableOpacity
          style={styles.newBtn}
          onPress={() => router.push("/(app)/assistant")}
        >
          <Text style={styles.newBtnText}>+ New</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 48 }} color={tokens.meta} />
      ) : threads.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>No threads yet. Start a conversation.</Text>
        </View>
      ) : (
        <FlatList
          data={threads}
          keyExtractor={(t) => t.id}
          ItemSeparatorComponent={() => <View style={styles.divider} />}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.row}
              onPress={() => router.push({ pathname: "/(app)/thread/[id]", params: { id: item.id } })}
            >
              <Text style={styles.rowTitle} numberOfLines={1}>{item.title || "Untitled thread"}</Text>
              <Text style={styles.rowMeta}>{new Date(item.createdAt).toLocaleDateString()}</Text>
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
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: tokens.line,
  },
  title: { fontSize: 20, fontWeight: "600", color: tokens.ink },
  newBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6, backgroundColor: tokens.ink },
  newBtnText: { color: "#fff", fontSize: 13, fontWeight: "500" },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 },
  emptyText: { fontSize: 13.5, color: tokens.meta },
  row: { paddingHorizontal: 16, paddingVertical: 14 },
  rowTitle: { fontSize: 13.5, color: tokens.ink, fontWeight: "500" },
  rowMeta: { fontSize: 11.5, color: tokens.faint, marginTop: 2 },
  divider: { height: 1, backgroundColor: tokens.line, marginLeft: 16 },
});
