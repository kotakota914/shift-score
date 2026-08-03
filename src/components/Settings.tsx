import { useState } from "react";
import type { AppSettings, Workplace } from "../types";
import type { CalendarInfo } from "../lib/calendar";
import { newWorkplace, WORKPLACE_COLORS } from "../lib/storage";

interface Props {
  settings: AppSettings;
  calendars: CalendarInfo[];
  onSave: (s: AppSettings) => void;
  onBack: () => void;
}

export default function Settings({ settings, calendars, onSave, onBack }: Props) {
  const [draft, setDraft] = useState<AppSettings>(() =>
    JSON.parse(JSON.stringify(settings))
  );

  const update = (id: string, patch: Partial<Workplace>) => {
    setDraft((d) => ({
      ...d,
      workplaces: d.workplaces.map((w) => (w.id === id ? { ...w, ...patch } : w)),
    }));
  };

  const updateBreak = (
    id: string,
    index: number,
    field: "thresholdMinutes" | "breakMinutes",
    value: number
  ) => {
    setDraft((d) => ({
      ...d,
      workplaces: d.workplaces.map((w) => {
        if (w.id !== id) return w;
        const rules = w.breakRules.map((r, i) =>
          i === index ? { ...r, [field]: value } : r
        );
        return { ...w, breakRules: rules };
      }),
    }));
  };

  const addWorkplace = () => {
    setDraft((d) => ({
      ...d,
      workplaces: [...d.workplaces, newWorkplace(d.workplaces.length)],
    }));
  };

  const removeWorkplace = (id: string) => {
    setDraft((d) => ({
      ...d,
      workplaces: d.workplaces.filter((w) => w.id !== id),
    }));
  };

  const num = (v: string): number => {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  };

  return (
    <div className="page">
      <header className="topbar">
        <span className="brand">設定</span>
        <div className="topbar-actions">
          <button className="btn-ghost" onClick={onBack}>
            戻る
          </button>
        </div>
      </header>

      <section className="card">
        <h2>年間の上限(扶養の壁)</h2>
        <label className="field">
          <span>上限額(円)</span>
          <input
            type="number"
            inputMode="numeric"
            value={draft.yearlyLimit}
            onChange={(e) => setDraft({ ...draft, yearlyLimit: num(e.target.value) })}
          />
        </label>
        <p className="hint">
          扶養や社会保険の基準は変わることがあるので、自分の状況に合わせて設定してください。
        </p>
      </section>

      {draft.workplaces.map((wp, wi) => (
        <section className="card" key={wp.id}>
          <div className="card-head">
            <h2>バイト先 {wi + 1}</h2>
            <button className="btn-danger" onClick={() => removeWorkplace(wp.id)}>
              削除
            </button>
          </div>

          <label className="field">
            <span>名前</span>
            <input
              type="text"
              placeholder="例:スタバ"
              value={wp.name}
              onChange={(e) => update(wp.id, { name: e.target.value })}
            />
          </label>

          <label className="field">
            <span>シフトを入れるカレンダー</span>
            <select
              value={wp.calendarId}
              onChange={(e) => update(wp.id, { calendarId: e.target.value })}
            >
              <option value="">選択してください</option>
              {calendars.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.summary}
                  {c.primary ? "(メイン)" : ""}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>タイトルの絞り込みキーワード</span>
            <input
              type="text"
              placeholder="空欄なら全予定を対象"
              value={wp.keyword}
              onChange={(e) => update(wp.id, { keyword: e.target.value })}
            />
          </label>

          <div className="field-row">
            <label className="field">
              <span>時給(円)</span>
              <input
                type="number"
                inputMode="numeric"
                value={wp.hourlyWage}
                onChange={(e) => update(wp.id, { hourlyWage: num(e.target.value) })}
              />
            </label>
            <label className="field">
              <span>交通費(円/回)</span>
              <input
                type="number"
                inputMode="numeric"
                value={wp.transportPerShift}
                onChange={(e) =>
                  update(wp.id, { transportPerShift: num(e.target.value) })
                }
              />
            </label>
          </div>

          <div className="field-row">
            <label className="field">
              <span>締め日</span>
              <select
                value={wp.closingDay}
                onChange={(e) => update(wp.id, { closingDay: num(e.target.value) })}
              >
                <option value={0}>月末締め</option>
                {[5, 10, 15, 20, 25].map((d) => (
                  <option key={d} value={d}>
                    {d}日締め
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>時間の丸め(切り捨て)</span>
              <select
                value={wp.roundingMinutes}
                onChange={(e) =>
                  update(wp.id, { roundingMinutes: num(e.target.value) })
                }
              >
                {[1, 5, 10, 15, 30].map((m) => (
                  <option key={m} value={m}>
                    {m}分単位
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="field check">
            <input
              type="checkbox"
              checked={wp.nightPremium}
              onChange={(e) => update(wp.id, { nightPremium: e.target.checked })}
            />
            <span>深夜割増あり(22時〜翌5時は時給×1.25)</span>
          </label>

          <div className="break-rules">
            <span className="field-label">休憩の自動控除</span>
            {wp.breakRules.map((r, ri) => (
              <div className="break-row" key={ri}>
                <input
                  type="number"
                  inputMode="numeric"
                  value={r.thresholdMinutes / 60}
                  onChange={(e) =>
                    updateBreak(wp.id, ri, "thresholdMinutes", num(e.target.value) * 60)
                  }
                />
                <span>時間を超えたら</span>
                <input
                  type="number"
                  inputMode="numeric"
                  value={r.breakMinutes}
                  onChange={(e) =>
                    updateBreak(wp.id, ri, "breakMinutes", num(e.target.value))
                  }
                />
                <span>分控除</span>
              </div>
            ))}
          </div>

          <div className="color-picker">
            <span className="field-label">表示カラー</span>
            <div className="color-options">
              {WORKPLACE_COLORS.map((c) => (
                <button
                  key={c}
                  className={"color-swatch" + (wp.color === c ? " selected" : "")}
                  style={{ background: c }}
                  aria-label={`カラー ${c}`}
                  onClick={() => update(wp.id, { color: c })}
                />
              ))}
            </div>
          </div>
        </section>
      ))}

      <button className="btn-secondary" onClick={addWorkplace}>
        + バイト先を追加
      </button>

      <div className="save-bar">
        <button className="btn-primary" onClick={() => onSave(draft)}>
          保存する
        </button>
      </div>
    </div>
  );
}
