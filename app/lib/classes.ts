// 수업 체크 규칙: 위버지니어스·스킬업처럼 신청 단원이 정해진 수업의 출석·지각·결석을 날짜별로 남긴다.
// (node 내장 테스트가 그대로 읽을 수 있도록 enum 같은 TS 전용 문법은 쓰지 않는다)
import { fromKey } from "./tasks.ts";

export type Mark = "출석" | "지각" | "결석";
export const MARKS: Mark[] = ["출석", "지각", "결석"];

// 수업 하나: 실장님이 관리한다
export type ClassProgram = {
  id: string;
  name: string; // 예: 위버지니어스, 스킬업
  weekdays: number[]; // 수업 요일 (0=일 ~ 6=토)
  time: string; // 예: 16:00 - 16:50
  staff: string; // 담당 지도진
  students: string[]; // 신청 단원 이름
};

// 하루 한 수업의 체크 기록
export type ClassRecord = {
  id: string; // `${date}:${classId}`
  date: string;
  classId: string;
  staff: string; // 그날 실제 담당한 지도진 (기본은 수업 담당)
  marks: Record<string, Mark>; // 단원 이름 → 출석·지각·결석
  checkedAt?: string; // 마지막으로 체크한 시각
  reasons?: Record<string, string>; // 단원 이름 → 결석·지각 이유
  followed?: Record<string, boolean>; // 단원 이름 → 지각·결석을 확인(연락)했는지
};

export const recordId = (date: string, classId: string) => `${date}:${classId}`;

// 그날 요일에 열리는 수업만, 시간 순서로
// byTime이 false면 시간순이 아니라 목록에 적힌 순서대로 보여 준다 (출석부: 성인부를 맨 끝에)
export function classesOn(programs: ClassProgram[], date: string, byTime = true): ClassProgram[] {
  const day = fromKey(date).getDay();
  const held = programs.filter((p) => p.weekdays.includes(day));
  return byTime ? held.sort((a, b) => a.time.localeCompare(b.time)) : held;
}

// 한 단원의 출석 표시를 바꾼다. 같은 표시를 다시 누르면 지운다(체크 전으로).
export function setMark(
  records: ClassRecord[],
  program: ClassProgram,
  date: string,
  student: string,
  mark: Mark,
  at: string,
): ClassRecord[] {
  const id = recordId(date, program.id);
  const old = records.find((r) => r.id === id);
  const marks = { ...(old?.marks ?? {}) };
  if (marks[student] === mark) delete marks[student];
  else marks[student] = mark;
  // 출석으로 바꾸거나 지우면, 그 단원의 결석·지각 이유와 확인 표시도 지운다
  const reasons = { ...(old?.reasons ?? {}) };
  const followed = { ...(old?.followed ?? {}) };
  if (marks[student] !== "지각" && marks[student] !== "결석") {
    delete reasons[student];
    delete followed[student];
  }
  const next: ClassRecord = {
    ...old,
    id,
    date,
    classId: program.id,
    staff: old?.staff ?? program.staff,
    marks,
    reasons,
    followed,
    checkedAt: at,
  };
  return old ? records.map((r) => (r.id === id ? next : r)) : [...records, next];
}

// 그날 담당 지도진을 바꾼다 (대신 들어간 경우)
export function setStaff(records: ClassRecord[], program: ClassProgram, date: string, staff: string): ClassRecord[] {
  const id = recordId(date, program.id);
  const old = records.find((r) => r.id === id);
  const next: ClassRecord = old ? { ...old, staff } : { id, date, classId: program.id, staff, marks: {} };
  return old ? records.map((r) => (r.id === id ? next : r)) : [...records, next];
}

// 하루 한 수업의 출석 수
export function countMarks(record: ClassRecord | undefined, students: string[]) {
  const c = { 출석: 0, 지각: 0, 결석: 0, 미체크: 0 };
  for (const s of students) {
    const m = record?.marks[s];
    if (m) c[m]++;
    else c.미체크++;
  }
  return c;
}

// 한 달 동안 수업별·단원별 출석 기록 (출석한 날, 지각한 날, 결석한 날, 그날 담당)
export type MonthLine = { student: string; 출석: string[]; 지각: string[]; 결석: string[]; 이유: Record<string, string> };
export function monthSummary(records: ClassRecord[], program: ClassProgram, month: string) {
  const days = records
    .filter((r) => r.classId === program.id && r.date.startsWith(month))
    .sort((a, b) => a.date.localeCompare(b.date));
  const names = [...new Set([...program.students, ...days.flatMap((r) => Object.keys(r.marks))])];
  const lines: MonthLine[] = names.map((student) => {
    const line: MonthLine = { student, 출석: [], 지각: [], 결석: [], 이유: {} };
    for (const r of days) {
      const m = r.marks[student];
      if (m) line[m].push(r.date);
      const why = r.reasons?.[student];
      if (why && m !== "출석") line.이유[r.date] = why;
    }
    return line;
  });
  return { lines, staffByDay: days.map((r) => ({ date: r.date, staff: r.staff })) };
}

// 결석·지각 이유를 적는다 (빈 칸이면 지운다)
export function setReason(records: ClassRecord[], date: string, classId: string, student: string, reason: string): ClassRecord[] {
  return records.map((r) => {
    if (r.id !== recordId(date, classId)) return r;
    const reasons = { ...(r.reasons ?? {}) };
    if (reason.trim()) reasons[student] = reason;
    else delete reasons[student];
    return { ...r, reasons };
  });
}

// 지각·결석자를 확인(연락)했는지 표시를 바꾼다
export function toggleFollowed(records: ClassRecord[], date: string, classId: string, student: string): ClassRecord[] {
  return records.map((r) => {
    if (r.id !== recordId(date, classId)) return r;
    const followed = { ...(r.followed ?? {}) };
    if (followed[student]) delete followed[student];
    else followed[student] = true;
    return { ...r, followed };
  });
}

// 그날 지각·결석한 단원 목록 (지각·결석자 체크란)
export type Issue = { program: ClassProgram; student: string; mark: "지각" | "결석"; reason: string; followed: boolean };
export function issuesOn(programs: ClassProgram[], records: ClassRecord[], date: string, byTime = true): Issue[] {
  const out: Issue[] = [];
  for (const p of classesOn(programs, date, byTime)) {
    const r = records.find((x) => x.id === recordId(date, p.id));
    if (!r) continue;
    for (const s of p.students) {
      const m = r.marks[s];
      if (m === "지각" || m === "결석") {
        out.push({ program: p, student: s, mark: m, reason: r.reasons?.[s] ?? "", followed: !!r.followed?.[s] });
      }
    }
  }
  return out;
}
