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

interface GuidanceItem {
  id: string;
  title: string;
  practiceArea: string;
  recommendedClause: string;
  fallbackClause: string;
  riskAssessment: "low" | "medium" | "high";
  updatedAt: string;
}

export default function GuidanceScreen() {
  const [guidanceList, setGuidanceList] = useState<GuidanceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>("g-1");

  useEffect(() => {
    apiClient
      .get<{ items?: GuidanceItem[] }>("/guidance")
      .then((res) => {
        if (res?.items && res.items.length > 0) {
          setGuidanceList(res.items);
        } else {
          setGuidanceList([
            {
              id: "g-1",
              title: "Delaware Non-Solicitation Standard Provision",
              practiceArea: "Corporate & M&A",
              recommendedClause:
                "During the restricted period, neither party shall directly solicit for employment any management-level personnel introduced during transaction due diligence, provided general job postings shall not violate this clause.",
              fallbackClause:
                "Restrict prohibition strictly to senior executive officers with knowledge of trade secrets, capped at 6 months post-closing.",
              riskAssessment: "low",
              updatedAt: new Date().toISOString(),
            },
            {
              id: "g-2",
              title: "IP Infringement Liability Limitation & Carve-Out",
              practiceArea: "Technology & IP",
              recommendedClause:
                "Aggregate damages arising from patent and copyright indemnification covenants shall not exceed three times (3x) the fees paid in the prior twelve-month period.",
              fallbackClause:
                "Uncapped liability solely for willful infringement and gross negligence.",
              riskAssessment: "medium",
              updatedAt: new Date(Date.now() - 3600000 * 24).toISOString(),
            },
            {
              id: "g-3",
              title: "Sanctions & Export Control Warranty",
              practiceArea: "International Trade",
              recommendedClause:
                "Company covenants that neither it nor any affiliate is identified on OFAC's Specially Designated Nationals (SDN) list or subject to EU economic sanctions.",
              fallbackClause:
                "Knowledge qualifier: 'To the best of Seller's actual knowledge without independent duty of investigation.'",
              riskAssessment: "high",
              updatedAt: new Date(Date.now() - 3600000 * 48).toISOString(),
            },
          ]);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const copyClause = async (item: GuidanceItem) => {
    await Share.share({
      title: item.title,
      message: `${item.title}\n\nRecommended Firm Standard:\n"${item.recommendedClause}"\n\nApproved Fallback Position:\n"${item.fallbackClause}"`,
    }).catch(() => {});
  };

  const getRiskColor = (risk: GuidanceItem["riskAssessment"]) => {
    switch (risk) {
      case "low":
        return { text: tokens.green, bg: "#EAF3EE" };
      case "medium":
        return { text: tokens.amber, bg: "#FBF2E3" };
      case "high":
        return { text: tokens.red, bg: "#FDEAEA" };
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Practice Guidance & Precedents</Text>
        <View style={{ width: 44 }} />
      </View>

      <View style={styles.subHeader}>
        <Text style={styles.subtitle}>
          Firm-approved clause libraries, fallback positions & negotiation playbooks
        </Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={tokens.meta} />
        </View>
      ) : (
        <FlatList
          data={guidanceList}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 16, gap: 14 }}
          renderItem={({ item }) => {
            const isExpanded = expandedId === item.id;
            const risk = getRiskColor(item.riskAssessment);
            return (
              <View style={styles.card}>
                <TouchableOpacity
                  style={styles.cardHeader}
                  onPress={() => setExpandedId(isExpanded ? null : item.id)}
                >
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.practiceTag}>{item.practiceArea}</Text>
                    <Text style={styles.cardTitle}>{item.title}</Text>
                  </View>
                  <View style={[styles.riskBadge, { backgroundColor: risk.bg }]}>
                    <Text style={[styles.riskText, { color: risk.text }]}>
                      {item.riskAssessment.toUpperCase()} RISK
                    </Text>
                  </View>
                </TouchableOpacity>

                {isExpanded && (
                  <View style={styles.expandedContent}>
                    <View style={styles.clauseSection}>
                      <Text style={styles.clauseLabel}>RECOMMENDED FIRM STANDARD</Text>
                      <Text style={styles.clauseBody}>&quot;{item.recommendedClause}&quot;</Text>
                    </View>

                    <View style={[styles.clauseSection, { backgroundColor: tokens.fill }]}>
                      <Text style={[styles.clauseLabel, { color: tokens.meta }]}>
                        APPROVED NEGOTIATION FALLBACK
                      </Text>
                      <Text style={styles.clauseBody}>&quot;{item.fallbackClause}&quot;</Text>
                    </View>

                    <TouchableOpacity style={styles.shareBtn} onPress={() => copyClause(item)}>
                      <Text style={styles.shareBtnText}>📋 Share / Copy Clause</Text>
                    </TouchableOpacity>
                  </View>
                )}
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
    borderRadius: 10,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: tokens.card,
    overflow: "hidden",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    padding: 16,
  },
  practiceTag: { fontSize: 11, fontWeight: "600", color: tokens.blue, marginBottom: 4 },
  cardTitle: { fontSize: 14.5, fontWeight: "600", color: tokens.ink },
  riskBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  riskText: { fontSize: 9.5, fontWeight: "700" },
  expandedContent: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderTopWidth: 1,
    borderTopColor: tokens.line,
    gap: 12,
  },
  clauseSection: {
    marginTop: 12,
    padding: 12,
    borderRadius: 6,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: tokens.line,
  },
  clauseLabel: { fontSize: 9.5, fontWeight: "700", color: tokens.green, letterSpacing: 0.5, marginBottom: 4 },
  clauseBody: { fontSize: 13, color: tokens.ink, lineHeight: 19 },
  shareBtn: {
    height: 36,
    backgroundColor: tokens.ink,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  shareBtnText: { color: "#fff", fontSize: 12.5, fontWeight: "600" },
});
