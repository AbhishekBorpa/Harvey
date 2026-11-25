import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { tokens } from "@/lib/tokens";

export default function ClientIntakeScreen() {
  const [step, setStep] = useState(1);
  const [companyName, setCompanyName] = useState("");
  const [jurisdiction, setJurisdiction] = useState("Delaware, USA");
  const [matterDesc, setMatterDesc] = useState("");
  const [agreedToTerms, setAgreedToTerms] = useState(false);

  const nextStep = () => {
    if (step === 1 && !companyName.trim()) {
      Alert.alert("Validation", "Please enter the corporate entity legal name.");
      return;
    }
    if (step === 2 && !matterDesc.trim()) {
      Alert.alert("Validation", "Please describe the matter or transaction.");
      return;
    }
    if (step === 3 && !agreedToTerms) {
      Alert.alert("Engagement Terms", "Please confirm acceptance of the engagement letter.");
      return;
    }
    if (step < 3) {
      setStep(step + 1);
    } else {
      Alert.alert(
        "Onboarding Complete",
        `Engagement agreement executed for ${companyName}. Dedicated client space created.`,
        [
          {
            text: "Open Client Portal",
            onPress: () => router.push("/(app)/client-portal"),
          },
        ],
      );
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Client Onboarding & Intake</Text>
        <View style={{ width: 44 }} />
      </View>

      <View style={styles.stepProgress}>
        <View style={styles.stepIndicators}>
          {[1, 2, 3].map((s) => (
            <View key={s} style={[styles.stepDot, step >= s && styles.stepDotActive]}>
              <Text style={[styles.stepNum, step >= s && styles.stepNumActive]}>{s}</Text>
            </View>
          ))}
        </View>
        <Text style={styles.stepTitle}>
          {step === 1
            ? "1. Corporate Entity & Parties"
            : step === 2
            ? "2. Representation Scope"
            : "3. Engagement Letter & Retainer"}
        </Text>
      </View>

      <ScrollView style={styles.content} contentContainerStyle={{ padding: 20 }}>
        {step === 1 ? (
          <View style={styles.formSection}>
            <Text style={styles.inputLabel}>LEGAL COMPANY NAME</Text>
            <TextInput
              style={styles.input}
              value={companyName}
              onChangeText={setCompanyName}
              placeholder="e.g. Acme Corporation, Inc."
              placeholderTextColor={tokens.faint}
            />

            <Text style={styles.inputLabel}>STATE / JURISDICTION OF INCORPORATION</Text>
            <TextInput
              style={styles.input}
              value={jurisdiction}
              onChangeText={setJurisdiction}
              placeholder="e.g. Delaware, USA"
              placeholderTextColor={tokens.faint}
            />

            <View style={styles.noticeBox}>
              <Text style={styles.noticeText}>
                Automated conflict checks against firm records run concurrently on party registration.
              </Text>
            </View>
          </View>
        ) : step === 2 ? (
          <View style={styles.formSection}>
            <Text style={styles.inputLabel}>MATTER NATURE & OBJECTIVES</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={matterDesc}
              onChangeText={setMatterDesc}
              placeholder="Describe transaction size, expected milestones, or litigation posture…"
              placeholderTextColor={tokens.faint}
              multiline
            />

            <Text style={styles.inputLabel}>PRACTICE AREA</Text>
            <View style={styles.practiceRow}>
              {["Corporate / M&A", "IP Licensing", "Regulatory / FTC", "Commercial Litigation"].map(
                (p, idx) => (
                  <View key={idx} style={styles.practiceBadge}>
                    <Text style={styles.practiceText}>{p}</Text>
                  </View>
                ),
              )}
            </View>
          </View>
        ) : (
          <View style={styles.formSection}>
            <Text style={styles.agreementTitle}>ENGAGEMENT TERMS & CONDITIONS</Text>
            <View style={styles.termsBox}>
              <Text style={styles.termsText}>
                1. Scope of Representation: Harvey Law LLP agrees to represent Client in connection with the corporate matter described in Section 2.{"\n\n"}
                2. Fee Arrangement: Standard hourly partner rates ($850/hr), associate rates ($550/hr), billed in 0.1 hour increments. Initial retainer deposit of $50,000.00 held in client trust account.{"\n\n"}
                3. Confidentiality: Work product and communications protected by attorney-client privilege.
              </Text>
            </View>

            <TouchableOpacity
              style={styles.checkRow}
              onPress={() => setAgreedToTerms(!agreedToTerms)}
            >
              <View style={[styles.checkbox, agreedToTerms && styles.checkboxActive]}>
                {agreedToTerms && <Text style={styles.checkMark}>✓</Text>}
              </View>
              <Text style={styles.checkLabel}>
                I am authorized to bind the entity and execute this engagement agreement.
              </Text>
            </TouchableOpacity>
          </View>
        )}

        <TouchableOpacity style={styles.submitBtn} onPress={nextStep}>
          <Text style={styles.submitBtnText}>
            {step < 3 ? "Continue to Next Step ›" : "Execute Agreement & Open Portal"}
          </Text>
        </TouchableOpacity>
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
  stepProgress: {
    padding: 16,
    backgroundColor: tokens.fill,
    borderBottomWidth: 1,
    borderBottomColor: tokens.line,
    alignItems: "center",
  },
  stepIndicators: { flexDirection: "row", gap: 20, marginBottom: 8 },
  stepDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#fff",
    borderWidth: 1.5,
    borderColor: tokens.line,
    alignItems: "center",
    justifyContent: "center",
  },
  stepDotActive: { backgroundColor: tokens.ink, borderColor: tokens.ink },
  stepNum: { fontSize: 12, fontWeight: "700", color: tokens.meta },
  stepNumActive: { color: "#fff" },
  stepTitle: { fontSize: 13, fontWeight: "600", color: tokens.ink },
  content: { flex: 1 },
  formSection: { gap: 8, marginBottom: 20 },
  inputLabel: { fontSize: 10.5, fontWeight: "700", color: tokens.meta, letterSpacing: 0.8, marginTop: 10 },
  input: {
    height: 42,
    backgroundColor: tokens.fill,
    borderWidth: 1,
    borderColor: tokens.line,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 13.5,
    color: tokens.ink,
  },
  textArea: { height: 100, paddingTop: 10 },
  noticeBox: {
    marginTop: 16,
    padding: 12,
    borderRadius: 8,
    backgroundColor: "#FAF9F7",
    borderWidth: 1,
    borderColor: tokens.line,
  },
  noticeText: { fontSize: 11.5, color: tokens.meta, lineHeight: 16 },
  practiceRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  practiceBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: tokens.fill,
    borderWidth: 1,
    borderColor: tokens.line,
  },
  practiceText: { fontSize: 12, color: tokens.ink2, fontWeight: "500" },
  agreementTitle: { fontSize: 11, fontWeight: "700", color: tokens.meta, letterSpacing: 0.8 },
  termsBox: {
    padding: 14,
    borderRadius: 8,
    backgroundColor: tokens.fill,
    borderWidth: 1,
    borderColor: tokens.line,
    maxHeight: 180,
  },
  termsText: { fontSize: 12, color: tokens.ink, lineHeight: 17 },
  checkRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 14 },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: tokens.line,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
  },
  checkboxActive: { backgroundColor: tokens.ink, borderColor: tokens.ink },
  checkMark: { color: "#fff", fontSize: 12, fontWeight: "700" },
  checkLabel: { flex: 1, fontSize: 12, color: tokens.ink2, lineHeight: 16 },
  submitBtn: {
    height: 44,
    backgroundColor: tokens.ink,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
    marginBottom: 40,
  },
  submitBtnText: { color: "#fff", fontSize: 13.5, fontWeight: "600" },
});
