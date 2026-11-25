import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import { tokens } from "@/lib/tokens";
import { apiClient } from "@/lib/api-client";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
}

interface ThreadDetail {
  id: string;
  title: string;
  messages: Message[];
}

export default function ThreadDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [thread, setThread] = useState<ThreadDetail | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!id) return;
    apiClient
      .get(`/threads/${id}`)
      .then((res) => {
        setThread(res);
        setMessages(res.messages ?? []);
      })
      .catch(() => {
        setThread(null);
      })
      .finally(() => setLoading(false));
  }, [id]);

  const send = async () => {
    const text = input.trim();
    if (!text || sending || !id) return;
    setInput("");

    const userMsg: Message = { id: crypto.randomUUID(), role: "user", content: text };
    setMessages((prev) => [...prev, userMsg]);
    setSending(true);

    try {
      const res = await apiClient.post(`/threads/${id}/messages`, { content: text });
      const assistantMsg: Message = {
        id: res.id ?? crypto.randomUUID(),
        role: "assistant",
        content: res.content ?? "",
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: "Failed to send message. Please retry.",
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {thread?.title || "Thread"}
        </Text>
        <View style={{ width: 44 }} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={tokens.meta} />
        </View>
      ) : (
        <ScrollView
          style={styles.messages}
          contentContainerStyle={{ padding: 16, gap: 12 }}
        >
          {messages.map((m) => (
            <View
              key={m.id}
              style={[
                styles.bubble,
                m.role === "user" ? styles.bubbleUser : styles.bubbleAssistant,
              ]}
            >
              <Text
                style={[
                  styles.bubbleText,
                  m.role === "user" && styles.bubbleTextUser,
                ]}
              >
                {m.content}
              </Text>
            </View>
          ))}
          {sending && (
            <View style={styles.bubbleAssistant}>
              <ActivityIndicator size="small" color={tokens.meta} />
            </View>
          )}
        </ScrollView>
      )}

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.composer}>
          <TextInput
            style={styles.composerInput}
            value={input}
            onChangeText={setInput}
            placeholder="Type your message…"
            placeholderTextColor={tokens.faint}
            multiline
            returnKeyType="send"
            onSubmitEditing={send}
          />
          <TouchableOpacity
            style={[
              styles.sendBtn,
              (!input.trim() || sending) && styles.sendBtnDisabled,
            ]}
            onPress={send}
            disabled={!input.trim() || sending}
          >
            <Text style={styles.sendBtnText}>↑</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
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
  headerTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: tokens.ink,
    maxWidth: "60%",
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  messages: { flex: 1 },
  bubble: { borderRadius: 10, padding: 12, maxWidth: "85%" },
  bubbleUser: { backgroundColor: tokens.ink, alignSelf: "flex-end" },
  bubbleAssistant: {
    backgroundColor: tokens.fill,
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: tokens.line,
  },
  bubbleText: { fontSize: 13.5, color: tokens.ink, lineHeight: 20 },
  bubbleTextUser: { color: "#fff" },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    padding: 12,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: tokens.line,
    backgroundColor: "#fff",
  },
  composerInput: {
    flex: 1,
    minHeight: 40,
    maxHeight: 120,
    backgroundColor: tokens.fill,
    borderWidth: 1,
    borderColor: tokens.line,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: tokens.ink,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 6,
    backgroundColor: tokens.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnDisabled: { opacity: 0.3 },
  sendBtnText: { color: "#fff", fontSize: 18, fontWeight: "600" },
});
