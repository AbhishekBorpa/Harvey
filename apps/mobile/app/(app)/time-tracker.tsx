import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  TextInput,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { tokens } from "@/lib/tokens";

interface TimeEntry {
  id: string;
  matterName: string;
  hours: number;
  activityCode: string;
  narrative: string;
  date: string;
}

export default function TimeTrackerScreen() {
  const [running, setRunning] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [narrative, setNarrative] = useState("");
  const [selectedMatter] = useState("Project Titan Acquisition");
  const [entries, setEntries] = useState<TimeEntry[]>([
    {
      id: "te-1",
      matterName: "Project Titan Acquisition",
      hours: 1.4,
      activityCode: "A103 - Document Review",
      narrative: "Review and analyze Section 4.2 Reps & Warranties; extract indemnity liability caps across clean draft v3.",
      date: "Today",
    },
    {
      id: "te-2",
      matterName: "Meridian Energy IP Litigation",
      hours: 2.1,
      activityCode: "A107 - Drafting Briefs",
      narrative: "Draft preliminary statement and factual background for summary judgment opposition memorandum.",
      date: "Today",
    },
    {
      id: "te-3",
      matterName: "Antitrust Compliance Audit",
      hours: 0.8,
      activityCode: "A105 - Legal Research",
      narrative: "Research second-request disclosure obligations under FTC rules with Harvey vector search.",
      date: "Yesterday",
    },
  ]);

  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (running) {
      interval = setInterval(() => {
        setSeconds((prev) => prev + 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [running]);

  const formatTimer = (totalSecs: number) => {
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    const hrs = Math.floor(mins / 60);
    const displayMins = mins % 60;
    return `${hrs.toString().padStart(2, "0")}:${displayMins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const getBilledUnits = (totalSecs: number) => {
    // 6-minute minimum increment (0.1 hr)
    const hrs = Math.max(0.1, Math.ceil((totalSecs / 3600) * 10) / 10);
    return hrs.toFixed(1);
  };

  const saveEntry = () => {
    if (!narrative.trim()) {
      Alert.alert("Narrative Required", "Please enter a time narrative for billing compliance.");
      return;
    }
    const billedHours = Number(getBilledUnits(seconds));
    const newEntry: TimeEntry = {
      id: `te-${Date.now()}`,
      matterName: selectedMatter,
      hours: billedHours,
      activityCode: "A103 - Document Review",
      narrative: narrative.trim(),
      date: "Today",
    };
    setEntries([newEntry, ...entries]);
    setRunning(false);
    setSeconds(0);
    setNarrative("");
    Alert.alert("Time Saved", `${billedHours} hrs ($${(billedHours * 850).toFixed(0)}) recorded to matter ledger.`);
  };

  const totalTodayHours = entries
    .filter((e) => e.date === "Today")
    .reduce((sum, e) => sum + e.hours, 0)
    .toFixed(1);

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Billable Time & Activity</Text>
        <View style={{ width: 44 }} />
      </View>

      <View style={styles.timerCard}>
        <Text style={styles.activeMatterTag}>{selectedMatter}</Text>
        <Text style={styles.timerDisplay}>{formatTimer(seconds)}</Text>
        <Text style={styles.billableUnitsText}>
          Equivalent to <Text style={{ fontWeight: "700", color: tokens.ink }}>{getBilledUnits(seconds)}</Text> billable units (0.1h increments)
        </Text>

        <View style={styles.timerActions}>
          <TouchableOpacity
            style={[styles.timerBtn, running ? styles.pauseBtn : styles.startBtn]}
            onPress={() => setRunning(!running)}
          >
            <Text style={styles.timerBtnText}>{running ? "⏸ Pause Timer" : "▶ Start Timer"}</Text>
          </TouchableOpacity>
        </View>

        <TextInput
          style={styles.narrativeInput}
          value={narrative}
          onChangeText={setNarrative}
          placeholder="Enter billing narrative or prompt Harvey for auto-summary…"
          placeholderTextColor={tokens.faint}
        />

        <TouchableOpacity style={styles.logBtn} onPress={saveEntry}>
          <Text style={styles.logBtnText}>Log Time to Aderant / 3E</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.summaryBar}>
        <Text style={styles.summaryLabel}>TODAY&apos;S BILLABLE TOTAL</Text>
        <Text style={styles.summaryHours}>{totalTodayHours} hrs / 8.0 target</Text>
      </View>

      <FlatList
        data={entries}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16, gap: 10 }}
        renderItem={({ item }) => (
          <View style={styles.entryCard}>
            <View style={styles.entryTop}>
              <Text style={styles.entryMatter}>{item.matterName}</Text>
              <View style={styles.hoursPill}>
                <Text style={styles.hoursText}>{item.hours} hrs</Text>
              </View>
            </View>
            <Text style={styles.activityCode}>{item.activityCode}</Text>
            <Text style={styles.entryNarrative}>{item.narrative}</Text>
          </View>
        )}
      />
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
  timerCard: {
    margin: 16,
    padding: 20,
    borderRadius: 12,
    backgroundColor: tokens.card,
    borderWidth: 1,
    borderColor: tokens.line,
    alignItems: "center",
  },
  activeMatterTag: { fontSize: 12, fontWeight: "600", color: tokens.blue, marginBottom: 8 },
  timerDisplay: { fontSize: 36, fontWeight: "700", color: tokens.ink, fontFamily: "monospace", marginBottom: 4 },
  billableUnitsText: { fontSize: 11.5, color: tokens.meta, marginBottom: 16 },
  timerActions: { flexDirection: "row", width: "100%", marginBottom: 12 },
  timerBtn: {
    flex: 1,
    height: 40,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  startBtn: { backgroundColor: tokens.ink },
  pauseBtn: { backgroundColor: tokens.amber },
  timerBtnText: { color: "#fff", fontSize: 13, fontWeight: "600" },
  narrativeInput: {
    width: "100%",
    height: 40,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: tokens.line,
    borderRadius: 6,
    paddingHorizontal: 10,
    fontSize: 12.5,
    color: tokens.ink,
    marginBottom: 10,
  },
  logBtn: {
    width: "100%",
    height: 38,
    borderRadius: 6,
    backgroundColor: tokens.fill,
    borderWidth: 1,
    borderColor: tokens.line,
    alignItems: "center",
    justifyContent: "center",
  },
  logBtnText: { fontSize: 12.5, fontWeight: "600", color: tokens.ink },
  summaryBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: tokens.fill,
    borderBottomWidth: 1,
    borderBottomColor: tokens.line,
  },
  summaryLabel: { fontSize: 10.5, fontWeight: "700", color: tokens.meta, letterSpacing: 0.5 },
  summaryHours: { fontSize: 12, fontWeight: "600", color: tokens.green },
  entryCard: {
    padding: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: "#fff",
  },
  entryTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 2 },
  entryMatter: { fontSize: 13, fontWeight: "600", color: tokens.ink },
  hoursPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: "#EAF3EE",
  },
  hoursText: { fontSize: 10.5, fontWeight: "700", color: tokens.green },
  activityCode: { fontSize: 11, color: tokens.meta, marginBottom: 6 },
  entryNarrative: { fontSize: 12, color: tokens.ink2, lineHeight: 16 },
});
