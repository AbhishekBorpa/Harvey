import React, { useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { apiClient } from "@/lib/api-client";
import { tokens } from "@/lib/tokens";

interface ResearchResult {
  id: string;
  title: string;
  citation: string;
  jurisdiction: string;
  snippet: string;
  freshness: "current" | "stale";
}

export default function MobileResearchScreen() {
  const [query, setQuery] = useState("");
  const [jurisdiction, setJurisdiction] = useState("");
  const [results, setResults] = useState<ResearchResult[]>([]);
  const [warning, setWarning] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function runSearch() {
    if (query.trim().length < 2) return;
    setLoading(true);
    setWarning(null);
    try {
      const res = await apiClient.post<{
        results?: ResearchResult[];
        warnings?: Array<{ source_name: string; message: string }>;
      }>("/legal-research/search", {
        query: query.trim(),
        ...(jurisdiction.trim() ? { jurisdiction: jurisdiction.trim() } : {}),
      });
      setResults(res.results ?? []);
      if (res.warnings && res.warnings.length > 0) {
        setWarning(res.warnings.map((w) => `${w.source_name}: ${w.message}`).join("\n"));
      }
    } catch (err) {
      setWarning(err instanceof Error ? err.message : "Legal research search failed");
      setResults([]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Legal Research</Text>
        <TextInput
          style={styles.input}
          value={query}
          onChangeText={setQuery}
          placeholder="Search case law, statutes, or regulations"
          placeholderTextColor={tokens.faint}
        />
        <TextInput
          style={styles.input}
          value={jurisdiction}
          onChangeText={setJurisdiction}
          placeholder="Jurisdiction (optional, e.g. US-DE)"
          placeholderTextColor={tokens.faint}
        />
        <TouchableOpacity style={styles.btn} onPress={runSearch} disabled={loading}>
          {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.btnText}>Search</Text>}
        </TouchableOpacity>

        {warning && (
          <View style={styles.warnBox}>
            <Text style={styles.warnText}>{warning}</Text>
          </View>
        )}

        {results.map((r) => (
          <View key={r.id} style={styles.card}>
            <Text style={styles.cardTitle}>{r.title}</Text>
            <Text style={styles.cite}>
              {r.citation} · {r.jurisdiction} · {r.freshness}
            </Text>
            <Text style={styles.snippet}>{r.snippet}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: tokens.fill },
  container: { padding: 20, gap: 12 },
  title: { fontSize: 22, fontWeight: "600", color: tokens.ink },
  input: { borderWidth: 1, borderColor: tokens.line, borderRadius: 8, padding: 12, backgroundColor: "#FFFFFF", fontSize: 13.5, color: tokens.ink },
  btn: { backgroundColor: tokens.ink, borderRadius: 8, padding: 13, alignItems: "center" },
  btnText: { color: "#FFFFFF", fontWeight: "600", fontSize: 14 },
  warnBox: { borderWidth: 1, borderColor: tokens.amber, borderRadius: 8, padding: 12, backgroundColor: tokens.card },
  warnText: { color: tokens.amber, fontSize: 12.5 },
  card: { borderWidth: 1, borderColor: tokens.line, borderRadius: 10, padding: 14, backgroundColor: tokens.card, gap: 4 },
  cardTitle: { fontSize: 14, fontWeight: "600", color: tokens.ink },
  cite: { fontSize: 12, color: tokens.meta },
  snippet: { fontSize: 13, color: tokens.ink2, lineHeight: 18 },
});
