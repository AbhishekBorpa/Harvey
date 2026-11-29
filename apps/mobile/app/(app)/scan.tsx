import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system";
import { router } from "expo-router";
import { apiClient } from "@/lib/api-client";
import { enqueueOfflineUpload } from "@/lib/offline-queue";
import { tokens } from "@/lib/tokens";

interface MatterItem {
  id: string;
  name: string;
}

export default function ScanDocumentScreen() {
  const [matters, setMatters] = useState<MatterItem[]>([]);
  const [matterId, setMatterId] = useState("");
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [selectedUri, setSelectedUri] = useState<string | null>(null);
  const [selectedMime, setSelectedMime] = useState("image/jpeg");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiClient
      .get<{ matters?: MatterItem[] }>("/matters")
      .then((res) => {
        const list = res.matters ?? [];
        setMatters(list);
        if (list[0]) setMatterId(list[0].id);
      })
      .catch(() => {});
  }, []);

  async function pickScanPage() {
    const result = await DocumentPicker.getDocumentAsync({
      type: ["image/*", "application/pdf"],
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    setSelectedName(asset.name);
    setSelectedUri(asset.uri);
    setSelectedMime(asset.mimeType ?? "image/jpeg");
  }

  async function submitScan() {
    if (!matterId || !selectedUri || !selectedName) return;
    setBusy(true);
    try {
      const base64 = await FileSystem.readAsStringAsync(selectedUri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      try {
        await apiClient.post(`/matters/${matterId}/documents`, {
          name: selectedName,
          mime: selectedMime,
          content_base64: base64,
        });
        Alert.alert("Scan uploaded", "Your scanned document has been queued for OCR and indexing.");
        router.back();
      } catch {
        await enqueueOfflineUpload({
          matterId,
          name: selectedName,
          mime: selectedMime,
          contentBase64: base64,
        });
        Alert.alert("Saved offline", "Network unavailable. Scan queued for automatic upload.");
      }
    } catch (err) {
      Alert.alert("Scan failed", err instanceof Error ? err.message : "Could not read scanned file");
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Scan Document (OCR)</Text>
        <Text style={styles.subtitle}>
          Select a scanned page image or PDF to run server-side OCR and index into your matter Vault.
        </Text>

        <Text style={styles.label}>Target Matter</Text>
        <View style={styles.card}>
          {matters.length === 0 ? (
            <Text style={styles.meta}>No matters loaded</Text>
          ) : (
            matters.map((m) => (
              <TouchableOpacity
                key={m.id}
                onPress={() => setMatterId(m.id)}
                style={[styles.row, matterId === m.id && styles.rowActive]}
              >
                <Text style={styles.rowText}>{m.name}</Text>
              </TouchableOpacity>
            ))
          )}
        </View>

        <TouchableOpacity style={styles.secondaryBtn} onPress={pickScanPage}>
          <Text style={styles.secondaryBtnText}>
            {selectedName ? `Selected: ${selectedName}` : "Select Scanned Page / PDF"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.primaryBtn, (!matterId || !selectedUri || busy) && styles.disabled]}
          disabled={!matterId || !selectedUri || busy}
          onPress={submitScan}
        >
          {busy ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.primaryBtnText}>Upload & Run OCR</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: tokens.fill },
  container: { padding: 20, gap: 14 },
  title: { fontSize: 22, fontWeight: "600", color: tokens.ink },
  subtitle: { fontSize: 13.5, color: tokens.meta, lineHeight: 19 },
  label: { fontSize: 12.5, fontWeight: "600", color: tokens.ink, marginTop: 6 },
  card: { backgroundColor: tokens.card, borderRadius: 10, borderWidth: 1, borderColor: tokens.line, overflow: "hidden" },
  row: { padding: 12, borderBottomWidth: 1, borderBottomColor: tokens.line },
  rowActive: { backgroundColor: tokens.fill },
  rowText: { fontSize: 13.5, color: tokens.ink },
  meta: { padding: 12, fontSize: 13, color: tokens.meta },
  secondaryBtn: { borderWidth: 1, borderColor: tokens.line, borderRadius: 8, padding: 14, backgroundColor: "#FFFFFF", alignItems: "center" },
  secondaryBtnText: { fontSize: 13.5, fontWeight: "500", color: tokens.ink },
  primaryBtn: { backgroundColor: tokens.ink, borderRadius: 8, padding: 14, alignItems: "center" },
  primaryBtnText: { fontSize: 14, fontWeight: "600", color: "#FFFFFF" },
  disabled: { opacity: 0.45 },
});
