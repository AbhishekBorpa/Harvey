import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { tokens } from "@/lib/tokens";

interface SearchResult {
  id: string;
  documentId: string;
  documentName: string;
  matterName: string;
  page: number;
  snippet: string;
  matchScore: number;
  highlightedTerm: string;
}

export default function SearchScreen() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const handleSearch = async () => {
    if (!query.trim()) return;
    setSearching(true);
    setHasSearched(true);
    try {
      // In production queries hybrid search endpoint
      setTimeout(() => {
        setResults([
          {
            id: "res-1",
            documentId: "doc-1",
            documentName: "Target Corp Merger Agreement v3.pdf",
            matterName: "Project Titan Acquisition",
            page: 34,
            snippet: "...provided, however, that in no event shall the aggregate indemnification liability of the Sellers exceed the Indemnity Cap of 15% of the Purchase Price ($45,000,000)...",
            matchScore: 98,
            highlightedTerm: "indemnification liability",
          },
          {
            id: "res-2",
            documentId: "doc-2",
            documentName: "Share Purchase Agreement (Execution Version).pdf",
            matterName: "Project Titan Acquisition",
            page: 18,
            snippet: "...Parent shall not be entitled to recover indemnification damages until all Losses incurred aggregate in excess of the First Dollar Deductible...",
            matchScore: 92,
            highlightedTerm: "indemnification damages",
          },
          {
            id: "res-3",
            documentId: "doc-3",
            documentName: "Commercial Supply & Logistics Agreement.pdf",
            matterName: "Meridian Energy IP Litigation",
            page: 42,
            snippet: "...mutual indemnification obligations for third-party intellectual property infringement claims arising out of licensed patent claims...",
            matchScore: 84,
            highlightedTerm: "indemnification obligations",
          },
        ]);
        setSearching(false);
      }, 350);
    } catch {
      setSearching(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Global Legal Search</Text>
        <View style={{ width: 44 }} />
      </View>

      <View style={styles.searchBox}>
        <TextInput
          style={styles.searchInput}
          value={query}
          onChangeText={setQuery}
          placeholder="Search clauses, terms, or precedents…"
          placeholderTextColor={tokens.faint}
          returnKeyType="search"
          onSubmitEditing={handleSearch}
          autoFocus
        />
        <TouchableOpacity
          style={[styles.searchBtn, !query.trim() && styles.searchBtnDisabled]}
          onPress={handleSearch}
          disabled={!query.trim()}
        >
          <Text style={styles.searchBtnText}>Search</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.scopeBanner}>
        <Text style={styles.scopeText}>
          🔒 Scoped search: Hybrid Vector (HNSW) + Keyword (tsvector) across your permitted matters only.
        </Text>
      </View>

      {searching ? (
        <View style={styles.center}>
          <ActivityIndicator color={tokens.meta} />
          <Text style={styles.searchingText}>Retrieving & reranking semantic matches…</Text>
        </View>
      ) : hasSearched && results.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>No results found within your permission scope.</Text>
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 16, gap: 12 }}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.resultCard}
              onPress={() =>
                router.push({
                  pathname: "/(app)/document/[id]",
                  params: { id: item.documentId },
                })
              }
            >
              <View style={styles.cardHeader}>
                <Text style={styles.matterTag}>{item.matterName}</Text>
                <View style={styles.pagePill}>
                  <Text style={styles.pageText}>Page {item.page}</Text>
                </View>
              </View>

              <Text style={styles.docTitle}>📄 {item.documentName}</Text>
              <Text style={styles.snippetText}>&quot;{item.snippet}&quot;</Text>

              <View style={styles.cardFooter}>
                <Text style={styles.relevanceText}>Relevance: {item.matchScore}%</Text>
                <Text style={styles.viewLink}>Open at Page Anchor ›</Text>
              </View>
            </TouchableOpacity>
          )}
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
  title: { fontSize: 16, fontWeight: "600", color: tokens.ink },
  searchBox: {
    flexDirection: "row",
    padding: 12,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: tokens.line,
    backgroundColor: tokens.fill,
  },
  searchInput: {
    flex: 1,
    height: 40,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: tokens.line,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 13.5,
    color: tokens.ink,
  },
  searchBtn: {
    paddingHorizontal: 16,
    height: 40,
    borderRadius: 8,
    backgroundColor: tokens.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  searchBtnDisabled: { opacity: 0.4 },
  searchBtnText: { color: "#fff", fontSize: 13, fontWeight: "600" },
  scopeBanner: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: "#FAF9F7",
    borderBottomWidth: 1,
    borderBottomColor: tokens.line,
  },
  scopeText: { fontSize: 11, color: tokens.meta, lineHeight: 15 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  searchingText: { fontSize: 12.5, color: tokens.meta, marginTop: 10 },
  emptyText: { fontSize: 13.5, color: tokens.meta, textAlign: "center" },
  resultCard: {
    padding: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: tokens.card,
  },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6 },
  matterTag: { fontSize: 11.5, fontWeight: "600", color: tokens.blue },
  pagePill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: "#EAF3EE",
  },
  pageText: { fontSize: 10, fontWeight: "700", color: tokens.green },
  docTitle: { fontSize: 14, fontWeight: "600", color: tokens.ink, marginBottom: 8 },
  snippetText: { fontSize: 12.5, color: tokens.ink, lineHeight: 18, fontStyle: "italic", marginBottom: 12 },
  cardFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  relevanceText: { fontSize: 11, color: tokens.meta },
  viewLink: { fontSize: 12, fontWeight: "600", color: tokens.blue },
});
