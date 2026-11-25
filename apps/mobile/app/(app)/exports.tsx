import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Share,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { tokens } from "@/lib/tokens";
import { apiClient } from "@/lib/api-client";

interface ExportItem {
  id: string;
  name: string;
  format: "pdf" | "docx" | "csv" | "zip";
  matterName: string;
  sizeMb: string;
  createdAt: string;
  expiresInDays: number;
}

export default function ExportsScreen() {
  const [exportsList, setExportsList] = useState<ExportItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get<{ exports?: ExportItem[] }>("/exports")
      .then((res) => {
        if (res?.exports && res.exports.length > 0) {
          setExportsList(res.exports);
        } else {
          setExportsList([
            {
              id: "exp-1",
              name: "Series D Closing Deliverables Binder.pdf",
              format: "pdf",
              matterName: "Project Titan Acquisition",
              sizeMb: "18.4 MB",
              createdAt: new Date().toISOString(),
              expiresInDays: 7,
            },
            {
              id: "exp-2",
              name: "M&A Clause Comparison Matrix.csv",
              format: "csv",
              matterName: "Project Titan Acquisition",
              sizeMb: "1.2 MB",
              createdAt: new Date(Date.now() - 3600000 * 6).toISOString(),
              expiresInDays: 6,
            },
            {
              id: "exp-3",
              name: "Non-Disclosure Agreement (Redline v2 vs v1).docx",
              format: "docx",
              matterName: "General Corporate Advisory",
              sizeMb: "420 KB",
              createdAt: new Date(Date.now() - 3600000 * 24).toISOString(),
              expiresInDays: 5,
            },
          ]);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const shareExport = async (item: ExportItem) => {
    await Share.share({
      title: item.name,
      message: `Export Deliverable: ${item.name} (${item.sizeMb})\nMatter: ${item.matterName}\nGenerated via Harvey Legal AI Platform.`,
    }).catch(() => {});
  };

  const getFormatBadge = (format: ExportItem["format"]) => {
    switch (format) {
      case "pdf":
        return { text: tokens.red, bg: "#FDEAEA" };
      case "docx":
        return { text: tokens.blue, bg: "#EBF3FE" };
      case "csv":
        return { text: tokens.green, bg: "#EAF3EE" };
      default:
        return { text: tokens.ink, bg: tokens.fill };
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Exported Deliverables</Text>
        <View style={{ width: 44 }} />
      </View>

      <View style={styles.subHeader}>
        <Text style={styles.subtitle}>
          Court filings, comparative tables & client closing binders
        </Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={tokens.meta} />
        </View>
      ) : (
        <FlatList
          data={exportsList}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 16, gap: 12 }}
          renderItem={({ item }) => {
            const badge = getFormatBadge(item.format);
            return (
              <View style={styles.card}>
                <View style={styles.cardTop}>
                  <Text style={styles.matterTag}>{item.matterName}</Text>
                  <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                    <Text style={[styles.badgeText, { color: badge.text }]}>
                      {item.format.toUpperCase()}
                    </Text>
                  </View>
                </View>

                <Text style={styles.fileName}>{item.name}</Text>

                <View style={styles.metaRow}>
                  <Text style={styles.sizeText}>{item.sizeMb}</Text>
                  <Text style={styles.expiryText}>Expires in {item.expiresInDays} days</Text>
                </View>

                <View style={styles.actionsRow}>
                  <TouchableOpacity
                    style={styles.actionBtn}
                    onPress={() => shareExport(item)}
                  >
                    <Text style={styles.actionBtnText}>⬇ Download / Share Deliverable</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          }}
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
  title: { fontSize: 15, fontWeight: "600", color: tokens.ink },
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
  badge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  badgeText: { fontSize: 9.5, fontWeight: "700" },
  fileName: { fontSize: 14.5, fontWeight: "600", color: tokens.ink, marginBottom: 8 },
  metaRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  sizeText: { fontSize: 11.5, color: tokens.meta },
  expiryText: { fontSize: 11.5, color: tokens.amber, fontWeight: "500" },
  actionsRow: { borderTopWidth: 1, borderTopColor: tokens.line, paddingTop: 10 },
  actionBtn: {
    height: 36,
    backgroundColor: tokens.ink,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  actionBtnText: { color: "#fff", fontSize: 12.5, fontWeight: "600" },
});
