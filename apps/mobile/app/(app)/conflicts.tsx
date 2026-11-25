import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Share,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { tokens } from "@/lib/tokens";

interface ConflictMatch {
  entityName: string;
  relationship: string;
  matterName: string;
  leadPartner: string;
  activeStatus: string;
  riskLevel: "severe" | "moderate" | "cleared";
}

export default function ConflictsScreen() {
  const [query, setQuery] = useState("");
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<{
    status: "cleared" | "conflict_found" | "waiver_required";
    matches: ConflictMatch[];
  } | null>(null);

  const runCheck = () => {
    if (!query.trim()) return;
    setChecking(true);
    setTimeout(() => {
      setChecking(false);
      const isApollo = query.toLowerCase().includes("apollo") || query.toLowerCase().includes("titan");
      if (isApollo) {
        setResult({
          status: "conflict_found",
          matches: [
            {
              entityName: "Apollo Merger Sub LLC",
              relationship: "Direct Adverse / Target Subsidiary",
              matterName: "Project Titan Acquisition",
              leadPartner: "Sarah Jenkins, Partner",
              activeStatus: "Active Transaction",
              riskLevel: "severe",
            },
            {
              entityName: "Titan Global Asset Management",
              relationship: "Former Client Representation (2024)",
              matterName: "Antitrust Compliance Audit",
              leadPartner: "David Vance, Partner",
              activeStatus: "Closed",
              riskLevel: "moderate",
            },
          ],
        });
      } else {
        setResult({
          status: "cleared",
          matches: [],
        });
      }
    }, 600);
  };

  const exportReport = async () => {
    if (!result) return;
    await Share.share({
      title: "Conflict Clearance Report",
      message: `Conflict Check for "${query}": Status ${result.status.toUpperCase()}.\nMatches: ${result.matches.length} entities flagged across firm matters.`,
    }).catch(() => {});
  };

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Conflict of Interest Check</Text>
        <View style={{ width: 44 }} />
      </View>

      <View style={styles.subHeader}>
        <Text style={styles.subtitle}>
          Screen prospective clients & adverse parties against firm representations
        </Text>
      </View>

      <ScrollView style={styles.content} contentContainerStyle={{ padding: 16 }}>
        <Text style={styles.inputLabel}>PROSPECTIVE CLIENT OR ADVERSE PARTY</Text>
        <View style={styles.searchRow}>
          <TextInput
            style={styles.input}
            value={query}
            onChangeText={setQuery}
            placeholder="e.g. Apollo Merger Sub, Titan Holdings…"
            placeholderTextColor={tokens.faint}
            returnKeyType="search"
            onSubmitEditing={runCheck}
          />
          <TouchableOpacity
            style={[styles.checkBtn, !query.trim() && styles.checkBtnDisabled]}
            onPress={runCheck}
            disabled={!query.trim() || checking}
          >
            <Text style={styles.checkBtnText}>Check</Text>
          </TouchableOpacity>
        </View>

        {checking ? (
          <View style={styles.center}>
            <ActivityIndicator color={tokens.meta} />
            <Text style={styles.checkingText}>Screening corporate registries & matter ACLs…</Text>
          </View>
        ) : result ? (
          <View style={styles.resultBox}>
            <View
              style={[
                styles.statusBanner,
                result.status === "cleared" ? styles.bannerCleared : styles.bannerConflict,
              ]}
            >
              <Text style={styles.bannerIcon}>
                {result.status === "cleared" ? "✓" : "⚠️"}
              </Text>
              <View>
                <Text style={styles.bannerTitle}>
                  {result.status === "cleared"
                    ? "CONFLICT CLEARED"
                    : "POTENTIAL CONFLICT DETECTED"}
                </Text>
                <Text style={styles.bannerSub}>
                  {result.status === "cleared"
                    ? "No adverse relationships found across active or historical matters."
                    : `${result.matches.length} matching entity records require Partner Ethics Review.`}
                </Text>
              </View>
            </View>

            {result.matches.length > 0 && (
              <View style={styles.matchesList}>
                <Text style={styles.matchesHeader}>FLAGGED FIRM MATTERS & ENTITIES</Text>
                {result.matches.map((m, idx) => (
                  <View key={idx} style={styles.matchCard}>
                    <View style={styles.matchTop}>
                      <Text style={styles.matchEntity}>{m.entityName}</Text>
                      <View
                        style={[
                          styles.riskBadge,
                          m.riskLevel === "severe" ? styles.riskSevere : styles.riskModerate,
                        ]}
                      >
                        <Text style={styles.riskText}>{m.riskLevel.toUpperCase()}</Text>
                      </View>
                    </View>
                    <Text style={styles.relationshipText}>Role: {m.relationship}</Text>
                    <Text style={styles.matterText}>Matter: {m.matterName}</Text>
                    <Text style={styles.leadText}>Lead Counsel: {m.leadPartner}</Text>
                  </View>
                ))}
              </View>
            )}

            <TouchableOpacity style={styles.exportBtn} onPress={exportReport}>
              <Text style={styles.exportBtnText}>📄 Export Conflict Clearance Memorandum</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.infoCard}>
            <Text style={styles.infoTitle}>Mandatory Ethical Screening</Text>
            <Text style={styles.infoText}>
              Screens corporate parents, direct subsidiaries, adverse trial parties, and former representations across all firm offices to ensure compliance with ABA Model Rule 1.7.
            </Text>
          </View>
        )}
      </ScrollView>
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
  content: { flex: 1 },
  inputLabel: { fontSize: 10.5, fontWeight: "700", color: tokens.meta, letterSpacing: 0.8, marginBottom: 8 },
  searchRow: { flexDirection: "row", gap: 8, marginBottom: 20 },
  input: {
    flex: 1,
    height: 42,
    backgroundColor: tokens.fill,
    borderWidth: 1,
    borderColor: tokens.line,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 13.5,
    color: tokens.ink,
  },
  checkBtn: {
    height: 42,
    paddingHorizontal: 18,
    backgroundColor: tokens.ink,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  checkBtnDisabled: { opacity: 0.4 },
  checkBtnText: { color: "#fff", fontSize: 13, fontWeight: "600" },
  center: { padding: 32, alignItems: "center" },
  checkingText: { fontSize: 12.5, color: tokens.meta, marginTop: 10 },
  resultBox: { gap: 16 },
  statusBanner: {
    flexDirection: "row",
    padding: 16,
    borderRadius: 10,
    gap: 12,
    alignItems: "center",
  },
  bannerCleared: { backgroundColor: "#EAF3EE", borderWidth: 1, borderColor: "#C5E2D2" },
  bannerConflict: { backgroundColor: "#FDEAEA", borderWidth: 1, borderColor: "#F7C5C5" },
  bannerIcon: { fontSize: 24 },
  bannerTitle: { fontSize: 14, fontWeight: "700", color: tokens.ink },
  bannerSub: { fontSize: 12, color: tokens.ink2, marginTop: 2, maxWidth: 260 },
  matchesList: { gap: 10 },
  matchesHeader: { fontSize: 10.5, fontWeight: "700", color: tokens.meta, letterSpacing: 0.8 },
  matchCard: {
    padding: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: tokens.card,
  },
  matchTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  matchEntity: { fontSize: 14, fontWeight: "600", color: tokens.ink },
  riskBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  riskSevere: { backgroundColor: "#FDEAEA" },
  riskModerate: { backgroundColor: "#FBF2E3" },
  riskText: { fontSize: 9.5, fontWeight: "700", color: tokens.red },
  relationshipText: { fontSize: 12, color: tokens.ink2, marginBottom: 2 },
  matterText: { fontSize: 12, color: tokens.blue, fontWeight: "500", marginBottom: 2 },
  leadText: { fontSize: 11.5, color: tokens.meta },
  exportBtn: {
    height: 40,
    borderRadius: 8,
    backgroundColor: tokens.ink,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  exportBtnText: { color: "#fff", fontSize: 13, fontWeight: "600" },
  infoCard: {
    padding: 16,
    borderRadius: 10,
    backgroundColor: tokens.fill,
    borderWidth: 1,
    borderColor: tokens.line,
  },
  infoTitle: { fontSize: 13, fontWeight: "600", color: tokens.ink, marginBottom: 4 },
  infoText: { fontSize: 12, color: tokens.meta, lineHeight: 18 },
});
