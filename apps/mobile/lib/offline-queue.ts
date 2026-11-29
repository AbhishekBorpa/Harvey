import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiClient } from "./api-client";

const OFFLINE_QUEUE_KEY = "harvey.mobile.offline_upload_queue.v1";

export interface QueuedUpload {
  id: string;
  matterId: string;
  name: string;
  mime: string;
  contentBase64: string;
  queuedAt: string;
}

export async function getOfflineUploadQueue(): Promise<QueuedUpload[]> {
  try {
    const raw = await AsyncStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QueuedUpload[]) : [];
  } catch {
    return [];
  }
}

export async function enqueueOfflineUpload(item: Omit<QueuedUpload, "id" | "queuedAt">): Promise<QueuedUpload> {
  const current = await getOfflineUploadQueue();
  const next: QueuedUpload = {
    ...item,
    id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    queuedAt: new Date().toISOString(),
  };
  await AsyncStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify([...current, next]));
  return next;
}

export async function flushOfflineUploadQueue(): Promise<{ uploaded: number; remaining: number }> {
  const queue = await getOfflineUploadQueue();
  if (queue.length === 0) return { uploaded: 0, remaining: 0 };

  const remaining: QueuedUpload[] = [];
  let uploaded = 0;

  for (const item of queue) {
    try {
      await apiClient.post(`/matters/${item.matterId}/documents`, {
        name: item.name,
        mime: item.mime,
        content_base64: item.contentBase64,
      });
      uploaded++;
    } catch {
      remaining.push(item);
    }
  }

  await AsyncStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(remaining));
  return { uploaded, remaining: remaining.length };
}
