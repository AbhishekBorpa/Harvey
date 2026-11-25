import { Redirect, Tabs } from "expo-router";
import { useSession } from "@/lib/session";
import { tokens } from "@/lib/tokens";
import { Text } from "react-native";

function TabIcon({ label }: { label: string }) {
  return <Text style={{ fontSize: 13, color: tokens.meta }}>{label}</Text>;
}

export default function AppLayout() {
  const { session, user, loading } = useSession();
  if (loading) return null;
  if (!session) return <Redirect href="/(auth)/login" />;

  const role = user?.role ?? "member";

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: tokens.ink,
        tabBarInactiveTintColor: tokens.meta,
        tabBarStyle: {
          borderTopColor: tokens.line,
          borderTopWidth: 1,
          backgroundColor: "#fff",
          height: 56,
          paddingBottom: 6,
          paddingTop: 4,
        },
        tabBarLabelStyle: { fontSize: 10.5, fontWeight: "500" },
      }}
    >
      {/* Client Persona Primary Screen */}
      <Tabs.Screen
        name="client-portal"
        options={{
          title: "My Matters",
          tabBarIcon: () => <TabIcon label="🏛" />,
          href: role === "client" ? undefined : null,
        }}
      />

      {/* Assistant — Member, Owner, and Client */}
      <Tabs.Screen
        name="assistant"
        options={{
          title: role === "client" ? "Legal AI" : role === "owner" ? "Briefing" : "Assistant",
          tabBarIcon: () => <TabIcon label="✦" />,
          href: role === "admin" ? null : undefined,
        }}
      />

      {/* Member Threads */}
      <Tabs.Screen
        name="threads"
        options={{
          title: "Threads",
          tabBarIcon: () => <TabIcon label="☰" />,
          href: role === "member" ? undefined : null,
        }}
      />

      {/* Vault — Owner, Admin, Member */}
      <Tabs.Screen
        name="vault"
        options={{
          title: role === "owner" ? "Firm Vault" : "Vault",
          tabBarIcon: () => <TabIcon label="⊡" />,
          href: role === "client" ? null : undefined,
        }}
      />

      {/* Approvals — Owner, Admin, and Client */}
      <Tabs.Screen
        name="approvals"
        options={{
          title: role === "client" ? "Sign-offs" : "Approvals",
          tabBarIcon: () => <TabIcon label="✓" />,
          href: role === "member" ? null : undefined,
        }}
      />

      {/* Firm Admin — Owner and Admin */}
      <Tabs.Screen
        name="firm-admin"
        options={{
          title: role === "admin" ? "Users & Access" : "Admin",
          tabBarIcon: () => <TabIcon label="⚡" />,
          href: role === "admin" || role === "owner" ? undefined : null,
        }}
      />

      {/* Audit — Admin only */}
      <Tabs.Screen
        name="audit"
        options={{
          title: "Audit Log",
          tabBarIcon: () => <TabIcon label="📋" />,
          href: role === "admin" ? undefined : null,
        }}
      />

      {/* Workflows — Member only */}
      <Tabs.Screen
        name="workflows"
        options={{
          title: "Workflows",
          tabBarIcon: () => <TabIcon label="⟳" />,
          href: role === "member" ? undefined : null,
        }}
      />

      {/* Profile / Account — Available to all personas */}
      <Tabs.Screen
        name="profile"
        options={{
          title: "Account",
          tabBarIcon: () => <TabIcon label="⚙" />,
        }}
      />

      {/* Dynamic Detail Stacks & Sub-Screens (Accessible via deep links, hidden from tab bar) */}
      <Tabs.Screen name="thread/[id]" options={{ href: null }} />
      <Tabs.Screen name="matter/[id]" options={{ href: null }} />
      <Tabs.Screen name="document/[id]" options={{ href: null }} />
      <Tabs.Screen name="tables" options={{ href: null }} />
      <Tabs.Screen name="table/[id]" options={{ href: null }} />
      <Tabs.Screen name="spaces" options={{ href: null }} />
      <Tabs.Screen name="space/[id]" options={{ href: null }} />
      <Tabs.Screen name="drafts" options={{ href: null }} />
      <Tabs.Screen name="draft/[id]" options={{ href: null }} />
      <Tabs.Screen name="workflow/[id]" options={{ href: null }} />
      <Tabs.Screen name="analytics" options={{ href: null }} />
      <Tabs.Screen name="client-billing" options={{ href: null }} />
      <Tabs.Screen name="search" options={{ href: null }} />
      <Tabs.Screen name="upload" options={{ href: null }} />
      <Tabs.Screen name="guidance" options={{ href: null }} />
      <Tabs.Screen name="calendar" options={{ href: null }} />
      <Tabs.Screen name="notifications" options={{ href: null }} />
      <Tabs.Screen name="exports" options={{ href: null }} />
      <Tabs.Screen name="agents" options={{ href: null }} />
      <Tabs.Screen name="agent/[id]" options={{ href: null }} />
      <Tabs.Screen name="conflicts" options={{ href: null }} />
      <Tabs.Screen name="time-tracker" options={{ href: null }} />
      <Tabs.Screen name="matter-access" options={{ href: null }} />
      <Tabs.Screen name="voice-briefing" options={{ href: null }} />
      <Tabs.Screen name="client-intake" options={{ href: null }} />
      <Tabs.Screen name="offline-vault" options={{ href: null }} />
    </Tabs>
  );
}
