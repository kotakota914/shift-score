import { useCallback, useEffect, useState } from "react";
import type { AppSettings, Period, ShiftRecord } from "./types";
import { clearToken, getStoredToken, requestToken } from "./lib/googleAuth";
import { AuthError, listCalendars, listEvents } from "./lib/calendar";
import type { CalendarInfo } from "./lib/calendar";
import { loadSettings, saveSettings } from "./lib/storage";
import { calcShift, periodFor, rangeLabel } from "./lib/payroll";
import Dashboard from "./components/Dashboard";
import Settings from "./components/Settings";

export interface WorkplaceSummary {
  workplaceId: string;
  name: string;
  color: string;
  periodLabel: string;
  minutes: number;
  pay: number;
  hasCalendar: boolean;
}

export default function App() {
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [calendars, setCalendars] = useState<CalendarInfo[]>([]);
  const [view, setView] = useState<"dashboard" | "settings">("dashboard");
  const [offset, setOffset] = useState(0);
  const [records, setRecords] = useState<ShiftRecord[]>([]);
  const [summaries, setSummaries] = useState<WorkplaceSummary[]>([]);
  const [yearTotal, setYearTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const login = async () => {
    setError(null);
    try {
      const t = await requestToken();
      setToken(t);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const logout = () => {
    clearToken();
    setToken(null);
    setRecords([]);
    setSummaries([]);
    setYearTotal(0);
  };

  // カレンダー一覧(設定画面のプルダウン用)
  useEffect(() => {
    if (!token) return;
    listCalendars(token)
      .then(setCalendars)
      .catch(() => setCalendars([]));
  }, [token]);

  const loadData = useCallback(async () => {
    if (!token) return;
    if (settings.workplaces.length === 0) {
      setRecords([]);
      setSummaries([]);
      setYearTotal(0);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const today = new Date();
      const yearStart = new Date(today.getFullYear(), 0, 1);

      // バイト先ごとに締め日ベースの期間を出す
      const periods = new Map<string, Period>(
        settings.workplaces.map((wp) => [
          wp.id,
          periodFor(wp.closingDay, today, offset),
        ])
      );
      const periodList = [...periods.values()];
      const fetchStart = new Date(
        Math.min(yearStart.getTime(), ...periodList.map((p) => p.start.getTime()))
      );
      const fetchEnd = new Date(
        Math.max(today.getTime(), ...periodList.map((p) => p.end.getTime()))
      );

      // 同じカレンダーは1回だけ取得
      const calendarIds = [
        ...new Set(settings.workplaces.map((w) => w.calendarId).filter(Boolean)),
      ];
      const all: ShiftRecord[] = [];
      for (const calId of calendarIds) {
        const events = await listEvents(token, calId, fetchStart, fetchEnd);
        for (const ev of events) {
          // 最初にマッチしたバイト先の予定として扱う
          const wp = settings.workplaces.find(
            (w) =>
              w.calendarId === calId &&
              (!w.keyword || ev.summary.includes(w.keyword))
          );
          if (!wp) continue;
          all.push(calcShift(ev, wp));
        }
      }

      // 表示中の期間に入るシフト
      const inPeriod = all
        .filter((r) => {
          const p = periods.get(r.workplaceId);
          return p !== undefined && r.start >= p.start && r.start < p.end;
        })
        .sort((a, b) => a.start.getTime() - b.start.getTime());
      setRecords(inPeriod);

      // バイト先別サマリー
      setSummaries(
        settings.workplaces.map((wp) => {
          const p = periods.get(wp.id)!;
          const rs = inPeriod.filter((r) => r.workplaceId === wp.id);
          return {
            workplaceId: wp.id,
            name: wp.name || "(名称未設定)",
            color: wp.color,
            periodLabel: rangeLabel(p),
            minutes: rs.reduce((s, r) => s + r.workedMinutes, 0),
            pay: rs.reduce((s, r) => s + r.totalPay, 0),
            hasCalendar: Boolean(wp.calendarId),
          };
        })
      );

      // 年間累計(今年の勤務日ベース。未来の予定も含む見込み額)
      setYearTotal(
        all
          .filter((r) => r.start >= yearStart)
          .reduce((s, r) => s + r.totalPay, 0)
      );
    } catch (e) {
      if (e instanceof AuthError) {
        clearToken();
        setToken(null);
        setError("ログインの有効期限が切れました。もう一度ログインしてください。");
      } else {
        setError(e instanceof Error ? e.message : "データの取得に失敗しました。");
      }
    } finally {
      setLoading(false);
    }
  }, [token, settings, offset]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSaveSettings = (s: AppSettings) => {
    saveSettings(s);
    setSettings(s);
    setView("dashboard");
  };

  if (!token) {
    return (
      <div className="landing">
        <p className="landing-eyebrow">SHIFT SCORE</p>
        <h1 className="landing-title">
          シフトはカレンダーに
          <br />
          入れるだけ。
        </h1>
        <p className="landing-sub">
          Googleカレンダーのシフト予定から、労働時間と給料を自動計算します。
          読み取り専用なので、予定が書き換わることはありません。
        </p>
        <button className="btn-primary" onClick={login}>
          Googleでログイン
        </button>
        {error && <p className="error">{error}</p>}
        <p className="landing-note">
          「このアプリはGoogleで確認されていません」と表示された場合は、自分で作った
          アプリなので「続行」で進めてOKです。
        </p>
      </div>
    );
  }

  if (view === "settings") {
    return (
      <Settings
        settings={settings}
        calendars={calendars}
        onSave={handleSaveSettings}
        onBack={() => setView("dashboard")}
      />
    );
  }

  return (
    <Dashboard
      records={records}
      summaries={summaries}
      yearTotal={yearTotal}
      yearlyLimit={settings.yearlyLimit}
      offset={offset}
      onOffsetChange={setOffset}
      loading={loading}
      error={error}
      hasWorkplaces={settings.workplaces.length > 0}
      onRefresh={() => void loadData()}
      onOpenSettings={() => setView("settings")}
      onLogout={logout}
    />
  );
}
