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

interface Matter {
  id: string;
  name: string;
}

export default function UploadScreen() {
  const [matters, setMatters] = useState<Matter[]>([]);
  const [selectedMatter, setSelectedMatter] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileUri, setFileUri] = useState<string | null>(null);
  const [fileMime, setFileMime] = useState("application/pdf");
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    apiClient
      .get<{ matters?: Matter[] }>("/matters")
      .then((res) => {
        const list = res.matters ?? [];
        setMatters(list);
        if (list[0]) setSelectedMatter(list[0].id);
      })
      .catch(() => {});
  }, []);

  async function pickFile() {
    const res = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
    if (res.canceled || !res.assets?.[0]) return;
    setFileName(res.assets[0].name);
    setFileUri(res.assets[0].uri);
    setFileMime(res.assets[0].mimeType ?? "application/octet-stream");
  }

  async function handleUpload() {
    if (!selectedMatter || !fileUri || !fileName) return;
    setUploading(true);
    try {
      const base64 = await FileSystem.readAsStringAsync(fileUri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      try {
        await apiClient.post(`/matters/${selectedMatter}/documents`, {
          name: fileName,
          mime: fileMime,
          content_base64: base64,
        });
        Alert.alert("Uploaded", `${fileName} uploaded and queued for ingestion.`);
        router.back();
      } catch {
        await enqueueOfflineUpload({
          matterId: selectedMatter,
          name: fileName,
          mime: fileMime,
          contentBase64: base64,
        });
        Alert.alert("Queued offline", `${fileName} saved to offline queue.`);
      }
    } catch (err) {
      Alert.alert("Upload failed", err instanceof Error ? err.message : "Could not read file");
    } finally {
      setUploading(false);
    }
  }

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Upload to Vault</Text>
        <Text style={styles.label}>Select Matter</Text>
        <View style={styles.card}>
          {matters.map((m) => (
            <TouchableOpacity
              key={m.id}
              onPress={() => setSelectedMatter(m.id)}
              style={[styles.row, selectedMatter === m.id && styles.rowActive]}
            >
              <Text style={styles.rowText}>{m.name}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity style={styles.secondaryBtn} onPress={pickFile}>
          <Text style={styles.secondaryBtnText}>{fileName ? `File: ${fileName}` : "Choose Document"}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.primaryBtn, (!selectedMatter || !fileUri || uploading) && styles.disabled]}
          disabled={!selectedMatter || !fileUri || uploading}
          onPress={handleUpload}
        >
          {uploading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryBtnText}>Upload Document</Text>}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: tokens.fill },
  container: { padding: 20, gap: 14 },
  title: { fontSize: 22, fontWeight: "600", color: tokens.ink },
  label: { fontSize: 12.5, fontWeight: "600", color: tokens.ink },
  card: { backgroundColor: tokens.card, borderRadius: 10, borderWidth: 1, borderColor: tokens.line, overflow: "hidden" },
  row: { padding: 12, borderBottomWidth: 1, borderBottomColor: tokens.line },
  rowActive: { backgroundColor: tokens.fill },
  rowText: { fontSize: 13.5, color: tokens.ink },
  secondaryBtn: { borderWidth: 1, borderColor: tokens.line, borderRadius: 8, padding: 14, backgroundColor: "#FFFFFF", alignItems: "center" },
  secondaryBtnText: { fontSize: 13.5, fontWeight: "500", color: tokens.ink },
  primaryBtn: { backgroundColor: tokens.ink, borderRadius: 8, padding: 14, alignItems: "center" },
  primaryBtnText: { fontSize: 14, fontWeight: "600", color: "#FFFFFF" },
  disabled: { opacity: 0.45 },
});
