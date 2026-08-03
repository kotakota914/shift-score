import type { ShiftRecord } from "../types";
import type { WorkplaceSummary } from "../App";
import { dateLabel, hoursLabel, timeLabel, yen } from "../lib/payroll";

interface Props {
  records: ShiftRecord[];
  summaries: WorkplaceSummary[];
  yearTotal: number;
  yearlyLimit: number;
  offset: number;
  onOffsetChange: (n: number) => void;
  loading: boolean;
  error: string | null;
  hasWorkplaces: boolean;
  onRefresh: () => void;
  onOpenSettings: () => void;
  onLogout: () => void;
}

export default function Dashboard({
  records,
  summaries,
  yearTotal,
  yearlyLimit,
  offset,
  onOffsetChange,
  loading,
  error,
  hasWorkplaces,
  onRefresh,
  onOpenSettings,
  onLogout,
}: Props) {
  const totalPay = records.reduce((s, r) => s + r.totalPay, 0);
  const totalMinutes = records.reduce((s, r) => s + r.workedMinutes, 0);

  const base = new Date();
  const shown = new Date(base.getFullYear(), base.getMonth() + offset, 1);
  const monthLabel = `${shown.getFullYear()}年${shown.getMonth() + 1}月`;

  const ratio = yearlyLimit > 0 ? Math.min(1, yearTotal / yearlyLimit) : 0;
  const ratioPct = Math.round(ratio * 100);

  return (
    <div className="page">
      <header className="topbar">
        <span className="brand">SHIFT SCORE</span>
        <div className="topbar-actions">
          <button className="btn-ghost" onClick={onOpenSettings}>
            設定
          </button>
          <button className="btn-ghost" onClick={onLogout}>
            ログアウト
          </button>
        </div>
      </header>

      <nav className="period-nav">
        <button
          className="nav-arrow"
          aria-label="前の月へ"
          onClick={() => onOffsetChange(offset - 1)}
        >
          ◀
        </button>
        <span className="period-label">{monthLabel}</span>
        <button
          className="nav-arrow"
          aria-label="次の月へ"
          onClick={() => onOffsetChange(offset + 1)}
        >
          ▶
        </button>
        <button className="btn-ghost refresh" onClick={onRefresh} disabled={loading}>
          {loading ? "更新中…" : "更新"}
        </button>
      </nav>

      {error && <p className="error">{error}</p>}

      <section className="scoreboard">
        <p className="scoreboard-eyebrow">見込み給料</p>
        <p className="scoreboard-amount">{yen(totalPay)}</p>
        <div className="scoreboard-stats">
          <span>
            労働時間 <strong>{hoursLabel(totalMinutes)}</strong>
          </span>
          <span className="dot" aria-hidden="true">
            ・
          </span>
          <span>
            シフト <strong>{records.length}回</strong>
          </span>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <h2>年間累計(見込み)</h2>
          <span className="card-value">{yen(yearTotal)}</span>
        </div>
        <div
          className="meter"
          role="meter"
          aria-valuemin={0}
          aria-valuemax={yearlyLimit}
          aria-valuenow={yearTotal}
        >
          <div
            className={"meter-fill" + (ratio >= 0.9 ? " danger" : "")}
            style={{ width: `${ratioPct}%` }}
          />
        </div>
        <p className="meter-note">
          上限 {yen(yearlyLimit)} まで {ratioPct}%(設定で変更できます)
        </p>
      </section>

      {!hasWorkplaces ? (
        <section className="card empty">
          <p>まずバイト先を登録しましょう。</p>
          <button className="btn-primary" onClick={onOpenSettings}>
            バイト先を登録する
          </button>
        </section>
      ) : (
        <>
          <section className="card">
            <h2>バイト先別</h2>
            <ul className="wp-list">
              {summaries.map((s) => (
                <li key={s.workplaceId} className="wp-row">
                  <span
                    className="wp-dot"
                    style={{ background: s.color }}
                    aria-hidden="true"
                  />
                  <span className="wp-name">
                    {s.name}
                    <small>
                      {s.hasCalendar ? s.periodLabel : "カレンダー未設定"}
                    </small>
                  </span>
                  <span className="wp-hours">{hoursLabel(s.minutes)}</span>
                  <span className="wp-pay">{yen(s.pay)}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="card">
            <h2>シフト明細</h2>
            {records.length === 0 ? (
              <p className="empty-note">
                この期間のシフトはまだありません。Googleカレンダーに予定を入れると
                自動で反映されます。
              </p>
            ) : (
              <ul className="shift-list">
                {records.map((r) => (
                  <li key={r.eventId + r.workplaceId} className="shift-row">
                    <span
                      className="wp-dot"
                      style={{ background: r.color }}
                      aria-hidden="true"
                    />
                    <span className="shift-when">
                      <strong>{dateLabel(r.start)}</strong>
                      <small>
                        {timeLabel(r.start)}〜{timeLabel(r.end)}
                        {r.breakMinutes > 0 && ` 休憩${r.breakMinutes}分`}
                      </small>
                    </span>
                    <span className="shift-detail">
                      <strong>{hoursLabel(r.workedMinutes)}</strong>
                      {r.nightMinutes > 0 && (
                        <small>深夜{hoursLabel(r.nightMinutes)}</small>
                      )}
                    </span>
                    <span className="shift-pay">{yen(r.totalPay)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      <footer className="foot-note">
        計算はカレンダーの予定に基づく見込み額です。正確な支給額は給与明細で確認してください。
      </footer>
    </div>
  );
}
