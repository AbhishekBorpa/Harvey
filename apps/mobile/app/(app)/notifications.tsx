import React, { useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { tokens } from "@/lib/tokens";

interface NotificationItem {
  id: string;
  type: "approval" | "workflow" | "document" | "space" | "security";
  title: string;
  message: string;
  timeAgo: string;
  unread: boolean;
  targetRoute?: string;
}

export default function NotificationsScreen() {
  const [items, setItems] = useState<NotificationItem[]>([
    {
      id: "notif-1",
      type: "approval",
      title: "Human Approval Gate Triggered",
      message: "Elena Rostova requested authorization to export 48 redacted filings in Alpha BioTech.",
      timeAgo: "12m ago",
      unread: true,
      targetRoute: "/(app)/approvals",
    },
    {
      id: "notif-2",
      type: "workflow",
      title: "M&A Clause Extraction Completed",
      message: "14 standard representations extracted across 8 agreements with verified page anchors.",
      timeAgo: "1h ago",
      unread: true,
      targetRoute: "/(app)/tables",
    },
    {
      id: "notif-3",
      type: "space",
      title: "Client GC Signed Off in Shared Space",
      message: "Alex Chen (Acme Corp) approved the indemnification cap in the Series D Deal Room.",
      timeAgo: "3h ago",
      unread: false,
      targetRoute: "/(app)/spaces",
    },
    {
      id: "notif-4",
      type: "document",
      title: "New Document Ingested & Indexed",
      message: "Motion for Summary Judgment Memorandum.pdf has been chunked with pgvector embeddings.",
      timeAgo: "6h ago",
      unread: false,
      targetRoute: "/(app)/vault",
    },
    {
      id: "notif-5",
      type: "security",
      title: "Audit Log Integrity Check",
      message: "All 1,280 system events verified against append-only hash sequence.",
      timeAgo: "1d ago",
      unread: false,
      targetRoute: "/(app)/audit",
    },
  ]);

  const markAllRead = () => {
    setItems((prev) => prev.map((item) => ({ ...item, unread: false })));
  };

  const getIcon = (type: NotificationItem["type"]) => {
    switch (type) {
      case "approval":
        return "✓";
      case "workflow":
        return "⟳";
      case "space":
        return "👥";
      case "document":
        return "📄";
      case "security":
        return "🔒";
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Notifications</Text>
        <TouchableOpacity style={styles.readBtn} onPress={markAllRead}>
          <Text style={styles.readText}>Mark read</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        ItemSeparatorComponent={() => <View style={styles.divider} />}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.row, item.unread && styles.rowUnread]}
            onPress={() => {
              if (item.targetRoute) router.push(item.targetRoute as any);
            }}
          >
            <View style={styles.iconCircle}>
              <Text style={styles.iconText}>{getIcon(item.type)}</Text>
            </View>

            <View style={styles.main}>
              <View style={styles.topLine}>
                <Text style={[styles.itemTitle, item.unread && styles.titleBold]}>
                  {item.title}
                </Text>
                <Text style={styles.timeText}>{item.timeAgo}</Text>
              </View>
              <Text style={styles.messageText}>{item.message}</Text>
            </View>

            {item.unread && <View style={styles.unreadDot} />}
          </TouchableOpacity>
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
  title: { fontSize: 16, fontWeight: "600", color: tokens.ink },
  readBtn: { paddingVertical: 4 },
  readText: { fontSize: 12.5, color: tokens.blue, fontWeight: "500" },
  row: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 14,
    alignItems: "flex-start",
  },
  rowUnread: { backgroundColor: "#FCFCFB" },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: tokens.fill,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  iconText: { fontSize: 14 },
  main: { flex: 1, paddingRight: 8 },
  topLine: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 2 },
  itemTitle: { fontSize: 13.5, color: tokens.ink },
  titleBold: { fontWeight: "600" },
  timeText: { fontSize: 11, color: tokens.faint },
  messageText: { fontSize: 12, color: tokens.meta, lineHeight: 16 },
  unreadDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: tokens.blue,
    alignSelf: "center",
  },
  divider: { height: 1, backgroundColor: tokens.line, marginLeft: 60 },
});
