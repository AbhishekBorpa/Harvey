import React, { useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { tokens } from "@/lib/tokens";

interface AccessRule {
  id: string;
  name: string;
  email: string;
  role: string;
  level: "manage" | "edit" | "view" | "ethical_wall_blocked";
  grantedBy: string;
}

export default function MatterAccessScreen() {
  const [rules, setRules] = useState<AccessRule[]>([
    {
      id: "acl-1",
      name: "Sarah Jenkins",
      email: "sjenkins@firm.com",
      role: "Lead Partner",
      level: "manage",
      grantedBy: "System Provisioner",
    },
    {
      id: "acl-2",
      name: "David Vance",
      email: "dvance@firm.com",
      role: "Senior Associate",
      level: "edit",
      grantedBy: "Sarah Jenkins",
    },
    {
      id: "acl-3",
      name: "Elena Rostova",
      email: "erostova@firm.com",
      role: "Partner",
      level: "ethical_wall_blocked",
      grantedBy: "Firm Ethics Committee",
    },
    {
      id: "acl-4",
      name: "Alex Chen",
      email: "client@enterprise-corp.com",
      role: "Corporate Client GC",
      level: "view",
      grantedBy: "Sarah Jenkins",
    },
  ]);

  const toggleLevel = (id: string) => {
    setRules((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        if (r.level === "ethical_wall_blocked") {
          Alert.alert(
            "Ethical Wall Active",
            "This attorney is ethically screened from this matter due to prior client representation. Ethical walls require Managing Partner Committee sign-off to lift.",
          );
          return r;
        }
        const nextLevel = r.level === "view" ? "edit" : r.level === "edit" ? "manage" : "view";
        return { ...r, level: nextLevel };
      }),
    );
  };

  const revokeAccess = (r: AccessRule) => {
    Alert.alert("Revoke Access", `Revoke access for ${r.name}? They will immediately lose all document search and retrieval rights.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Revoke",
        style: "destructive",
        onPress: () => {
          setRules((prev) => prev.filter((item) => item.id !== r.id));
        },
      },
    ]);
  };

  const getLevelBadge = (level: AccessRule["level"]) => {
    switch (level) {
      case "manage":
        return { text: tokens.ink, bg: tokens.fill, label: "MANAGE (FULL)" };
      case "edit":
        return { text: tokens.blue, bg: "#EBF3FE", label: "EDIT" };
      case "view":
        return { text: tokens.green, bg: "#EAF3EE", label: "VIEW ONLY" };
      case "ethical_wall_blocked":
        return { text: tokens.red, bg: "#FDEAEA", label: "🚫 ETHICAL WALL" };
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Matter Access & Ethical Walls</Text>
        <View style={{ width: 44 }} />
      </View>

      <View style={styles.matterHeader}>
        <Text style={styles.matterTag}>ACTIVE MATTER</Text>
        <Text style={styles.matterName}>Project Titan Acquisition</Text>
        <Text style={styles.matterSub}>
          Permissions resolve before hybrid retrieval (Fail Closed architecture)
        </Text>
      </View>

      <FlatList
        data={rules}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        renderItem={({ item }) => {
          const badge = getLevelBadge(item.level);
          return (
            <View style={styles.card}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.userName}>{item.name}</Text>
                  <Text style={styles.userRole}>{item.role} · {item.email}</Text>
                </View>
                <TouchableOpacity
                  style={[styles.levelBadge, { backgroundColor: badge.bg }]}
                  onPress={() => toggleLevel(item.id)}
                >
                  <Text style={[styles.levelText, { color: badge.text }]}>
                    {badge.label}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.cardBottom}>
                <Text style={styles.grantedText}>Authorized by: {item.grantedBy}</Text>
                {item.level !== "ethical_wall_blocked" && (
                  <TouchableOpacity onPress={() => revokeAccess(item)}>
                    <Text style={styles.revokeText}>Revoke Access</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          );
        }}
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
  matterHeader: {
    padding: 16,
    backgroundColor: tokens.fill,
    borderBottomWidth: 1,
    borderBottomColor: tokens.line,
  },
  matterTag: { fontSize: 9.5, fontWeight: "700", color: tokens.blue, letterSpacing: 0.8 },
  matterName: { fontSize: 16, fontWeight: "600", color: tokens.ink, marginVertical: 2 },
  matterSub: { fontSize: 11.5, color: tokens.meta },
  card: {
    padding: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: tokens.card,
  },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 },
  userName: { fontSize: 14, fontWeight: "600", color: tokens.ink },
  userRole: { fontSize: 11.5, color: tokens.meta, marginTop: 1 },
  levelBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 4 },
  levelText: { fontSize: 10, fontWeight: "700" },
  cardBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: tokens.line,
    paddingTop: 8,
  },
  grantedText: { fontSize: 11, color: tokens.faint },
  revokeText: { fontSize: 11.5, fontWeight: "600", color: tokens.red },
});
