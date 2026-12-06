import * as SecureStore from 'expo-secure-store';

const DEVICE_ID_STORAGE_KEY = 'ual_mobile_device_workspace_id';

let cachedDeviceId: string | null = null;

function generateSecureDeviceId(): string {
  const bytes = new Uint8Array(24);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `mob_${hex}`;
}

export async function getOrCreateMobileDeviceId(): Promise<string> {
  if (cachedDeviceId && cachedDeviceId.length >= 16) {
    return cachedDeviceId;
  }

  try {
    const existing = await SecureStore.getItemAsync(DEVICE_ID_STORAGE_KEY);
    if (existing && existing.length >= 16) {
      cachedDeviceId = existing;
      return existing;
    }
  } catch {
    // Web or test runtime where SecureStore may fallback to localStorage
    if (typeof globalThis.localStorage !== 'undefined') {
      const stored = globalThis.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
      if (stored && stored.length >= 16) {
        cachedDeviceId = stored;
        return stored;
      }
    }
  }

  const created = generateSecureDeviceId();
  cachedDeviceId = created;

  try {
    await SecureStore.setItemAsync(DEVICE_ID_STORAGE_KEY, created, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  } catch {
    if (typeof globalThis.localStorage !== 'undefined') {
      globalThis.localStorage.setItem(DEVICE_ID_STORAGE_KEY, created);
    }
  }

  return created;
}

export function resetCachedMobileDeviceId(): void {
  cachedDeviceId = null;
}
