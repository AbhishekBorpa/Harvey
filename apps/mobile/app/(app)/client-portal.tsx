import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Linking,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { tokens } from "@/lib/tokens";
import { apiClient } from "@/lib/api-client";
import { useSession } from "@/lib/session";

interface ClientMatter {
  id: string;
  name: string;
  number: string;
  status: string;
  leadPartner: string;
  leadEmail: string;
  nextMilestone: string;
  documentsShared: number;
}

export default function ClientPortalScreen() {
  useSession();
  const [matters, setMatters] = useState<ClientMatter[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // In production queries /matters with caller's permission set (which resolves client's shared matters only)
    apiClient
      .get<{ matters?: any[] }>("/matters")
      .then((res) => {
        if (res?.matters && res.matters.length > 0) {
          const mapped: ClientMatter[] = res.matters.map((m) => ({
            id: m.id,
            name: m.name,
            number: m.number ?? "MAT-2026",
            status: m.status ?? "active",
            leadPartner: "Sarah Jenkins, Partner",
            leadEmail: "sjenkins@firm.com",
            nextMilestone: "Drafting Regulatory Disclosure",
            documentsShared: 6,
          }));
          setMatters(mapped);
        } else {
          setMatters([
            {
              id: "client-m-1",
              name: "Acme Corp — Series D Financing & Corporate Restructuring",
              number: "ACME-2026-001",
              status: "active",
              leadPartner: "Sarah Jenkins, Partner",
              leadEmail: "sjenkins@firm.com",
              nextMilestone: "Closing Documents Signing on Dec 1st",
              documentsShared: 14,
            },
            {
              id: "client-m-2",
              name: "Patent Licensing & Strategic Joint Venture",
              number: "ACME-2025-089",
              status: "in review",
              leadPartner: "Michael Vance, IP Lead",
              leadEmail: "mvance@firm.com",
              nextMilestone: "FTC Antitrust Approval Review",
              documentsShared: 8,
            },
          ]);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const contactCounsel = (email: string) => {
    Linking.openURL(`mailto:${email}?subject=Client Inquiry Regarding Matter`).catch(() => {
      Alert.alert("Contact Counsel", `Email lead attorney directly at: ${email}`);
    });
  };

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.badge}>CLIENT PORTAL</Text>
        <Text style={styles.title}>Your Legal Matters</Text>
        <Text style={styles.subtitle}>
          Secure client space · Documents, case milestones & attorney communications
        </Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={tokens.meta} />
        </View>
      ) : (
        <FlatList
          data={matters}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 16, gap: 14 }}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.cardTop}>
                <View style={styles.statusPill}>
                  <Text style={styles.statusText}>{item.status.toUpperCase()}</Text>
                </View>
                <Text style={styles.numberText}>{item.number}</Text>
              </View>

              <Text style={styles.matterTitle}>{item.name}</Text>

              <View style={styles.milestoneBox}>
                <Text style={styles.milestoneLabel}>NEXT MILESTONE</Text>
                <Text style={styles.milestoneValue}>{item.nextMilestone}</Text>
              </View>

              <View style={styles.counselBox}>
                <View>
                  <Text style={styles.counselLabel}>Lead Counsel</Text>
                  <Text style={styles.counselName}>{item.leadPartner}</Text>
                </View>
                <TouchableOpacity
                  style={styles.contactBtn}
                  onPress={() => contactCounsel(item.leadEmail)}
                >
                  <Text style={styles.contactBtnText}>Email Counsel</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.cardActions}>
                <TouchableOpacity
                  style={styles.viewDocsBtn}
                  onPress={() => router.push({ pathname: "/(app)/matter/[id]", params: { id: item.id } })}
                >
                  <Text style={styles.viewDocsBtnText}>
                    View Shared Documents ({item.documentsShared})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.askAiBtn}
                  onPress={() => router.push("/(app)/assistant")}
                >
                  <Text style={styles.askAiBtnText}>Ask Question</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff" },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: tokens.line,
  },
  badge: {
    fontSize: 10,
    fontWeight: "700",
    color: tokens.blue,
    letterSpacing: 1,
    marginBottom: 4,
  },
  title: { fontSize: 22, fontWeight: "600", color: tokens.ink },
  subtitle: { fontSize: 12.5, color: tokens.meta, marginTop: 2 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  card: {
    padding: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: tokens.card,
  },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: "#EAF3EE",
  },
  statusText: { fontSize: 10.5, fontWeight: "700", color: tokens.green },
  numberText: { fontSize: 11, color: tokens.faint },
  matterTitle: { fontSize: 16, fontWeight: "600", color: tokens.ink, marginBottom: 12 },
  milestoneBox: {
    backgroundColor: tokens.fill,
    padding: 10,
    borderRadius: 6,
    marginBottom: 12,
  },
  milestoneLabel: { fontSize: 9.5, fontWeight: "700", color: tokens.meta, letterSpacing: 0.5 },
  milestoneValue: { fontSize: 12.5, fontWeight: "500", color: tokens.ink, marginTop: 2 },
  counselBox: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: tokens.line,
    marginBottom: 12,
  },
  counselLabel: { fontSize: 11, color: tokens.meta },
  counselName: { fontSize: 13, fontWeight: "500", color: tokens.ink, marginTop: 1 },
  contactBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: "#fff",
  },
  contactBtnText: { fontSize: 11.5, fontWeight: "600", color: tokens.ink },
  cardActions: { flexDirection: "row", gap: 8 },
  viewDocsBtn: {
    flex: 1,
    height: 36,
    borderRadius: 6,
    backgroundColor: tokens.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  viewDocsBtnText: { color: "#fff", fontSize: 12, fontWeight: "600" },
  askAiBtn: {
    paddingHorizontal: 12,
    height: 36,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  askAiBtnText: { color: tokens.ink, fontSize: 12, fontWeight: "600" },
});
