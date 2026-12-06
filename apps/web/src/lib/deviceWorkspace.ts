const DEVICE_WORKSPACE_KEY = 'ual_device_workspace_id_v1';

function generateRandomDeviceToken(): string {
  const bytes = new Uint8Array(18);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `ualweb_${hex}`;
}

let inMemoryDeviceId: string | null = null;

export function getOrCreateWebDeviceId(): string {
  if (inMemoryDeviceId) return inMemoryDeviceId;

  try {
    const existing = window.localStorage.getItem(DEVICE_WORKSPACE_KEY)?.trim();
    if (existing && /^[a-zA-Z0-9_-]{24,80}$/.test(existing)) {
      inMemoryDeviceId = existing;
      return existing;
    }
    const created = generateRandomDeviceToken();
    window.localStorage.setItem(DEVICE_WORKSPACE_KEY, created);
    inMemoryDeviceId = created;
    return created;
  } catch {
    inMemoryDeviceId = generateRandomDeviceToken();
    return inMemoryDeviceId;
  }
}
