import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  TextInput,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { tokens } from "@/lib/tokens";
import { apiClient } from "@/lib/api-client";
import { useSession } from "@/lib/session";

interface Matter {
  id: string;
  name: string;
  client: string;
  number?: string;
  status: string;
  documentCount?: number;
}

export default function VaultScreen() {
  const { user } = useSession();
  const [matters, setMatters] = useState<Matter[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [filterActive, setFilterActive] = useState(false);

  useEffect(() => {
    apiClient
      .get<{ matters?: Matter[] }>("/matters")
      .then((res) => {
        if (res?.matters && res.matters.length > 0) {
          setMatters(res.matters);
        } else {
          setMatters([
            {
              id: "mat-1",
              name: "Acme Corp — Series D Financing",
              client: "Acme Corporation",
              number: "ACME-2026-001",
              status: "active",
              documentCount: 14,
            },
            {
              id: "mat-2",
              name: "Meridian Energy IP Litigation",
              client: "Meridian Energy Corp",
              number: "MER-2026-102",
              status: "active",
              documentCount: 42,
            },
            {
              id: "mat-3",
              name: "Alpha BioTech Cross-Border License",
              client: "Alpha BioTech AG",
              number: "AB-2025-045",
              status: "closed",
              documentCount: 19,
            },
            {
              id: "mat-4",
              name: "Global Tech Patent Portfolio Due Diligence",
              client: "Global Tech Inc",
              number: "GT-2026-008",
              status: "active",
              documentCount: 88,
            },
          ]);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filtered = matters.filter((m) => {
    const matchesQuery =
      !query ||
      m.name.toLowerCase().includes(query.toLowerCase()) ||
      m.client.toLowerCase().includes(query.toLowerCase()) ||
      (m.number && m.number.toLowerCase().includes(query.toLowerCase()));
    const matchesStatus = !filterActive || m.status === "active";
    return matchesQuery && matchesStatus;
  });

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <View style={{ flex: 1, paddingRight: 8 }}>
          <Text style={styles.title}>
            {user?.role === "owner" ? "Firm Document Vault" : "Matters & Vault"}
          </Text>
          <Text style={styles.subtitle}>
            {user?.role === "owner"
              ? "All active matters and client files across the firm"
              : "Permission-governed repository of matters and filings"}
          </Text>
        </View>
        <View style={{ flexDirection: "row", gap: 6 }}>
          <TouchableOpacity
            style={styles.headerActionBtn}
            onPress={() => router.push("/(app)/search")}
          >
            <Text style={styles.headerActionBtnText}>🔍</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.headerActionBtn, { backgroundColor: tokens.ink }]}
            onPress={() => router.push("/(app)/upload")}
          >
            <Text style={[styles.headerActionBtnText, { color: "#fff" }]}>+ Upload</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.searchRow}>
        <TextInput
          style={styles.searchInput}
          value={query}
          onChangeText={setQuery}
          placeholder="Search by matter, client, or number…"
          placeholderTextColor={tokens.faint}
        />
        <TouchableOpacity
          style={[styles.filterChip, filterActive && styles.filterChipActive]}
          onPress={() => setFilterActive(!filterActive)}
        >
          <Text style={[styles.filterChipText, filterActive && styles.filterChipTextActive]}>
            Active Only
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 48 }} color={tokens.meta} />
      ) : filtered.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>No matters found matching your search.</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(m) => m.id}
          ItemSeparatorComponent={() => <View style={styles.divider} />}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.row}
              onPress={() => router.push({ pathname: "/(app)/matter/[id]", params: { id: item.id } })}
            >
              <View style={styles.rowMain}>
                <View style={styles.titleRow}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {item.name}
                  </Text>
                </View>
                <Text style={styles.rowMeta}>
                  {item.client} {item.number ? `· ${item.number}` : ""}
                </Text>
                {item.documentCount ? (
                  <Text style={styles.docCount}>{item.documentCount} documents indexed</Text>
                ) : null}
              </View>

              <View
                style={[
                  styles.statusPill,
                  item.status === "active" ? styles.statusActive : styles.statusClosed,
                ]}
              >
                <Text
                  style={[
                    styles.statusText,
                    item.status === "active" ? styles.statusTextActive : styles.statusTextClosed,
                  ]}
                >
                  {item.status.toUpperCase()}
                </Text>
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
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: tokens.line,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerActionBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: tokens.fill,
  },
  headerActionBtnText: { fontSize: 12, fontWeight: "600", color: tokens.ink },
  title: { fontSize: 20, fontWeight: "600", color: tokens.ink },
  subtitle: { fontSize: 12, color: tokens.meta, marginTop: 2 },
  searchRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: tokens.line,
    backgroundColor: tokens.fill,
    alignItems: "center",
  },
  searchInput: {
    flex: 1,
    height: 36,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: tokens.line,
    borderRadius: 6,
    paddingHorizontal: 12,
    fontSize: 12.5,
    color: tokens.ink,
  },
  filterChip: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: "#fff",
  },
  filterChipActive: {
    backgroundColor: tokens.ink,
    borderColor: tokens.ink,
  },
  filterChipText: { fontSize: 11, fontWeight: "600", color: tokens.ink2 },
  filterChipTextActive: { color: "#fff" },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 },
  emptyText: { fontSize: 13.5, color: tokens.meta },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  rowMain: { flex: 1, paddingRight: 8 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  rowTitle: { fontSize: 14, color: tokens.ink, fontWeight: "600" },
  rowMeta: { fontSize: 12, color: tokens.ink2, marginTop: 2 },
  docCount: { fontSize: 11, color: tokens.faint, marginTop: 3 },
  divider: { height: 1, backgroundColor: tokens.line, marginLeft: 16 },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    borderWidth: 1,
  },
  statusActive: { backgroundColor: "#EAF3EE", borderColor: "#C5E2D2" },
  statusClosed: { backgroundColor: tokens.fill, borderColor: tokens.line },
  statusText: { fontSize: 10, fontWeight: "700" },
  statusTextActive: { color: tokens.green },
  statusTextClosed: { color: tokens.meta },
});
