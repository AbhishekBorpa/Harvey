import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  TextInput,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import { tokens } from "@/lib/tokens";
import { apiClient } from "@/lib/api-client";

interface SpaceDetail {
  id: string;
  name: string;
  matterName: string;
  members: { id: string; name: string; role: string; organization: string }[];
  resources: { id: string; name: string; type: string; sharedBy: string }[];
  comments: { id: string; author: string; text: string; createdAt: string }[];
}

export default function SpaceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [space, setSpace] = useState<SpaceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"files" | "members" | "discussion">("files");
  const [newComment, setNewComment] = useState("");

  useEffect(() => {
    if (!id) return;
    apiClient
      .get<{ space?: SpaceDetail }>(`/spaces/${id}`)
      .then((res) => {
        if (res?.space) {
          setSpace(res.space);
        } else {
          setSpace({
            id,
            name: "Acme Corp Deal Room & Disclosures",
            matterName: "Acme Corp — Series D Financing",
            members: [
              { id: "m-1", name: "Sarah Jenkins", role: "Lead Partner", organization: "Harvey Law LLP" },
              { id: "m-2", name: "David Vance", role: "Senior Associate", organization: "Harvey Law LLP" },
              { id: "m-3", name: "Alex Chen", role: "General Counsel", organization: "Acme Corporation" },
              { id: "m-4", name: "Rachel Adams", role: "VP Finance", organization: "Acme Corporation" },
            ],
            resources: [
              { id: "r-1", name: "Series D Term Sheet (Signed).pdf", type: "document", sharedBy: "Sarah Jenkins" },
              { id: "r-2", name: "Schedule 3.1 Capitalization Table.xlsx", type: "table", sharedBy: "David Vance" },
              { id: "r-3", name: "Investor Rights Agreement Mark-up.pdf", type: "document", sharedBy: "Alex Chen" },
            ],
            comments: [
              {
                id: "c-1",
                author: "Alex Chen (Client GC)",
                text: "We have reviewed the board seat representation in Section 3 and signed off on the revised language.",
                createdAt: new Date(Date.now() - 3600000 * 3).toISOString(),
              },
              {
                id: "c-2",
                author: "Sarah Jenkins (Lead Partner)",
                text: "Thank you Alex. Incorporating into the final closing bundle now for investor signature circulation.",
                createdAt: new Date(Date.now() - 3600000 * 1).toISOString(),
              },
            ],
          });
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  const addComment = () => {
    if (!newComment.trim() || !space) return;
    const item = {
      id: `c-${Date.now()}`,
      author: "You",
      text: newComment.trim(),
      createdAt: new Date().toISOString(),
    };
    setSpace({ ...space, comments: [...space.comments, item] });
    setNewComment("");
  };

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {space?.name ?? "Shared Space"}
        </Text>
        <View style={{ width: 44 }} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={tokens.meta} />
        </View>
      ) : !space ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>Space not found or permission expired.</Text>
        </View>
      ) : (
        <View style={styles.container}>
          <View style={styles.topMeta}>
            <Text style={styles.matterTag}>{space.matterName}</Text>
            <Text style={styles.spaceTitle}>{space.name}</Text>
            <View style={styles.securePill}>
              <Text style={styles.secureText}>🔒 FENCED PRIVILEGED SPACE</Text>
            </View>
          </View>

          <View style={styles.tabsBar}>
            {(["files", "discussion", "members"] as const).map((tab) => (
              <TouchableOpacity
                key={tab}
                style={[styles.tabBtn, activeTab === tab && styles.tabBtnActive]}
                onPress={() => setActiveTab(tab)}
              >
                <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
                  {tab === "files"
                    ? `Files (${space.resources.length})`
                    : tab === "discussion"
                    ? `Discussion (${space.comments.length})`
                    : `Team (${space.members.length})`}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {activeTab === "files" ? (
            <FlatList
              data={space.resources}
              keyExtractor={(item) => item.id}
              contentContainerStyle={{ padding: 16, gap: 10 }}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.fileCard}
                  onPress={() => router.push({ pathname: "/(app)/document/[id]", params: { id: item.id } })}
                >
                  <Text style={styles.fileName}>📄 {item.name}</Text>
                  <Text style={styles.fileMeta}>Shared by {item.sharedBy}</Text>
                </TouchableOpacity>
              )}
            />
          ) : activeTab === "members" ? (
            <FlatList
              data={space.members}
              keyExtractor={(item) => item.id}
              contentContainerStyle={{ padding: 16, gap: 10 }}
              renderItem={({ item }) => (
                <View style={styles.memberCard}>
                  <Text style={styles.memberName}>{item.name}</Text>
                  <Text style={styles.memberRole}>
                    {item.role} · <Text style={{ color: tokens.blue }}>{item.organization}</Text>
                  </Text>
                </View>
              )}
            />
          ) : (
            <View style={styles.discussionContainer}>
              <ScrollView style={styles.commentList} contentContainerStyle={{ padding: 16, gap: 12 }}>
                {space.comments.map((c) => (
                  <View key={c.id} style={styles.commentBubble}>
                    <View style={styles.commentHeader}>
                      <Text style={styles.commentAuthor}>{c.author}</Text>
                      <Text style={styles.commentTime}>
                        {new Date(c.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </Text>
                    </View>
                    <Text style={styles.commentText}>{c.text}</Text>
                  </View>
                ))}
              </ScrollView>
              <View style={styles.commentInputRow}>
                <TextInput
                  style={styles.commentInput}
                  value={newComment}
                  onChangeText={setNewComment}
                  placeholder="Post comment to space…"
                  placeholderTextColor={tokens.faint}
                />
                <TouchableOpacity style={styles.postBtn} onPress={addComment}>
                  <Text style={styles.postBtnText}>Post</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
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
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  emptyText: { fontSize: 13.5, color: tokens.meta },
  container: { flex: 1 },
  topMeta: {
    padding: 16,
    backgroundColor: tokens.fill,
    borderBottomWidth: 1,
    borderBottomColor: tokens.line,
  },
  matterTag: { fontSize: 11.5, fontWeight: "600", color: tokens.blue, marginBottom: 2 },
  spaceTitle: { fontSize: 16, fontWeight: "600", color: tokens.ink, marginBottom: 6 },
  securePill: {
    alignSelf: "flex-start",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: "#EBF3FE",
  },
  secureText: { fontSize: 9.5, fontWeight: "700", color: tokens.blue },
  tabsBar: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: tokens.line,
    backgroundColor: "#fff",
  },
  tabBtn: { flex: 1, paddingVertical: 11, alignItems: "center" },
  tabBtnActive: { borderBottomWidth: 2, borderBottomColor: tokens.ink },
  tabText: { fontSize: 12, color: tokens.meta, fontWeight: "500" },
  tabTextActive: { color: tokens.ink, fontWeight: "600" },
  fileCard: {
    padding: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: tokens.card,
  },
  fileName: { fontSize: 13.5, fontWeight: "600", color: tokens.ink, marginBottom: 3 },
  fileMeta: { fontSize: 11.5, color: tokens.meta },
  memberCard: {
    padding: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: tokens.card,
  },
  memberName: { fontSize: 13.5, fontWeight: "600", color: tokens.ink },
  memberRole: { fontSize: 12, color: tokens.meta, marginTop: 2 },
  discussionContainer: { flex: 1 },
  commentList: { flex: 1 },
  commentBubble: {
    padding: 12,
    borderRadius: 8,
    backgroundColor: tokens.fill,
    borderWidth: 1,
    borderColor: tokens.line,
  },
  commentHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  commentAuthor: { fontSize: 12, fontWeight: "600", color: tokens.ink },
  commentTime: { fontSize: 10.5, color: tokens.faint },
  commentText: { fontSize: 13, color: tokens.ink, lineHeight: 18 },
  commentInputRow: {
    flexDirection: "row",
    padding: 12,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: tokens.line,
    backgroundColor: "#fff",
  },
  commentInput: {
    flex: 1,
    height: 38,
    backgroundColor: tokens.fill,
    borderWidth: 1,
    borderColor: tokens.line,
    borderRadius: 6,
    paddingHorizontal: 12,
    fontSize: 13,
    color: tokens.ink,
  },
  postBtn: {
    paddingHorizontal: 14,
    height: 38,
    backgroundColor: tokens.ink,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  postBtnText: { color: "#fff", fontSize: 12.5, fontWeight: "600" },
});
