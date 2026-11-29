import React, { useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiClient } from "@/lib/api-client";
import { flushOfflineUploadQueue, getOfflineUploadQueue } from "@/lib/offline-queue";
import { tokens } from "@/lib/tokens";

const PINNED_KEY = "harvey.mobile.pinned_matters.v1";

interface Matter {
  id: string;
  name: string;
}

export default function OfflineVaultScreen() {
  const [matters, setMatters] = useState<Matter[]>([]);
  const [pinned, setPinned] = useState<string[]>([]);
  const [queueCount, setQueueCount] = useState(0);

  useEffect(() => {
    AsyncStorage.getItem(PINNED_KEY)
      .then((raw) => {
        if (raw) setPinned(JSON.parse(raw));
      })
      .catch(() => {});
    getOfflineUploadQueue().then((q) => setQueueCount(q.length));
    apiClient
      .get<{ matters?: Matter[] }>("/matters")
      .then((res) => setMatters(res.matters ?? []))
      .catch(() => {});
  }, []);

  async function togglePin(id: string) {
    const next = pinned.includes(id) ? pinned.filter((x) => x !== id) : [...pinned, id];
    setPinned(next);
    await AsyncStorage.setItem(PINNED_KEY, JSON.stringify(next));
  }

  async function syncQueue() {
    const res = await flushOfflineUploadQueue();
    setQueueCount(res.remaining);
    Alert.alert("Sync complete", `Uploaded ${res.uploaded} queued file(s). Remaining: ${res.remaining}.`);
  }

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>Offline Vault</Text>
        <TouchableOpacity style={styles.syncBtn} onPress={syncQueue}>
          <Text style={styles.syncBtnText}>Sync queue ({queueCount})</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={matters}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: 20, gap: 10 }}
        ListEmptyComponent={<Text style={styles.empty}>No matters available.</Text>}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.name}>{item.name}</Text>
            <Switch value={pinned.includes(item.id)} onValueChange={() => togglePin(item.id)} />
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: tokens.fill },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingTop: 16 },
  title: { fontSize: 22, fontWeight: "600", color: tokens.ink },
  syncBtn: { borderWidth: 1, borderColor: tokens.line, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: tokens.card },
  syncBtnText: { fontSize: 12.5, fontWeight: "500", color: tokens.ink },
  empty: { fontSize: 13.5, color: tokens.meta, textAlign: "center", marginTop: 24 },
  card: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderWidth: 1, borderColor: tokens.line, borderRadius: 10, padding: 14, backgroundColor: tokens.card },
  name: { fontSize: 14, fontWeight: "500", color: tokens.ink, flex: 1, marginRight: 12 },
});
