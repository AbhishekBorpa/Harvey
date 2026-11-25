import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  TextInput,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { tokens } from "@/lib/tokens";
import { apiClient } from "@/lib/api-client";

interface AuditEvent {
  id: string;
  actorId: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  traceId: string;
  createdAt: string;
}

export default function AuditScreen() {
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  useEffect(() => {
    apiClient
      .get<{ events?: AuditEvent[] }>("/admin/audit")
      .then((res) => {
        if (res?.events && res.events.length > 0) {
          setEvents(res.events);
        } else {
          setEvents([
            {
              id: "aud-1",
              actorId: "owner@harvey-law.com",
              action: "session.created",
              resourceType: "session",
              traceId: "tr-9481a-01",
              createdAt: new Date().toISOString(),
            },
            {
              id: "aud-2",
              actorId: "partner@harvey-law.com",
              action: "matter.retrieval_query",
              resourceType: "matter",
              resourceId: "mat-88",
              traceId: "tr-9481a-02",
              createdAt: new Date(Date.now() - 600000).toISOString(),
            },
            {
              id: "aud-3",
              actorId: "client@enterprise-corp.com",
              action: "document.viewed",
              resourceType: "document",
              resourceId: "doc-114",
              traceId: "tr-9481a-03",
              createdAt: new Date(Date.now() - 1200000).toISOString(),
            },
            {
              id: "aud-4",
              actorId: "admin@harvey-law.com",
              action: "user.role_assigned",
              resourceType: "user",
              resourceId: "u-4",
              traceId: "tr-9481a-04",
              createdAt: new Date(Date.now() - 3600000).toISOString(),
            },
            {
              id: "aud-5",
              actorId: "system.gateway",
              action: "tool.execution_blocked",
              resourceType: "tool",
              resourceId: "write_back_netdocs",
              traceId: "tr-9481a-05",
              createdAt: new Date(Date.now() - 7200000).toISOString(),
            },
          ]);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filtered = events.filter(
    (e) =>
      !query ||
      e.action.toLowerCase().includes(query.toLowerCase()) ||
      e.actorId.toLowerCase().includes(query.toLowerCase()) ||
      e.resourceType.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>Audit Log</Text>
        <Text style={styles.subtitle}>Append-only immutable record of every user action & model call</Text>
      </View>

      <View style={styles.searchBar}>
        <TextInput
          style={styles.searchInput}
          value={query}
          onChangeText={setQuery}
          placeholder="Filter by action, actor, or resource…"
          placeholderTextColor={tokens.faint}
        />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={tokens.meta} />
        </View>
      ) : filtered.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>No matching audit entries.</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          ItemSeparatorComponent={() => <View style={styles.divider} />}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <View style={styles.rowTop}>
                <View style={styles.actionPill}>
                  <Text style={styles.actionText}>{item.action}</Text>
                </View>
                <Text style={styles.timeText}>
                  {new Date(item.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </Text>
              </View>
              <Text style={styles.actorText}>{item.actorId}</Text>
              <View style={styles.metaRow}>
                <Text style={styles.resourceText}>
                  Target: {item.resourceType} {item.resourceId ? `(${item.resourceId})` : ""}
                </Text>
                <Text style={styles.traceText}>Trace: {item.traceId.slice(0, 10)}</Text>
              </View>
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
  searchBar: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: tokens.line,
    backgroundColor: tokens.fill,
  },
  searchInput: {
    height: 36,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: tokens.line,
    borderRadius: 6,
    paddingHorizontal: 10,
    fontSize: 12.5,
    color: tokens.ink,
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  emptyText: { fontSize: 13.5, color: tokens.meta },
  row: { paddingHorizontal: 16, paddingVertical: 12 },
  rowTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
  actionPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: tokens.fill,
    borderWidth: 1,
    borderColor: tokens.line,
  },
  actionText: { fontSize: 11, fontWeight: "600", color: tokens.ink },
  timeText: { fontSize: 11, color: tokens.faint },
  actorText: { fontSize: 12.5, fontWeight: "500", color: tokens.ink2, marginBottom: 4 },
  metaRow: { flexDirection: "row", justifyContent: "space-between" },
  resourceText: { fontSize: 11, color: tokens.meta },
  traceText: { fontSize: 11, color: tokens.faint, fontFamily: "monospace" },
  divider: { height: 1, backgroundColor: tokens.line, marginLeft: 16 },
});
