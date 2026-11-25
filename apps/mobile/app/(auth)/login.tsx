import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { router } from "expo-router";
import { saveSession, type UserProfile, type UserRole } from "@/lib/session";
import { tokens } from "@/lib/tokens";
import { apiClient } from "@/lib/api-client";

const DEMO_PERSONAS: { role: UserRole; title: string; email: string; desc: string }[] = [
  {
    role: "owner",
    title: "Firm Owner",
    email: "owner@harvey-law.com",
    desc: "Executive posture, firm analytics, high-level approvals & vault",
  },
  {
    role: "admin",
    title: "Firm Admin",
    email: "admin@harvey-law.com",
    desc: "User management, group permissions, connector health & audit log",
  },
  {
    role: "member",
    title: "Firm Member",
    email: "member@harvey-law.com",
    desc: "Full legal workspace: matters, AI assistant, threads & workflows",
  },
  {
    role: "client",
    title: "Corporate Client",
    email: "client@enterprise-corp.com",
    desc: "Restricted portal: shared matter status, documents & approvals",
  },
];

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const performLogin = async (targetEmail: string) => {
    if (!targetEmail.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.post<{ sessionId: string }>("/auth/session", {
        email: targetEmail.trim().toLowerCase(),
      });
      // Fetch user profile immediately
      let profile: UserProfile | undefined = undefined;
      try {
        profile = await apiClient.get<UserProfile>("/auth/me");
      } catch {
        // Fallback
      }
      await saveSession(res.sessionId, profile);
      router.replace("/(app)/assistant");
    } catch {
      setError("Sign-in failed. Please verify the email and API connection.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.card}>
          <Text style={styles.brand}>HARVEY</Text>
          <Text style={styles.title}>Firm & Client Mobile</Text>
          <Text style={styles.subtitle}>
            Sign in with your firm identity or client portal access.
          </Text>

          <Text style={styles.label}>Work email</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="name@firm.com or client@corp.com"
            placeholderTextColor={tokens.meta}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="go"
            onSubmitEditing={() => performLogin(email)}
          />

          {error && <Text style={styles.error}>{error}</Text>}

          <TouchableOpacity
            style={[styles.button, (!email.trim() || loading) && styles.buttonDisabled]}
            onPress={() => performLogin(email)}
            disabled={!email.trim() || loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>Sign In</Text>
            )}
          </TouchableOpacity>

          <View style={styles.dividerWrap}>
            <View style={styles.line} />
            <Text style={styles.dividerText}>OR SELECT A ROLE TO TEST</Text>
            <View style={styles.line} />
          </View>

          <View style={styles.personaList}>
            {DEMO_PERSONAS.map((p) => (
              <TouchableOpacity
                key={p.role}
                style={styles.personaItem}
                onPress={() => {
                  setEmail(p.email);
                  performLogin(p.email);
                }}
                disabled={loading}
              >
                <View style={styles.personaHeader}>
                  <Text style={styles.personaTitle}>{p.title}</Text>
                  <Text style={styles.personaRoleBadge}>{p.role.toUpperCase()}</Text>
                </View>
                <Text style={styles.personaDesc}>{p.desc}</Text>
                <Text style={styles.personaEmail}>{p.email}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: tokens.fill,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    paddingVertical: 40,
  },
  card: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: tokens.line,
    padding: 24,
  },
  brand: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 2,
    color: tokens.meta,
    marginBottom: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: "600",
    color: tokens.ink,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 13,
    color: tokens.meta,
    marginBottom: 20,
    lineHeight: 18,
  },
  label: {
    fontSize: 12,
    fontWeight: "500",
    color: tokens.ink2,
    marginBottom: 6,
  },
  input: {
    height: 42,
    paddingHorizontal: 12,
    backgroundColor: tokens.fill,
    borderWidth: 1,
    borderColor: tokens.line,
    borderRadius: 8,
    fontSize: 13.5,
    color: tokens.ink,
    marginBottom: 12,
  },
  error: {
    fontSize: 12,
    color: tokens.red,
    marginBottom: 10,
  },
  button: {
    height: 42,
    borderRadius: 6,
    backgroundColor: tokens.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    color: "#fff",
    fontSize: 13.5,
    fontWeight: "600",
  },
  dividerWrap: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 20,
    gap: 8,
  },
  line: {
    flex: 1,
    height: 1,
    backgroundColor: tokens.line,
  },
  dividerText: {
    fontSize: 10,
    fontWeight: "600",
    color: tokens.meta,
    letterSpacing: 0.5,
  },
  personaList: {
    gap: 10,
  },
  personaItem: {
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: tokens.line,
    backgroundColor: tokens.card,
  },
  personaHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  personaTitle: {
    fontSize: 13.5,
    fontWeight: "600",
    color: tokens.ink,
  },
  personaRoleBadge: {
    fontSize: 9.5,
    fontWeight: "700",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: tokens.fill,
    color: tokens.ink2,
    borderWidth: 1,
    borderColor: tokens.line,
  },
  personaDesc: {
    fontSize: 11.5,
    color: tokens.ink2,
    lineHeight: 16,
    marginBottom: 4,
  },
  personaEmail: {
    fontSize: 11,
    color: tokens.meta,
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace",
  },
});
