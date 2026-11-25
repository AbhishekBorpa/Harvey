import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState, useCallback } from "react";
import { Platform } from "react-native";
import { apiClient } from "./api-client";

export type UserRole = "owner" | "admin" | "member" | "client";

export interface UserProfile {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  workspaceId: string;
  workspaceName?: string;
  region?: string;
}

const SESSION_KEY = "harvey_session";
const USER_KEY = "harvey_user_profile";

async function storageGet(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    return AsyncStorage.getItem(key);
  }
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return AsyncStorage.getItem(key);
  }
}

async function storageSet(key: string, value: string): Promise<void> {
  if (Platform.OS === "web") {
    await AsyncStorage.setItem(key, value);
    return;
  }
  try {
    await SecureStore.setItemAsync(key, value);
  } catch {
    await AsyncStorage.setItem(key, value);
  }
}

async function storageDelete(key: string): Promise<void> {
  if (Platform.OS === "web") {
    await AsyncStorage.removeItem(key);
    return;
  }
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    await AsyncStorage.removeItem(key);
  }
}

export async function saveSession(sessionId: string, profile?: UserProfile): Promise<void> {
  await storageSet(SESSION_KEY, sessionId);
  if (profile) {
    await storageSet(USER_KEY, JSON.stringify(profile));
  }
}

export async function getSession(): Promise<string | null> {
  return storageGet(SESSION_KEY);
}

export async function getUserProfile(): Promise<UserProfile | null> {
  const raw = await storageGet(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as UserProfile;
  } catch {
    return null;
  }
}

export async function clearSession(): Promise<void> {
  await storageDelete(SESSION_KEY);
  await storageDelete(USER_KEY);
}

export function useSession() {
  const [session, setSession] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = useCallback(async () => {
    try {
      const data = await apiClient.get<UserProfile>("/auth/me");
      if (data && data.userId) {
        setUser(data);
        await storageSet(USER_KEY, JSON.stringify(data));
      }
    } catch {
      // offline or token expired
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const s = await getSession();
    if (s) {
      await fetchProfile();
    }
  }, [fetchProfile]);

  const signOut = useCallback(async () => {
    await clearSession();
    setSession(null);
    setUser(null);
  }, []);

  useEffect(() => {
    async function init() {
      try {
        const s = await getSession();
        setSession(s);
        const cachedUser = await getUserProfile();
        if (cachedUser) {
          setUser(cachedUser);
        }
        if (s) {
          await fetchProfile();
        }
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [fetchProfile]);

  return { session, user, loading, refreshUser, signOut };
}
