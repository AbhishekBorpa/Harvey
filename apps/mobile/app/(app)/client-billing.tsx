import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { tokens } from "@/lib/tokens";
import { useSession } from "@/lib/session";

interface InvoiceItem {
  id: string;
  invoiceNumber: string;
  matterName: string;
  period: string;
  amountUsd: string;
  status: "paid" | "outstanding" | "in_review";
  dueDate: string;
}

export default function ClientBillingScreen() {
  const { user } = useSession();
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // In production queries billing / invoices
    setInvoices([
      {
        id: "inv-2026-004",
        invoiceNumber: "INV-2026-004",
        matterName: "Acme Corp — Series D Financing",
        period: "October 1 - October 31, 2026",
        amountUsd: "$38,450.00",
        status: "outstanding",
        dueDate: "Nov 30, 2026",
      },
      {
        id: "inv-2026-003",
        invoiceNumber: "INV-2026-003",
        matterName: "Acme Corp — Series D Financing",
        period: "September 1 - September 30, 2026",
        amountUsd: "$42,100.00",
        status: "paid",
        dueDate: "Oct 31, 2026",
      },
      {
        id: "inv-2026-002",
        invoiceNumber: "INV-2026-002",
        matterName: "Patent Licensing & Joint Venture",
        period: "August 1 - August 31, 2026",
        amountUsd: "$16,800.00",
        status: "paid",
        dueDate: "Sep 30, 2026",
      },
    ]);
    setLoading(false);
  }, []);

  const downloadInvoice = (inv: InvoiceItem) => {
    Alert.alert(
      "Invoice Deliverable",
      `Invoice ${inv.invoiceNumber} (${inv.amountUsd}) sent to your billing contact email.`,
    );
  };

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>
          {user?.role === "client" ? "Billing & Invoices" : "Client Accounts & Invoices"}
        </Text>
        <View style={{ width: 44 }} />
      </View>

      <View style={styles.subHeader}>
        <Text style={styles.subtitle}>
          Retainer balance, legal fee statements & itemized disbursements
        </Text>
      </View>

      <View style={styles.retainerCard}>
        <View>
          <Text style={styles.retainerLabel}>ACTIVE RETAINER BALANCE</Text>
          <Text style={styles.retainerVal}>$75,000.00</Text>
        </View>
        <View style={styles.feeCapBox}>
          <Text style={styles.feeCapLabel}>Total Billed YTD</Text>
          <Text style={styles.feeCapVal}>$97,350.00</Text>
        </View>
      </View>

      <Text style={styles.sectionHeader}>ITEMIZED STATEMENTS ({invoices.length})</Text>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={tokens.meta} />
        </View>
      ) : (
        <FlatList
          data={invoices}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 16, gap: 12 }}
          renderItem={({ item }) => (
            <View style={styles.invoiceCard}>
              <View style={styles.invTop}>
                <Text style={styles.invNumber}>{item.invoiceNumber}</Text>
                <View
                  style={[
                    styles.statusBadge,
                    item.status === "paid" ? styles.statusPaid : styles.statusOutstanding,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusText,
                      item.status === "paid" ? { color: tokens.green } : { color: tokens.amber },
                    ]}
                  >
                    {item.status.toUpperCase()}
                  </Text>
                </View>
              </View>

              <Text style={styles.invMatter}>{item.matterName}</Text>
              <Text style={styles.invPeriod}>{item.period}</Text>

              <View style={styles.invBottom}>
                <View>
                  <Text style={styles.dueLabel}>Due: {item.dueDate}</Text>
                  <Text style={styles.invAmount}>{item.amountUsd}</Text>
                </View>
                <TouchableOpacity
                  style={styles.downloadBtn}
                  onPress={() => downloadInvoice(item)}
                >
                  <Text style={styles.downloadBtnText}>Download PDF</Text>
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
  subHeader: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: tokens.fill,
    borderBottomWidth: 1,
    borderBottomColor: tokens.line,
  },
  subtitle: { fontSize: 12, color: tokens.meta },
  retainerCard: {
    margin: 16,
    padding: 16,
    borderRadius: 10,
    backgroundColor: tokens.card,
    borderWidth: 1,
    borderColor: tokens.line,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  retainerLabel: { fontSize: 9.5, fontWeight: "700", color: tokens.meta, letterSpacing: 0.5 },
  retainerVal: { fontSize: 24, fontWeight: "700", color: tokens.ink, marginTop: 4 },
  feeCapBox: { alignItems: "flex-end" },
  feeCapLabel: { fontSize: 11, color: tokens.meta },
  feeCapVal: { fontSize: 14, fontWeight: "600", color: tokens.ink2, marginTop: 2 },
  sectionHeader: {
    paddingHorizontal: 16,
    fontSize: 10.5,
    fontWeight: "700",
    color: tokens.meta,
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  invoiceCard: {
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: "#fff",
  },
  invTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  invNumber: { fontSize: 13, fontWeight: "700", color: tokens.ink },
  statusBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  statusPaid: { backgroundColor: "#EAF3EE" },
  statusOutstanding: { backgroundColor: "#FBF2E3" },
  statusText: { fontSize: 9.5, fontWeight: "700" },
  invMatter: { fontSize: 14, fontWeight: "600", color: tokens.ink, marginBottom: 2 },
  invPeriod: { fontSize: 11.5, color: tokens.meta, marginBottom: 12 },
  invBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    borderTopWidth: 1,
    borderColor: tokens.line,
    paddingTop: 10,
  },
  dueLabel: { fontSize: 11, color: tokens.faint },
  invAmount: { fontSize: 18, fontWeight: "700", color: tokens.ink, marginTop: 2 },
  downloadBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: tokens.fill,
  },
  downloadBtnText: { fontSize: 11.5, fontWeight: "600", color: tokens.ink },
});
