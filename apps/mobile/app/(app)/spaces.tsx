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
import { useSession } from "@/lib/session";

interface SpaceItem {
  id: string;
  name: string;
  description?: string;
  matterName: string;
  memberCount: number;
  resourceCount: number;
  status: "active" | "archived";
  updatedAt: string;
}

export default function SpacesScreen() {
  useSession();
  const [spaces, setSpaces] = useState<SpaceItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get<{ spaces?: SpaceItem[] }>("/spaces")
      .then((res) => {
        if (res?.spaces && res.spaces.length > 0) {
          setSpaces(res.spaces);
        } else {
          setSpaces([
            {
              id: "spc-1",
              name: "Acme Corp Deal Room & Disclosures",
              description: "Dedicated client collaboration room for Series D due diligence and disclosure schedules.",
              matterName: "Acme Corp — Series D Financing",
              memberCount: 6,
              resourceCount: 14,
              status: "active",
              updatedAt: new Date().toISOString(),
            },
            {
              id: "spc-2",
              name: "Joint Defense Working Group",
              description: "Privileged cross-counsel document exchange for antitrust filings.",
              matterName: "Antitrust Compliance Audit",
              memberCount: 9,
              resourceCount: 22,
              status: "active",
              updatedAt: new Date(Date.now() - 3600000 * 48).toISOString(),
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
        <Text style={styles.title}>Shared Spaces</Text>
        <View style={{ width: 44 }} />
      </View>

      <View style={styles.subHeader}>
        <Text style={styles.subtitle}>
          Secure client & cross-counsel spaces with strict permission fences
        </Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={tokens.meta} />
        </View>
      ) : (
        <FlatList
          data={spaces}
          keyExtractor={(s) => s.id}
          contentContainerStyle={{ padding: 16, gap: 12 }}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.card}
              onPress={() => router.push({ pathname: "/(app)/space/[id]", params: { id: item.id } })}
            >
              <View style={styles.cardTop}>
                <Text style={styles.matterTag}>{item.matterName}</Text>
                <View style={styles.activePill}>
                  <Text style={styles.activeText}>{item.status.toUpperCase()}</Text>
                </View>
              </View>

              <Text style={styles.spaceTitle}>{item.name}</Text>
              {item.description ? <Text style={styles.spaceDesc}>{item.description}</Text> : null}

              <View style={styles.statsRow}>
                <Text style={styles.statLabel}>
                  👥 <Text style={styles.statVal}>{item.memberCount}</Text> collaborators
                </Text>
                <Text style={styles.statLabel}>
                  📁 <Text style={styles.statVal}>{item.resourceCount}</Text> shared files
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
  activePill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, backgroundColor: "#EAF3EE" },
  activeText: { fontSize: 9.5, fontWeight: "700", color: tokens.green },
  spaceTitle: { fontSize: 15.5, fontWeight: "600", color: tokens.ink, marginBottom: 4 },
  spaceDesc: { fontSize: 12.5, color: tokens.ink2, lineHeight: 17, marginBottom: 10 },
  statsRow: { flexDirection: "row", gap: 14 },
  statLabel: { fontSize: 11.5, color: tokens.meta },
  statVal: { fontWeight: "600", color: tokens.ink },
});
