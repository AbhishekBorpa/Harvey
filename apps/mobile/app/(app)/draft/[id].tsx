import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Share,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import { tokens } from "@/lib/tokens";
import { apiClient } from "@/lib/api-client";

interface DraftDetail {
  id: string;
  title: string;
  matterName: string;
  version: number;
  sections: {
    title: string;
    content: string;
    hasDiff?: boolean;
    addedText?: string;
    removedText?: string;
  }[];
}

export default function DraftDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [draft, setDraft] = useState<DraftDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"redline" | "clean">("redline");

  useEffect(() => {
    if (!id) return;
    apiClient
      .get<{ draft?: DraftDetail }>(`/drafts/${id}`)
      .then((res) => {
        if (res?.draft) {
          setDraft(res.draft);
        } else {
          setDraft({
            id,
            title: "Mutual Non-Disclosure Agreement (Standard Delaware)",
            matterName: "General Corporate Advisory",
            version: 2,
            sections: [
              {
                title: "1. Definition of Confidential Information",
                content: "\"Confidential Information\" means all non-public, proprietary information disclosed by either Party to the other Party, whether orally, in writing, or by inspection of tangible objects.",
              },
              {
                title: "2. Standard of Care & Use Restrictions",
                content: "The Receiving Party agrees to protect the Confidential Information of the Disclosing Party using the same degree of care it uses for its own confidential materials of like nature, but in no event less than a reasonable degree of care.",
                hasDiff: true,
                removedText: "reasonable efforts",
                addedText: "a reasonable degree of care and strict access limits restricted to authorized partners",
              },
              {
                title: "3. Non-Solicitation Covenants",
                content: "During the Term of this Agreement and for twelve (12) months thereafter, neither party shall directly solicit for employment any executive personnel of the other party introduced during transaction diligence.",
                hasDiff: true,
                addedText: "Carve-out: General public solicitations not targeted specifically at such personnel are permitted.",
              },
            ],
          });
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  const handleShare = async () => {
    if (!draft) return;
    await Share.share({
      title: draft.title,
      message: `${draft.title} (v${draft.version}.0)\nMatter: ${draft.matterName}\nDrafted and reviewed on Harvey Legal Platform.`,
    }).catch(() => {});
  };

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {draft?.title ?? "Legal Draft"}
        </Text>
        <TouchableOpacity style={styles.exportBtn} onPress={handleShare}>
          <Text style={styles.exportText}>Export</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={tokens.meta} />
        </View>
      ) : !draft ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>Draft not found or permission denied.</Text>
        </View>
      ) : (
        <View style={styles.container}>
          <View style={styles.metaBox}>
            <View style={styles.metaRow}>
              <Text style={styles.matterTag}>{draft.matterName}</Text>
              <Text style={styles.versionTag}>Version {draft.version}.0</Text>
            </View>
            <Text style={styles.draftTitle}>{draft.title}</Text>

            <View style={styles.modeToggle}>
              <TouchableOpacity
                style={[styles.modeBtn, viewMode === "redline" && styles.modeBtnActive]}
                onPress={() => setViewMode("redline")}
              >
                <Text style={[styles.modeText, viewMode === "redline" && styles.modeTextActive]}>
                  Track Changes (Redline)
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modeBtn, viewMode === "clean" && styles.modeBtnActive]}
                onPress={() => setViewMode("clean")}
              >
                <Text style={[styles.modeText, viewMode === "clean" && styles.modeTextActive]}>
                  Clean Document
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={styles.sectionsList} contentContainerStyle={{ padding: 16, gap: 16 }}>
            {draft.sections.map((section, idx) => (
              <View key={idx} style={styles.sectionCard}>
                <Text style={styles.sectionHeading}>{section.title}</Text>
                <Text style={styles.sectionText}>{section.content}</Text>

                {viewMode === "redline" && section.hasDiff && (
                  <View style={styles.diffBox}>
                    {section.removedText && (
                      <Text style={styles.deletedText}>
                        - Deleted: &quot;{section.removedText}&quot;
                      </Text>
                    )}
                    {section.addedText && (
                      <Text style={styles.addedText}>
                        + Proposed: &quot;{section.addedText}&quot;
                      </Text>
                    )}
                  </View>
                )}
              </View>
            ))}
          </ScrollView>
        </View>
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
  headerTitle: { fontSize: 14, fontWeight: "600", color: tokens.ink, maxWidth: "60%" },
  exportBtn: { paddingVertical: 4 },
  exportText: { fontSize: 13, color: tokens.blue, fontWeight: "600" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  emptyText: { fontSize: 13.5, color: tokens.meta },
  container: { flex: 1 },
  metaBox: {
    padding: 16,
    backgroundColor: tokens.fill,
    borderBottomWidth: 1,
    borderBottomColor: tokens.line,
  },
  metaRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  matterTag: { fontSize: 11.5, fontWeight: "600", color: tokens.blue },
  versionTag: { fontSize: 11, fontWeight: "600", color: tokens.meta },
  draftTitle: { fontSize: 16, fontWeight: "600", color: tokens.ink, marginBottom: 12 },
  modeToggle: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.line,
    padding: 2,
  },
  modeBtn: { flex: 1, paddingVertical: 6, alignItems: "center", borderRadius: 4 },
  modeBtnActive: { backgroundColor: tokens.ink },
  modeText: { fontSize: 11.5, fontWeight: "500", color: tokens.meta },
  modeTextActive: { color: "#fff", fontWeight: "600" },
  sectionsList: { flex: 1 },
  sectionCard: {
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: tokens.card,
  },
  sectionHeading: { fontSize: 13, fontWeight: "700", color: tokens.ink, marginBottom: 8 },
  sectionText: { fontSize: 13.5, color: tokens.ink, lineHeight: 20 },
  diffBox: {
    marginTop: 10,
    padding: 10,
    borderRadius: 6,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: tokens.line,
    gap: 4,
  },
  deletedText: { fontSize: 12, color: tokens.red, textDecorationLine: "line-through" },
  addedText: { fontSize: 12, color: tokens.green, fontWeight: "500" },
});
