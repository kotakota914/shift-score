import type { AppSettings, Workplace } from "../types";

const KEY = "shift-score:settings";

export const WORKPLACE_COLORS = [
  "#ffb454",
  "#58d5a2",
  "#6ea8ff",
  "#ff8fab",
  "#c792ea",
];

export const DEFAULT_SETTINGS: AppSettings = {
  workplaces: [],
  // 扶養の壁の目安。制度は変わるので設定画面から変更できる
  yearlyLimit: 1230000,
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      workplaces: parsed.workplaces ?? [],
      yearlyLimit: parsed.yearlyLimit ?? DEFAULT_SETTINGS.yearlyLimit,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(s: AppSettings): void {
  localStorage.setItem(KEY, JSON.stringify(s));
}

export function newWorkplace(index: number): Workplace {
  return {
    id: crypto.randomUUID(),
    name: "",
    calendarId: "",
    keyword: "",
    hourlyWage: 1000,
    nightPremium: true,
    transportPerShift: 0,
    closingDay: 0,
    breakRules: [
      { thresholdMinutes: 360, breakMinutes: 45 },
      { thresholdMinutes: 480, breakMinutes: 60 },
    ],
    roundingMinutes: 1,
    color: WORKPLACE_COLORS[index % WORKPLACE_COLORS.length],
  };
}
