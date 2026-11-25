import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { tokens } from "@/lib/tokens";

export default function VoiceBriefingScreen() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<"1x" | "1.5x" | "2x">("1x");
  const [mode, setMode] = useState<"briefing" | "dictate">("briefing");
  const [isRecording, setIsRecording] = useState(false);
  const [dictatedText, setDictatedText] = useState("");

  const toggleSpeed = () => {
    setSpeed(speed === "1x" ? "1.5x" : speed === "1.5x" ? "2x" : "1x");
  };

  const toggleRecording = () => {
    if (!isRecording) {
      setIsRecording(true);
      setTimeout(() => {
        setDictatedText(
          "Dictated memo regarding Section 8.2 indemnification holdback. In our next negotiation with buyer's counsel, confirm that the 15% cap applies strictly to general representations and carve out fundamental representations on capitalization and tax.",
        );
        setIsRecording(false);
      }, 3000);
    } else {
      setIsRecording(false);
    }
  };

  const sendToAssistant = () => {
    if (!dictatedText) return;
    router.push({
      pathname: "/(app)/assistant",
    });
  };

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Audio & Voice Intelligence</Text>
        <View style={{ width: 44 }} />
      </View>

      <View style={styles.modeTabs}>
        <TouchableOpacity
          style={[styles.modeTab, mode === "briefing" && styles.modeTabActive]}
          onPress={() => setMode("briefing")}
        >
          <Text style={[styles.modeTabText, mode === "briefing" && styles.modeTabTextActive]}>
            🎧 Daily Audio Briefing
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.modeTab, mode === "dictate" && styles.modeTabActive]}
          onPress={() => setMode("dictate")}
        >
          <Text style={[styles.modeTabText, mode === "dictate" && styles.modeTabTextActive]}>
            🎙️ Voice Memo Dictation
          </Text>
        </TouchableOpacity>
      </View>

      {mode === "briefing" ? (
        <ScrollView style={styles.container} contentContainerStyle={{ padding: 16 }}>
          <View style={styles.playerCard}>
            <Text style={styles.briefCategory}>EXECUTIVE MORNING BRIEFING</Text>
            <Text style={styles.briefTitle}>Project Titan & Meridian Energy Digest</Text>
            <Text style={styles.briefDuration}>Duration: 4 min 20 sec · Generated at 07:30 UTC</Text>

            {/* Simulated Audio Waveform Bar */}
            <View style={styles.waveformRow}>
              {[12, 28, 42, 60, 48, 30, 72, 85, 40, 20, 55, 65, 30, 45, 80, 50, 24, 15].map((h, i) => (
                <View
                  key={i}
                  style={[
                    styles.waveBar,
                    { height: h / 2 },
                    isPlaying && i % 2 === 0 ? styles.waveBarActive : null,
                  ]}
                />
              ))}
            </View>

            <View style={styles.controlsRow}>
              <TouchableOpacity style={styles.speedBtn} onPress={toggleSpeed}>
                <Text style={styles.speedText}>{speed}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.playBtn}
                onPress={() => setIsPlaying(!isPlaying)}
              >
                <Text style={styles.playBtnText}>{isPlaying ? "❚❚" : "▶"}</Text>
              </TouchableOpacity>

              <View style={{ width: 40 }} />
            </View>
          </View>

          <Text style={styles.transcriptHeader}>AUDIO TRANSCRIPT (CITED)</Text>
          <View style={styles.transcriptBox}>
            <Text style={styles.transcriptParagraph}>
              <Text style={{ fontWeight: "700" }}>00:15</Text> — Good morning. Across your active matters today, one critical deadline is in focus. In the Meridian Energy litigation, the Summary Judgment opposition brief is due in three calendar days. David Vance completed the initial factual section yesterday evening.
            </Text>
            <Text style={styles.transcriptParagraph}>
              <Text style={{ fontWeight: "700" }}>01:40</Text> — In Project Titan, corporate client GC Alex Chen reviewed the revised Series D term sheet and approved the 15% indemnification cap, leaving Section 4.2 ready for execution circulation.
            </Text>
          </View>
        </ScrollView>
      ) : (
        <ScrollView style={styles.container} contentContainerStyle={{ padding: 20 }}>
          <View style={styles.dictateCard}>
            <TouchableOpacity
              style={[styles.micBtn, isRecording && styles.micBtnRecording]}
              onPress={toggleRecording}
            >
              <Text style={styles.micIcon}>{isRecording ? "⏹" : "🎙️"}</Text>
            </TouchableOpacity>

            <Text style={styles.micStatus}>
              {isRecording ? "Listening & transcribing with legal ontology…" : "Tap microphone to begin speaking"}
            </Text>
            <Text style={styles.micSub}>
              Dictate case updates, client memo outlines, or research instructions
            </Text>
          </View>

          {isRecording ? (
            <View style={styles.center}>
              <ActivityIndicator color={tokens.ink} />
            </View>
          ) : dictatedText ? (
            <View style={styles.transcribedBox}>
              <Text style={styles.transcribedLabel}>TRANSCRIBED MEMO</Text>
              <Text style={styles.transcribedBody}>{dictatedText}</Text>

              <TouchableOpacity style={styles.actionBtn} onPress={sendToAssistant}>
                <Text style={styles.actionBtnText}>✦ Open in Harvey Assistant</Text>
              </TouchableOpacity>
            </View>
          ) : null}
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
  title: { fontSize: 15, fontWeight: "600", color: tokens.ink },
  modeTabs: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: tokens.line,
    backgroundColor: tokens.fill,
  },
  modeTab: { flex: 1, paddingVertical: 10, alignItems: "center" },
  modeTabActive: { borderBottomWidth: 2, borderBottomColor: tokens.ink, backgroundColor: "#fff" },
  modeTabText: { fontSize: 12, fontWeight: "500", color: tokens.meta },
  modeTabTextActive: { color: tokens.ink, fontWeight: "600" },
  container: { flex: 1 },
  playerCard: {
    padding: 20,
    borderRadius: 12,
    backgroundColor: tokens.card,
    borderWidth: 1,
    borderColor: tokens.line,
    alignItems: "center",
    marginBottom: 20,
  },
  briefCategory: { fontSize: 9.5, fontWeight: "700", color: tokens.meta, letterSpacing: 0.8, marginBottom: 4 },
  briefTitle: { fontSize: 16, fontWeight: "600", color: tokens.ink, textAlign: "center", marginBottom: 4 },
  briefDuration: { fontSize: 11.5, color: tokens.faint, marginBottom: 16 },
  waveformRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    height: 40,
    marginBottom: 16,
  },
  waveBar: {
    width: 6,
    backgroundColor: tokens.line,
    borderRadius: 3,
  },
  waveBarActive: { backgroundColor: tokens.blue },
  controlsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    paddingHorizontal: 20,
  },
  speedBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 4,
    backgroundColor: tokens.fill,
    borderWidth: 1,
    borderColor: tokens.line,
  },
  speedText: { fontSize: 11.5, fontWeight: "700", color: tokens.ink2 },
  playBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: tokens.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  playBtnText: { color: "#fff", fontSize: 18, marginLeft: 2 },
  transcriptHeader: { fontSize: 10.5, fontWeight: "700", color: tokens.meta, letterSpacing: 0.8, marginBottom: 8 },
  transcriptBox: {
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: tokens.fill,
    gap: 12,
  },
  transcriptParagraph: { fontSize: 13, color: tokens.ink, lineHeight: 19 },
  dictateCard: {
    alignItems: "center",
    padding: 32,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: tokens.card,
    marginBottom: 20,
  },
  micBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: tokens.ink,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  micBtnRecording: { backgroundColor: tokens.red },
  micIcon: { fontSize: 32 },
  micStatus: { fontSize: 14, fontWeight: "600", color: tokens.ink, marginBottom: 4 },
  micSub: { fontSize: 12, color: tokens.meta, textAlign: "center" },
  center: { padding: 24, alignItems: "center" },
  transcribedBox: {
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: "#fff",
  },
  transcribedLabel: { fontSize: 10, fontWeight: "700", color: tokens.meta, letterSpacing: 0.8, marginBottom: 6 },
  transcribedBody: { fontSize: 13.5, color: tokens.ink, lineHeight: 20, marginBottom: 14 },
  actionBtn: {
    height: 38,
    backgroundColor: tokens.ink,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  actionBtnText: { color: "#fff", fontSize: 12.5, fontWeight: "600" },
});
