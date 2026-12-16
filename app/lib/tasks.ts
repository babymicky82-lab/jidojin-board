// 업무보드의 계산 규칙 모음. 화면 코드와 분리해 테스트할 수 있게 한다.
// (node 내장 테스트가 그대로 읽을 수 있도록 enum 같은 TS 전용 문법은 쓰지 않는다)

export type Section = "수업" | "홍보·마케팅" | "구매" | "상담" | "수련비" | "단원상담" | "학부모님상담" | "직접보고";
export type Kind = "고정" | "추가";

export type Task = {
  id: string;
  date: string; // YYYY-MM-DD, 업무가 처음 생긴 날
  section: Section;
  slot: string; // 반·시간 또는 채널
  content: string;
  assignee: string;
  kind: Kind;
  templateId?: string; // 고정 업무라면 어느 고정 업무에서 만들어졌는지
  doneAt?: string; // 실장님이 완료 체크한 시각 (ISO)
  report?: string; // 미완료 시 전화 보고 내용
  assigneeChanged?: boolean; // 실장님이 그날만 담당자를 바꿨으면 true (고정 업무를 고쳐도 그대로 둔다)
  edited?: boolean; // 그날 업무 내용을 직접 고쳤으면 true (고정 업무를 고쳐도 그대로 둔다)
};

// 실장님이 관리하는 고정 업무 한 줄. 고른 요일마다 그날의 업무로 만들어진다.
export type FixedTemplate = {
  id: string;
  section: Section;
  slot: string;
  content: string;
  assignee: string; // 기본 담당자
  byDay?: Record<string, string>; // 요일마다 다른 담당자 (키: 요일 번호 0=일 … 6=토). 없는 요일은 기본 담당자
  weekdays: number[]; // 0=일 … 6=토
};

export const SECTIONS: Section[] = ["수업", "홍보·마케팅", "구매", "상담", "수련비", "단원상담", "학부모님상담", "직접보고"];
// 업무가 없어도 표에 늘 보이는 구분 (나머지는 업무가 있는 날만 보인다)
export const MAIN_SECTIONS: Section[] = ["수업", "홍보·마케팅"];
export const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
// 요일 고르기 버튼은 월요일부터 보여 준다
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
const WEEKDAYS = [1, 2, 3, 4, 5];

// 처음 쓰는 사람을 위한 예시 고정 업무
export const DEFAULT_FIXED: FixedTemplate[] = [
  { id: "f1", section: "수업", slot: "주니어시범단 5:30 - 6:00", content: "회전발차기 축 만들기", assignee: "이감독", weekdays: WEEKDAYS },
  { id: "f2", section: "수업", slot: "주니어시범단·선수단 6:00 - 7:00", content: "턴차기 회전발 기본기", assignee: "이감독, 허코치", weekdays: WEEKDAYS },
  { id: "f3", section: "수업", slot: "선수단 7:00 - 8:00", content: "지정음원 반복 연습", assignee: "이감독, 허코치", weekdays: WEEKDAYS },
  { id: "f4", section: "수업", slot: "선수단 8:00 - 9:00", content: "본인 지정 연결기 반복 훈련", assignee: "이감독, 허코치", weekdays: WEEKDAYS },
  { id: "f5", section: "수업", slot: "예비 고3·성인부 9:00 - 10:00", content: "고려품새 기본·집중 훈련", assignee: "허코치", weekdays: WEEKDAYS },
  { id: "f6", section: "홍보·마케팅", slot: "SNS 선수단", content: "훈련 편집 영상 업로드", assignee: "허코치", weekdays: WEEKDAYS },
  { id: "f7", section: "홍보·마케팅", slot: "SNS 시범단", content: "시범단 영상 업로드", assignee: "이감독", weekdays: WEEKDAYS },
];

// ── 날짜 도우미 ────────────────────────────────────────────
export const pad = (n: number) => String(n).padStart(2, "0");
export const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromKey = (k: string) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (k: string, n: number) => {
  const d = fromKey(k);
  d.setDate(d.getDate() + n);
  return toKey(d);
};
export const daysBetween = (a: string, b: string) =>
  Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 86400000);

let seq = 0;
export const newId = () => `${Date.now().toString(36)}-${(seq++).toString(36)}`;

// ── 규칙 ─────────────────────────────────────────────────

// 그 요일의 담당자: 요일별로 정해 둔 사람이 있으면 그 사람, 없으면 기본 담당자
export function assigneeOn(f: FixedTemplate, day: number): string {
  return f.byDay?.[String(day)] || f.assignee;
}

