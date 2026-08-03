import type { CalendarEvent } from "../types";

const BASE = "https://www.googleapis.com/calendar/v3";

// トークン切れ(再ログインが必要)
export class AuthError extends Error {}

export interface CalendarInfo {
  id: string;
  summary: string;
  primary?: boolean;
}

async function apiGet(
  path: string,
  token: string,
  params: Record<string, string>
): Promise<any> {
  const qs = new URLSearchParams(params).toString();
  const res = await fetch(`${BASE}${path}?${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401 || res.status === 403) throw new AuthError();
  if (!res.ok) {
    throw new Error(`カレンダーの取得に失敗しました (HTTP ${res.status})`);
  }
  return res.json();
}

// 自分のカレンダー一覧
export async function listCalendars(token: string): Promise<CalendarInfo[]> {
  const data = await apiGet("/users/me/calendarList", token, {
    maxResults: "100",
  });
  return (data.items ?? []).map((c: any) => ({
    id: c.id as string,
    summary: c.summary as string,
    primary: c.primary as boolean | undefined,
  }));
}

// 期間内の予定を全件取得(繰り返し予定は展開、終日予定は除外)
export async function listEvents(
  token: string,
  calendarId: string,
  timeMin: Date,
  timeMax: Date
): Promise<CalendarEvent[]> {
  const events: CalendarEvent[] = [];
  let pageToken: string | undefined;
  do {
    const params: Record<string, string> = {
      timeMin: timeMin.toISOString(),
      timeMax: timeMax.toISOString(),
      singleEvents: "true",
      orderBy: "startTime",
      maxResults: "250",
    };
    if (pageToken) params.pageToken = pageToken;
    const data = await apiGet(
      `/calendars/${encodeURIComponent(calendarId)}/events`,
      token,
      params
    );
    for (const item of data.items ?? []) {
      if (!item.start?.dateTime || !item.end?.dateTime) continue;
      events.push({
        id: item.id as string,
        summary: (item.summary as string | undefined) ?? "",
        start: item.start.dateTime as string,
        end: item.end.dateTime as string,
      });
    }
    pageToken = data.nextPageToken as string | undefined;
  } while (pageToken);
  return events;
}
