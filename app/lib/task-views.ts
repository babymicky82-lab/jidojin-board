// 하루 업무를 주간·월간으로 모아 보는 계산 규칙.
// (node 내장 테스트가 그대로 읽을 수 있도록 enum 같은 TS 전용 문법은 쓰지 않는다)
import { addDays, fixedTasksFor, fromKey, toKey, type FixedTemplate, type Task } from "./tasks.ts";

type BoardLike = { tasks: Task[]; generated: string[]; fixed: FixedTemplate[]; startDate: string };

// 하루 요약: 그날 업무, 완료 수, 아직 업무가 안 만들어진 앞날이면 고정 업무로 미리 보여 주는지(planned)
export type DayOverview = { date: string; tasks: Task[]; done: number; planned: boolean };

export function dayOverview(b: BoardLike, date: string, today: string): DayOverview {
  if (date < b.startDate) return { date, tasks: [], done: 0, planned: false };
  // 이미 만들어진 날은 실제 업무를, 아직이면 고정 업무를 미리 보여 준다
  const made = b.generated.includes(date) || date <= today;
  const tasks = made ? b.tasks.filter((t) => t.date === date) : fixedTasksFor(b.fixed, date, () => `plan-${date}`);
  // 내일부터는 미리 만들어 둔 날이라도 "예정"으로 보고 합계에서 뺀다
  const planned = date > today;
  return { date, tasks, done: planned ? 0 : tasks.filter((t) => t.doneAt).length, planned };
}

// 보고 있는 날이 들어 있는 주 (월요일부터 일요일까지)
export function weekOf(view: string): string[] {
  const back = (fromKey(view).getDay() + 6) % 7; // 월요일이면 0
  const monday = addDays(view, -back);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

// 보고 있는 날이 들어 있는 달의 달력 칸. 월요일부터 시작하고, 앞뒤 빈칸은 null
export function monthGrid(view: string): (string | null)[] {
  const d = fromKey(view);
  const first = new Date(d.getFullYear(), d.getMonth(), 1);
  const days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7;
  const cells: (string | null)[] = Array(lead).fill(null);
  for (let i = 0; i < days; i++) cells.push(toKey(new Date(d.getFullYear(), d.getMonth(), i + 1)));
  while (cells.length % 7) cells.push(null);
  return cells;
}

// 앞뒤 달로 옮기기 (31일처럼 없는 날은 그 달 마지막 날로)
export function addMonths(view: string, n: number): string {
  const d = fromKey(view);
  const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate();
  return toKey(new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), last)));
}

// 여러 날 합계: 지난 날·오늘 업무만 센다 (앞날의 예정은 빼고)
export function rangeTotals(days: DayOverview[]): { total: number; done: number; left: number } {
  const real = days.filter((d) => !d.planned);
  const total = real.reduce((n, d) => n + d.tasks.length, 0);
  const done = real.reduce((n, d) => n + d.done, 0);
  return { total, done, left: total - done };
}
