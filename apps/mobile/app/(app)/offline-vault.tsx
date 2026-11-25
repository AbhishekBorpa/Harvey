import React, { useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Switch,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { tokens } from "@/lib/tokens";

interface OfflineBinder {
  id: string;
  matterName: string;
  totalDocuments: number;
  sizeMb: string;
  isPinned: boolean;
  lastSynced: string;
}

export default function OfflineVaultScreen() {
  const [binders, setBinders] = useState<OfflineBinder[]>([
    {
      id: "bind-1",
      matterName: "Meridian Energy IP Litigation",
      totalDocuments: 42,
      sizeMb: "84.2 MB",
      isPinned: true,
      lastSynced: "Today, 08:15 AM",
    },
    {
      id: "bind-2",
      matterName: "Project Titan Acquisition",
      totalDocuments: 14,
      sizeMb: "28.6 MB",
      isPinned: true,
      lastSynced: "Today, 09:30 AM",
    },
    {
      id: "bind-3",
      matterName: "Antitrust Compliance Audit",
      totalDocuments: 22,
      sizeMb: "46.1 MB",
      isPinned: false,
      lastSynced: "Nov 20, 2026",
    },
  ]);

  const togglePin = (id: string) => {
    setBinders((prev) =>
      prev.map((b) => {
        if (b.id !== id) return b;
        const nextState = !b.isPinned;
        if (nextState) {
          Alert.alert("Cached for Offline", `${b.matterName} trial binder downloaded with device biometric encryption.`);
        }
        return { ...b, isPinned: nextState };
      }),
    );
  };

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Courtroom Offline Binder</Text>
        <View style={{ width: 44 }} />
      </View>

      <View style={styles.subHeader}>
        <Text style={styles.subtitle}>
          Encrypted local storage for courtroom trials, arbitration hearings & flights
        </Text>
      </View>

      <View style={styles.offlineStatusBar}>
        <View style={styles.statusDot} />
        <Text style={styles.statusText}>
          Offline Engine Active · 2 matters pinned (112.8 MB stored securely)
        </Text>
      </View>

      <FlatList
        data={binders}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardTop}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={styles.matterName}>{item.matterName}</Text>
                <Text style={styles.syncMeta}>
                  {item.totalDocuments} documents · {item.sizeMb} · Synced {item.lastSynced}
                </Text>
              </View>
              <Switch
                value={item.isPinned}
                onValueChange={() => togglePin(item.id)}
                trackColor={{ false: tokens.line, true: tokens.green }}
                thumbColor="#fff"
              />
            </View>

            <View style={styles.cardBottom}>
              <View style={styles.secureBadge}>
                <Text style={styles.secureText}>
                  {item.isPinned ? "🔒 PINNED OFFLINE" : "☁️ CLOUD ONLY"}
                </Text>
              </View>
              {item.isPinned && (
                <TouchableOpacity
                  onPress={() =>
                    router.push({
                      pathname: "/(app)/matter/[id]",
                      params: { id: item.id },
                    })
                  }
                >
                  <Text style={styles.openLink}>Open Offline Binder ›</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}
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
  subHeader: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: tokens.fill,
    borderBottomWidth: 1,
    borderBottomColor: tokens.line,
  },
  subtitle: { fontSize: 12, color: tokens.meta },
  offlineStatusBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: "#FAF9F7",
    borderBottomWidth: 1,
    borderBottomColor: tokens.line,
    gap: 8,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: tokens.green },
  statusText: { fontSize: 11.5, color: tokens.ink2, fontWeight: "500" },
  card: {
    padding: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: tokens.card,
  },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  matterName: { fontSize: 15, fontWeight: "600", color: tokens.ink, marginBottom: 4 },
  syncMeta: { fontSize: 12, color: tokens.meta },
  cardBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: tokens.line,
    paddingTop: 10,
  },
  secureBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: tokens.fill,
  },
  secureText: { fontSize: 9.5, fontWeight: "700", color: tokens.ink2 },
  openLink: { fontSize: 12, fontWeight: "600", color: tokens.blue },
});
