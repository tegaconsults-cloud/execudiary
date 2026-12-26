import axios from 'axios';

// In-memory token store — NOT localStorage
let accessToken: string | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string): void {
  accessToken = token;
}

export function clearAccessToken(): void {
  accessToken = null;
}

export async function refreshAccessToken(): Promise<string> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000';
  const response = await axios.post<{ access_token: string }>(
    `${apiUrl}/api/auth/refresh`,
    {},
    { withCredentials: true }
  );
  const token = response.data.access_token;
  setAccessToken(token);
  return token;
}

export function hasPermission(
  userPermissions: string[],
  required: string
): boolean {
  return userPermissions.includes(required);
}

export function checkPermissions(
  userPermissions: string[],
  required: string[]
): boolean {
  return required.every((perm) => userPermissions.includes(perm));
}

export async function logout(): Promise<void> {
  try {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000';
    const token = getAccessToken();
    await axios.post(
      `${apiUrl}/api/auth/logout`,
      {},
      {
        withCredentials: true,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      }
    );
  } catch {
    // Ignore errors — always clear token and redirect
  } finally {
    clearAccessToken();
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  }
}
