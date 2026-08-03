import { GOOGLE_CLIENT_ID, CALENDAR_SCOPE } from "../config";

interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
}

interface TokenClient {
  requestAccessToken: (opts?: { prompt?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (resp: TokenResponse) => void;
            error_callback?: (err: unknown) => void;
          }) => TokenClient;
        };
      };
    };
  }
}

const STORAGE_KEY = "shift-score:token";

interface StoredToken {
  accessToken: string;
  expiresAt: number;
}

// 有効なトークンが残っていれば返す(タブを閉じるまで有効)
export function getStoredToken(): string | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const t = JSON.parse(raw) as StoredToken;
    if (Date.now() > t.expiresAt - 60_000) return null;
    return t.accessToken;
  } catch {
    return null;
  }
}

export function clearToken(): void {
  sessionStorage.removeItem(STORAGE_KEY);
}

// Googleログインしてアクセストークンを取得する
export function requestToken(): Promise<string> {
  return new Promise((resolve, reject) => {
    const g = window.google;
    if (!g) {
      reject(
        new Error(
          "Googleのログイン部品を読み込めていません。通信環境を確認して、ページを再読み込みしてください。"
        )
      );
      return;
    }
    const client = g.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: CALENDAR_SCOPE,
      callback: (resp) => {
        if (resp.error || !resp.access_token || !resp.expires_in) {
          reject(new Error("ログインできませんでした。もう一度試してください。"));
          return;
        }
        const stored: StoredToken = {
          accessToken: resp.access_token,
          expiresAt: Date.now() + resp.expires_in * 1000,
        };
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
        resolve(resp.access_token);
      },
      error_callback: () => {
        reject(new Error("ログインをキャンセルしました。"));
      },
    });
    client.requestAccessToken();
  });
}
