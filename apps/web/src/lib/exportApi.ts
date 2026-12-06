import type {
  DocumentExportHistoryDTO,
  DocumentExportOptions,
  DocumentPreviewDTO,
} from '@universal-ai-learning/shared';
import { API_BASE_URL, ApiClientError, apiRequest, fetchAuthorizedBlob } from './apiClient';
import { getOrCreateWebDeviceId } from './deviceWorkspace';

function parseFilename(header: string | null, fallback: string): string {
  if (!header) return fallback;
  const match = header.match(/filename="([^"]+)"/i);
  return match?.[1] || fallback;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const exportApi = {
  preview: (options: DocumentExportOptions) =>
    apiRequest<{ preview: DocumentPreviewDTO }>('/exports/preview', {
      method: 'POST',
      body: JSON.stringify(options),
    }),

  listHistory: () =>
    apiRequest<{ history: DocumentExportHistoryDTO[] }>('/exports/history'),

  generateAndDownload: async (options: DocumentExportOptions): Promise<string> => {
    const response = await fetch(`${API_BASE_URL}/exports/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        'X-Device-Id': getOrCreateWebDeviceId(),
      },
      credentials: 'include',
      body: JSON.stringify(options),
    });

    if (!response.ok) {
      let message = `Export failed (HTTP ${response.status})`;
      try {
        const json = (await response.json()) as { error?: { message?: string } };
        if (json?.error?.message) message = json.error.message;
      } catch {
        // Non-JSON error body
      }
      throw new ApiClientError(response.status, 'EXPORT_FAILED', message);
    }

    const blob = await response.blob();
    const ext = options.format.toLowerCase();
    const fallbackName = `${(options.title || options.exportType).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60) || 'study-document'}.${ext}`;
    const filename = parseFilename(response.headers.get('Content-Disposition'), fallbackName);
    triggerBlobDownload(blob, filename);
    return filename;
  },

  redownload: async (item: DocumentExportHistoryDTO): Promise<void> => {
    const blob = await fetchAuthorizedBlob(`/exports/${item.id}/download`);
    const ext = item.format.toLowerCase();
    const fallbackName = `${item.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60) || 'study-document'}.${ext}`;
    triggerBlobDownload(blob, fallbackName);
  },
};
