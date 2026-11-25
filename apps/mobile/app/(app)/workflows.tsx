import React, { useEffect, useState } from "react";
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { tokens } from "@/lib/tokens";
import { apiClient } from "@/lib/api-client";

interface Workflow {
  id: string;
  name: string;
  status: string;
}

export default function WorkflowsScreen() {
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient.get("/workflows")
      .then((res) => setWorkflows(res.workflows ?? []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>Workflows</Text>
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 48 }} color={tokens.meta} />
      ) : workflows.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>No workflows yet.</Text>
        </View>
      ) : (
        <FlatList
          data={workflows}
          keyExtractor={(w) => w.id}
          ItemSeparatorComponent={() => <View style={styles.divider} />}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.row}
              onPress={() => router.push({ pathname: "/(app)/workflow/[id]", params: { id: item.id } })}
            >
              <Text style={styles.rowTitle}>{item.name}</Text>
              <Text style={styles.rowMeta}>{item.status}</Text>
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
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: tokens.line,
  },
  title: { fontSize: 20, fontWeight: "600", color: tokens.ink },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 },
  emptyText: { fontSize: 13.5, color: tokens.meta },
  row: { paddingHorizontal: 16, paddingVertical: 14 },
  rowTitle: { fontSize: 13.5, color: tokens.ink, fontWeight: "500" },
  rowMeta: { fontSize: 11.5, color: tokens.faint, marginTop: 2 },
  divider: { height: 1, backgroundColor: tokens.line, marginLeft: 16 },
});
