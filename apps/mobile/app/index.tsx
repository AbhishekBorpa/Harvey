import { Redirect } from "expo-router";
import { useSession } from "@/lib/session";

export default function Index() {
  const { session, user, loading } = useSession();
  if (loading) return null;
  if (!session) return <Redirect href="/(auth)/login" />;

  // Direct to primary view based on persona
  if (user?.role === "client") {
    return <Redirect href="/(app)/client-portal" />;
  }
  if (user?.role === "admin") {
    return <Redirect href="/(app)/firm-admin" />;
  }
  return <Redirect href="/(app)/assistant" />;
}
