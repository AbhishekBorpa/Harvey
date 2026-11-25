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

interface ReviewRow {
  documentName: string;
  documentId: string;
  cells: {
    columnName: string;
    value: string;
    citation?: { page: number; snippet: string };
    confidence: "high" | "medium" | "flagged";
  }[];
}

interface ReviewTableDetail {
  id: string;
  name: string;
  matterName: string;
  columns: string[];
  rows: ReviewRow[];
}

export default function TableDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [table, setTable] = useState<ReviewTableDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    apiClient
      .get<{ table?: ReviewTableDetail }>(`/review-tables/${id}`)
      .then((res) => {
        if (res?.table) {
          setTable(res.table);
        } else {
          setTable({
            id,
            name: "M&A Indemnification & Liability Matrix",
            matterName: "Project Titan Acquisition",
            columns: [
              "Indemnity Cap",
              "Survival Period",
              "Basket / Deductible",
              "Sandbagging Clause",
            ],
            rows: [
              {
                documentName: "Target Corp Merger Agreement v3.pdf",
                documentId: "doc-1",
                cells: [
                  {
                    columnName: "Indemnity Cap",
                    value: "15% of Enterprise Value ($45M)",
                    citation: { page: 34, snippet: "Section 8.2(a): Liability capped at 15%..." },
                    confidence: "high",
                  },
                  {
                    columnName: "Survival Period",
                    value: "18 Months (Fundamental: 6 Yrs)",
                    citation: { page: 36, snippet: "Representations survive for 18 calendar months..." },
                    confidence: "high",
                  },
                  {
                    columnName: "Basket / Deductible",
                    value: "$1.5M First Dollar Deductible",
                    citation: { page: 35, snippet: "No indemnification until damages aggregate $1,500,000..." },
                    confidence: "high",
                  },
                  {
                    columnName: "Sandbagging Clause",
                    value: "Pro-Sandbagging Expressly Allowed",
                    citation: { page: 38, snippet: "Buyer knowledge does not impair remedy rights..." },
                    confidence: "medium",
                  },
                ],
              },
              {
                documentName: "Ancillary Share Purchase Agreement.pdf",
                documentId: "doc-2",
                cells: [
                  {
                    columnName: "Indemnity Cap",
                    value: "10% Escrow Holdback Only",
                    citation: { page: 12, snippet: "Recourse solely limited to Escrow Deposit..." },
                    confidence: "high",
                  },
                  {
                    columnName: "Survival Period",
                    value: "12 Months Post-Closing",
                    citation: { page: 14, snippet: "Survival shall terminate at 1-year anniversary..." },
                    confidence: "high",
                  },
                  {
                    columnName: "Basket / Deductible",
                    value: "0.5% Tipping Basket ($1.5M)",
                    citation: { page: 13, snippet: "Threshold basket with full recovery once reached..." },
                    confidence: "medium",
                  },
                  {
                    columnName: "Sandbagging Clause",
                    value: "Silent / Governing State Law",
                    citation: { page: 19, snippet: "Delaware law controls absent express waiver..." },
                    confidence: "flagged",
                  },
                ],
              },
            ],
          });
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  const handleExport = async () => {
    if (!table) return;
    await Share.share({
      title: table.name,
      message: `Harvey Legal Review Table: ${table.name}\nMatter: ${table.matterName}\nRows: ${table.rows.length} documents indexed.`,
    }).catch(() => {});
  };

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {table?.name ?? "Review Table"}
        </Text>
        <TouchableOpacity style={styles.exportBtn} onPress={handleExport}>
          <Text style={styles.exportText}>Export</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={tokens.meta} />
        </View>
      ) : !table ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>Table not found or permission denied.</Text>
        </View>
      ) : (
        <ScrollView style={styles.container} contentContainerStyle={{ padding: 16 }}>
          <View style={styles.metaBox}>
            <Text style={styles.matterTag}>{table.matterName}</Text>
            <Text style={styles.tableName}>{table.name}</Text>
            <Text style={styles.tableNote}>
              Every extraction is grounded in document page anchors. Tap any cell to view the underlying citation snippet.
            </Text>
          </View>

          {table.rows.map((row, rIdx) => (
            <View key={rIdx} style={styles.documentCard}>
              <View style={styles.docHeader}>
                <Text style={styles.docName} numberOfLines={1}>
                  📄 {row.documentName}
                </Text>
                <TouchableOpacity
                  onPress={() =>
                    router.push({
                      pathname: "/(app)/document/[id]",
                      params: { id: row.documentId },
                    })
                  }
                >
                  <Text style={styles.viewDocLink}>Open File ›</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.cellsGrid}>
                {row.cells.map((cell, cIdx) => (
                  <View key={cIdx} style={styles.cellItem}>
                    <View style={styles.cellHeader}>
                      <Text style={styles.columnName}>{cell.columnName}</Text>
                      {cell.confidence === "flagged" && (
                        <View style={styles.flagBadge}>
                          <Text style={styles.flagText}>REVIEW</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.cellValue}>{cell.value}</Text>
                    {cell.citation && (
                      <View style={styles.citationBox}>
                        <Text style={styles.citationPage}>Page {cell.citation.page}</Text>
                        <Text style={styles.citationSnippet} numberOfLines={2}>
                          &quot;{cell.citation.snippet}&quot;
                        </Text>
                      </View>
                    )}
                  </View>
                ))}
              </View>
            </View>
          ))}
        </ScrollView>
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
    padding: 14,
    backgroundColor: tokens.fill,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: tokens.line,
    marginBottom: 16,
  },
  matterTag: { fontSize: 11.5, fontWeight: "600", color: tokens.blue, marginBottom: 2 },
  tableName: { fontSize: 16, fontWeight: "600", color: tokens.ink, marginBottom: 4 },
  tableNote: { fontSize: 11.5, color: tokens.meta, lineHeight: 16 },
  documentCard: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: tokens.card,
    marginBottom: 16,
    overflow: "hidden",
  },
  docHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: tokens.line,
    backgroundColor: "#fff",
  },
  docName: { fontSize: 13, fontWeight: "600", color: tokens.ink, maxWidth: "75%" },
  viewDocLink: { fontSize: 11.5, fontWeight: "600", color: tokens.blue },
  cellsGrid: { padding: 12, gap: 10 },
  cellItem: {
    padding: 10,
    backgroundColor: "#fff",
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.line,
  },
  cellHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: 2 },
  columnName: { fontSize: 10.5, fontWeight: "700", color: tokens.meta, letterSpacing: 0.5 },
  flagBadge: { paddingHorizontal: 5, paddingVertical: 1, backgroundColor: "#FBF2E3", borderRadius: 3 },
  flagText: { fontSize: 8.5, fontWeight: "700", color: tokens.amber },
  cellValue: { fontSize: 13, fontWeight: "500", color: tokens.ink, marginBottom: 6 },
  citationBox: {
    backgroundColor: tokens.fill,
    padding: 6,
    borderRadius: 4,
  },
  citationPage: { fontSize: 9.5, fontWeight: "700", color: tokens.green },
  citationSnippet: { fontSize: 11, color: tokens.ink2, fontStyle: "italic", marginTop: 1 },
});
