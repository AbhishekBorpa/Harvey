import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput,
  Alert,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { tokens } from "@/lib/tokens";

const MATTERS = [
  { id: "mat-1", name: "Project Titan Acquisition (Acme Corp)" },
  { id: "mat-2", name: "Meridian Energy IP Litigation" },
  { id: "mat-3", name: "Alpha BioTech Cross-Border License" },
  { id: "mat-4", name: "General Corporate Advisory" },
];

const CLASSIFICATIONS = [
  { id: "standard", label: "Standard Work Product", badge: "STANDARD" },
  { id: "privileged", label: "Attorney-Client Privileged", badge: "PRIVILEGED" },
  { id: "outside_eyes", label: "Outside Counsel Eyes Only", badge: "RESTRICTED" },
];

export default function UploadScreen() {
  const [selectedMatter, setSelectedMatter] = useState(MATTERS[0].id);
  const [selectedClassification, setSelectedClassification] = useState(CLASSIFICATIONS[1].id);
  const [fileName, setFileName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadStage, setUploadStage] = useState<string>("");

  const handleUpload = async () => {
    if (!fileName.trim()) {
      Alert.alert("File Required", "Please enter a document title or upload a file.");
      return;
    }
    setUploading(true);
    setUploadStage("Uploading to S3 object store…");

    setTimeout(() => {
      setUploadStage("Running BullMQ OCR extraction…");
      setTimeout(() => {
        setUploadStage("Splitting chunks & computing pgvector embeddings…");
        setTimeout(() => {
          setUploading(false);
          Alert.alert(
            "Ingestion Complete",
            `"${fileName}" has been ingested, chunked with page numbers, and indexed with verified permissions.`,
            [
              {
                text: "View Matter",
                onPress: () =>
                  router.push({
                    pathname: "/(app)/matter/[id]",
                    params: { id: selectedMatter },
                  }),
              },
            ],
          );
        }, 800);
      }, 800);
    }, 800);
  };

  const simulateDocPicker = () => {
    setFileName("Executed_Merger_Agreement_Final_Signed.pdf");
  };

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Upload & Ingest Document</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView style={styles.content} contentContainerStyle={{ padding: 20 }}>
        {/* File Picker Box */}
        <TouchableOpacity style={styles.dropZone} onPress={simulateDocPicker}>
          <Text style={styles.dropZoneIcon}>📁</Text>
          <Text style={styles.dropZoneTitle}>
            {fileName ? fileName : "Tap to Select Document from Device"}
          </Text>
          <Text style={styles.dropZoneSub}>Supports PDF, DOCX, TIFF up to 250MB</Text>
        </TouchableOpacity>

        <Text style={styles.sectionLabel}>DOCUMENT TITLE</Text>
        <TextInput
          style={styles.input}
          value={fileName}
          onChangeText={setFileName}
          placeholder="e.g. Closing Certificate & Disclosure.pdf"
          placeholderTextColor={tokens.faint}
        />

        <Text style={styles.sectionLabel}>ASSIGN TO MATTER</Text>
        <View style={styles.pickerBox}>
          {MATTERS.map((m) => (
            <TouchableOpacity
              key={m.id}
              style={[styles.pickerItem, selectedMatter === m.id && styles.pickerItemActive]}
              onPress={() => setSelectedMatter(m.id)}
            >
              <Text
                style={[styles.pickerText, selectedMatter === m.id && styles.pickerTextActive]}
              >
                {m.name}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.sectionLabel}>CONFIDENTIALITY CLASSIFICATION</Text>
        <View style={styles.pickerBox}>
          {CLASSIFICATIONS.map((c) => (
            <TouchableOpacity
              key={c.id}
              style={[
                styles.pickerItem,
                selectedClassification === c.id && styles.pickerItemActive,
              ]}
              onPress={() => setSelectedClassification(c.id)}
            >
              <View style={styles.classRow}>
                <Text
                  style={[
                    styles.pickerText,
                    selectedClassification === c.id && styles.pickerTextActive,
                  ]}
                >
                  {c.label}
                </Text>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{c.badge}</Text>
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {uploading ? (
          <View style={styles.progressCard}>
            <ActivityIndicator color={tokens.ink} style={{ marginBottom: 10 }} />
            <Text style={styles.progressText}>{uploadStage}</Text>
          </View>
        ) : (
          <TouchableOpacity style={styles.uploadBtn} onPress={handleUpload}>
            <Text style={styles.uploadBtnText}>Ingest & Index Document</Text>
          </TouchableOpacity>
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
  content: { flex: 1 },
  dropZone: {
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: tokens.line,
    borderRadius: 12,
    backgroundColor: tokens.fill,
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  dropZoneIcon: { fontSize: 36, marginBottom: 8 },
  dropZoneTitle: { fontSize: 14, fontWeight: "600", color: tokens.ink, textAlign: "center" },
  dropZoneSub: { fontSize: 11.5, color: tokens.meta, marginTop: 4 },
  sectionLabel: { fontSize: 10.5, fontWeight: "700", color: tokens.meta, letterSpacing: 0.8, marginBottom: 8 },
  input: {
    height: 42,
    backgroundColor: tokens.fill,
    borderWidth: 1,
    borderColor: tokens.line,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 13.5,
    color: tokens.ink,
    marginBottom: 20,
  },
  pickerBox: {
    borderWidth: 1,
    borderColor: tokens.line,
    borderRadius: 8,
    backgroundColor: tokens.card,
    overflow: "hidden",
    marginBottom: 20,
  },
  pickerItem: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: tokens.line,
  },
  pickerItemActive: { backgroundColor: "#fff" },
  pickerText: { fontSize: 13, color: tokens.ink2 },
  pickerTextActive: { fontWeight: "600", color: tokens.ink },
  classRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: tokens.fill,
  },
  badgeText: { fontSize: 9.5, fontWeight: "700", color: tokens.meta },
  uploadBtn: {
    height: 44,
    borderRadius: 8,
    backgroundColor: tokens.ink,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
    marginBottom: 40,
  },
  uploadBtnText: { color: "#fff", fontSize: 14, fontWeight: "600" },
  progressCard: {
    padding: 20,
    borderRadius: 8,
    backgroundColor: tokens.fill,
    alignItems: "center",
    marginTop: 10,
    borderWidth: 1,
    borderColor: tokens.line,
  },
  progressText: { fontSize: 12.5, color: tokens.ink, fontWeight: "500" },
});