// 담당자를 사람이 읽는 말로: "이감독" 또는 "월·수·금 이감독 / 화·목 허코치"
export function assigneeLabel(f: FixedTemplate): string {
  const groups = new Map<string, number[]>();
  for (const d of WEEK_ORDER.filter((x) => f.weekdays.includes(x))) {
    const who = assigneeOn(f, d);
    groups.set(who, [...(groups.get(who) ?? []), d]);
  }
  if (groups.size <= 1) return [...groups.keys()][0] ?? f.assignee;
  return [...groups].map(([who, days]) => `${weekdayLabel(days)} ${who}`).join(" / ");
}

// 그날 요일에 해당하는 고정 업무를 그날의 업무로 만든다
export function fixedTasksFor(templates: FixedTemplate[], date: string, makeId = newId): Task[] {
  const day = fromKey(date).getDay();
  return templates
    .filter((f) => f.weekdays.includes(day))
    .map((f) => ({
      id: makeId(),
      date,
      section: f.section,
      slot: f.slot,
      content: f.content,
      assignee: assigneeOn(f, day),
      kind: "고정",
      templateId: f.id,
    }));
}

type DayState = {
  tasks: Task[];
  generated: string[]; // 고정 업무를 이미 만든 날짜
  fixed: FixedTemplate[];
  startDate: string; // 업무보드를 쓰기 시작한 날. 이보다 앞선 날짜에는 업무를 만들지 않는다
};

// 그날 고정 업무를 아직 만들지 않았으면 만든다. 한 번 만든 날은 다시 건드리지 않는다.
export function ensureDay<S extends DayState>(s: S, day: string, makeId = newId): S {
  if (day < s.startDate || s.generated.includes(day)) return s;
  return { ...s, tasks: [...s.tasks, ...fixedTasksFor(s.fixed, day, makeId)], generated: [...s.generated, day] };
}

// 시작한 날부터 오늘까지 빠진 날의 고정 업무를 모두 만든다.
// 앱을 열지 않은 날의 업무도 생겨야, 그날 못 한 업무가 반복 체크에 남는다.
export function catchUp<S extends DayState>(s: S, today: string, makeId = newId): S {
  const made = new Set(s.generated);
  const missing: string[] = [];
  for (let d = s.startDate; d <= today; d = addDays(d, 1)) if (!made.has(d)) missing.push(d);
  if (!missing.length) return s;
  return {
    ...s,
    tasks: [...s.tasks, ...missing.flatMap((d) => fixedTasksFor(s.fixed, d, makeId))],
    generated: [...s.generated, ...missing],
  };
}

// 화면에서 날짜를 열 때. 지난 날짜는 이미 catchUp으로 만들어져 있으므로 새로 만들지 않고,
// 시작 전 날짜는 비워 둔다. 앞으로의 날짜만 미리 만들어 보여 준다.
export function openDay<S extends DayState>(s: S, day: string, today: string, makeId = newId): S {
  const upToToday = catchUp(s, today, makeId);
  return day > today ? ensureDay(upToToday, day, makeId) : upToToday;
}

// 고정 업무를 바꾼 뒤, 내일 이후로 이미 만들어 둔 날짜에 바뀐 내용을 반영한다.
// 오늘과 지난 날짜는 그대로 두고, 체크나 보고가 들어간 업무도 그대로 둔다.
export function applyTemplates(
  tasks: Task[],
  generated: string[],
  templates: FixedTemplate[],
  today: string,
  makeId = newId,
): Task[] {
  const future = generated.filter((d) => d > today);
  if (!future.length) return tasks;
  const untouched = (t: Task) => t.kind === "고정" && !t.doneAt && !t.report && !t.assigneeChanged && !t.edited;
  const kept = tasks.filter((t) => !(t.date > today && untouched(t)));
  const added = future.flatMap((d) =>
    fixedTasksFor(templates, d, makeId).filter(
      (n) => !kept.some((t) => t.date === d && t.templateId === n.templateId),
    ),
  );
  return [...kept, ...added];
}

// 보고 있는 날짜 이전에 생겼고, 그날 이전에 완료되지 않은 업무 = 반복 체크 목록
export function carryOver(tasks: Task[], view: string): Task[] {
  return tasks
    .filter((t) => t.date < view && !(t.doneAt && toKey(new Date(t.doneAt)) < view))
    .sort((a, b) => a.date.localeCompare(b.date));
}

// 요일 목록을 사람이 읽는 말로: 월~금, 매일, 월·수·금
export function weekdayLabel(days: number[]): string {
  const set = new Set(days);
  if (set.size === 7) return "매일";
  if (set.size === 0) return "요일 없음";
  if (set.size === 5 && WEEKDAYS.every((d) => set.has(d))) return "월~금";
  if (set.size === 6 && !set.has(0)) return "월~토";
  return WEEK_ORDER.filter((d) => set.has(d)).map((d) => WEEK[d]).join("·");
}
