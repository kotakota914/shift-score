// 休憩ルール: 勤務時間が threshold を超えたら break 分を控除
export interface BreakRule {
  thresholdMinutes: number;
  breakMinutes: number;
}

// バイト先の設定
export interface Workplace {
  id: string;
  name: string;
  calendarId: string; // シフトを入れているGoogleカレンダー
  keyword: string; // 予定タイトルの絞り込み(空なら全予定)
  hourlyWage: number; // 時給
  nightPremium: boolean; // 深夜割増 22:00〜5:00 ×1.25
  transportPerShift: number; // 交通費(1勤務あたり)
  closingDay: number; // 締め日 0=月末, それ以外=その日
  breakRules: BreakRule[];
  roundingMinutes: number; // 勤務時間の丸め単位(切り捨て)
  color: string;
}

export interface AppSettings {
  workplaces: Workplace[];
  yearlyLimit: number; // 扶養の壁(年収上限の目安)
}

// Google Calendar から取得した予定
export interface CalendarEvent {
  id: string;
  summary: string;
  start: string; // ISO dateTime
  end: string;
}

// 1シフト分の計算結果
export interface ShiftRecord {
  eventId: string;
  workplaceId: string;
  workplaceName: string;
  color: string;
  title: string;
  start: Date;
  end: Date;
  workedMinutes: number; // 休憩控除・丸め後
  normalMinutes: number;
  nightMinutes: number;
  breakMinutes: number;
  basePay: number;
  nightPay: number;
  transport: number;
  totalPay: number;
}

// 集計期間(締め日ベース)
export interface Period {
  start: Date; // これ以降(含む)
  end: Date; // これより前(含まない)
  label: string;
}
