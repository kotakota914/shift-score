import type {
  BreakRule,
  CalendarEvent,
  Period,
  ShiftRecord,
  Workplace,
} from "../types";

const NIGHT_RATE = 1.25; // 深夜割増率(22:00〜翌5:00)

function overlapMinutes(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): number {
  const s = Math.max(aStart.getTime(), bStart.getTime());
  const e = Math.min(aEnd.getTime(), bEnd.getTime());
  return Math.max(0, Math.round((e - s) / 60000));
}

// 勤務時間のうち深夜時間帯(22:00〜翌5:00)に重なる分数。日またぎ対応
export function nightMinutes(start: Date, end: Date): number {
  let total = 0;
  const day = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  while (day.getTime() < end.getTime()) {
    const y = day.getFullYear();
    const m = day.getMonth();
    const d = day.getDate();
    total += overlapMinutes(start, end, new Date(y, m, d, 0), new Date(y, m, d, 5));
    total += overlapMinutes(start, end, new Date(y, m, d, 22), new Date(y, m, d + 1));
    day.setDate(day.getDate() + 1);
  }
  return total;
}

// 満たしている休憩ルールのうち、最も長い勤務条件のものを採用
function breakFor(rawMinutes: number, rules: BreakRule[]): number {
  let best: BreakRule | null = null;
  for (const r of rules) {
    if (rawMinutes > r.thresholdMinutes) {
      if (!best || r.thresholdMinutes > best.thresholdMinutes) best = r;
    }
  }
  return best ? best.breakMinutes : 0;
}

// 1件の予定から給与を計算する
export function calcShift(ev: CalendarEvent, wp: Workplace): ShiftRecord {
  const start = new Date(ev.start);
  const end = new Date(ev.end);
  const rawMinutes = Math.max(0, Math.round((end.getTime() - start.getTime()) / 60000));
  const breakMin = breakFor(rawMinutes, wp.breakRules);

  // 休憩控除 → 丸め(切り捨て)
  let worked = Math.max(0, rawMinutes - breakMin);
  const unit = Math.max(1, wp.roundingMinutes);
  worked = Math.floor(worked / unit) * unit;

  // 深夜分は割増、休憩は通常時間帯から優先的に引く扱い
  let night = wp.nightPremium ? Math.min(nightMinutes(start, end), worked) : 0;
  const normal = worked - night;

  const basePay = Math.floor((normal / 60) * wp.hourlyWage);
  const nightPay = Math.floor((night / 60) * wp.hourlyWage * NIGHT_RATE);
  const transport = worked > 0 ? wp.transportPerShift : 0;

  return {
    eventId: ev.id,
    workplaceId: wp.id,
    workplaceName: wp.name || "(名称未設定)",
    color: wp.color,
    title: ev.summary,
    start,
    end,
    workedMinutes: worked,
    normalMinutes: normal,
    nightMinutes: night,
    breakMinutes: breakMin,
    basePay,
    nightPay,
    transport,
    totalPay: basePay + nightPay + transport,
  };
}

// 締め日ベースの集計期間を返す。offset=0が今日を含む期間、-1で前期、+1で次期
export function periodFor(closingDay: number, today: Date, offset: number): Period {
  if (closingDay <= 0) {
    // 月末締め = カレンダーの1か月
    const s = new Date(today.getFullYear(), today.getMonth() + offset, 1);
    const e = new Date(today.getFullYear(), today.getMonth() + offset + 1, 1);
    return { start: s, end: e, label: `${s.getFullYear()}年${s.getMonth() + 1}月分` };
  }
  // n日締め: 前月n+1日 〜 当月n日
  let m = today.getMonth();
  if (today.getDate() > closingDay) m += 1;
  m += offset;
  const end = new Date(today.getFullYear(), m, closingDay + 1);
  const start = new Date(today.getFullYear(), m - 1, closingDay + 1);
  const endDisp = new Date(end.getTime() - 1);
  return {
    start,
    end,
    label: `${endDisp.getFullYear()}年${endDisp.getMonth() + 1}月${closingDay}日締め分`,
  };
}

export function yen(n: number): string {
  return "¥" + n.toLocaleString("ja-JP");
}

export function hoursLabel(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m}分`;
  return m === 0 ? `${h}時間` : `${h}時間${m}分`;
}

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

export function dateLabel(d: Date): string {
  return `${d.getMonth() + 1}/${d.getDate()}(${WEEKDAYS[d.getDay()]})`;
}

export function timeLabel(d: Date): string {
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function rangeLabel(p: Period): string {
  const e = new Date(p.end.getTime() - 1);
  return `${p.start.getMonth() + 1}/${p.start.getDate()} 〜 ${e.getMonth() + 1}/${e.getDate()}`;
}
