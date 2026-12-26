import apiClient from './api-client';

/**
 * Download an authenticated export endpoint (PDF/DOCX/text/JSON) as a browser
 * file. The axios client carries the Bearer token, so plain anchor navigation
 * cannot be used.
 */
export async function downloadExport(
  url: string,
  filename: string
): Promise<void> {
  const response = await apiClient.get(url, { responseType: 'blob' });
  const blob = new Blob([response.data as BlobPart]);
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}
