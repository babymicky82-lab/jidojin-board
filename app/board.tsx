"use client";

import { useEffect, useMemo, useState } from "react";
import Consults, { type Consult, type TrainingLog } from "./consults";
import type { Student } from "./students";
import Schedule from "./schedule";
import Competitions, { COMPETITION_KEY } from "./competitions";
import FixedTasks from "./fixed-tasks";
import TaskViews, { type ViewMode } from "./task-views";
import { addMonths, weekOf } from "./lib/task-views";
import { StaffSettings } from "./owner";
import { DEFAULT_STAFF, OWNER, assigneeOptions, ownerName } from "./lib/staff";
import { activeNames, saveStudent } from "./lib/students";
import { asRecord, listOr, loadSaved, objectOr, type Loaded } from "./lib/storage";
import StorageWarning from "./storage-warning";
import Classes, { Absentees } from "./classes";
import StaffAttendance from "./staff-log";
import type { StaffLog } from "./lib/staff-log";
import type { ClassProgram, ClassRecord } from "./lib/classes";
import {
  DEFAULT_FIXED,
  SECTIONS,
  MAIN_SECTIONS,
  WEEK,
  addDays,
  applyTemplates,
  carryOver,
  daysBetween,
  catchUp,
  openDay,
  fixedTasksFor,
  fromKey,
  newId,
  pad,
  toKey,
  type FixedTemplate,
  type Section,
  type Task,
} from "./lib/tasks";

// ── 데이터 모양 ────────────────────────────────────────────
// 특이사항 한 줄: 그날 적은 내용과 담당자 (담당자가 없으면 빈 값)
type Remark = { id: string; date: string; text: string; assignee: string };

// 예전에 한 칸 글로 적은 특이사항을 날짜마다 한 줄로 옮긴다
const notesToRemarks = (notes: Record<string, string>): Remark[] =>
  Object.entries(notes)
    .filter(([, text]) => typeof text === "string" && text.trim())
    .map(([date, text]) => ({ id: `note-${date}`, date, text: text.trim(), assignee: "" }));

type BoardState = {
  tasks: Task[];
  notes: Record<string, string>; // 예전 특이사항 (한 칸 글). 지금은 remarks로 옮겨 보여 준다
  remarks: Remark[]; // 날짜별 특이사항 한 줄씩 (내용과 담당자)
  generated: string[]; // 고정 업무를 이미 만든 날짜
  startDate: string; // 업무보드를 쓰기 시작한 날
  fixed: FixedTemplate[]; // 실장님이 관리하는 고정 업무
  consults: Consult[]; // 선수단 단원·학부모 상담 기록
  logs: TrainingLog[]; // 단원 운동일지
  students: Student[]; // 단원 정보
  programs: ClassProgram[]; // 수업 체크할 수업 (스킬업 등)
  classRecords: ClassRecord[]; // 날짜별 수업 출석·지각·결석
  rollGroups: ClassProgram[]; // 출석부 반 (초등부·주니어시범단·선수단·취미반·품단증반·입시반·성인부)
  rollAdded: string[]; // 나중에 기본 반에 더한 반 중 이미 한 번 넣어 준 반 번호 (지운 반이 다시 생기지 않게)
  rollRecords: ClassRecord[]; // 날짜별 출석부 출석·지각·결석·이유
  staffLogs: StaffLog[]; // 위버지니어스 지도진 출근 날짜·시각·수업 내용
  staff: string[]; // 담당자 명단 (실장님이 담당자 설정에서 고친다)
};

const STORAGE_KEY = "jidojin-board-v1";

// 위버지니어스는 수업 출석 칸 없이 지도진 출근만 체크한다. 예전에 쌓인 출근 기록을 그대로 쓰려고 같은 번호를 쓴다
const WEAVER_ID = "p1";

// 처음 보여 줄 수업 예시 (요일·시간·신청 단원은 '수업 관리'에서 바꾼다)
const DEFAULT_PROGRAMS: ClassProgram[] = [
  { id: "p2", name: "스킬업", weekdays: [2, 4], time: "17:00 - 17:50", staff: "허코치", students: ["예시 단원", "예시 단원4", "예시 단원5"] },
];

// 출석부 반 예시 (요일·시간·단원은 '반 관리'에서 바꾼다)
const WEEKDAYS = [1, 2, 3, 4, 5];
const DEFAULT_ROLL: ClassProgram[] = [
  { id: "r1", name: "초등부", weekdays: WEEKDAYS, time: "15:00 - 15:50", staff: "허코치", students: ["예시 단원6", "예시 단원7", "예시 단원8"] },
  { id: "r2", name: "주니어시범단", weekdays: WEEKDAYS, time: "17:30 - 18:00", staff: "이감독", students: ["예시 단원2", "예시 단원3"] },
  { id: "r3", name: "선수단", weekdays: WEEKDAYS, time: "19:00 - 20:00", staff: "이감독", students: ["예시 단원", "예시 단원4", "예시 단원5"] },
  { id: "r4", name: "취미반", weekdays: [2, 4], time: "20:00 - 20:50", staff: "허코치", students: ["예시 단원9", "예시 단원10"] },
  { id: "r7", name: "품단증반", weekdays: [2, 4], time: "18:00 - 18:50", staff: "허코치", students: ["예시 단원11", "예시 단원12"] },
  { id: "r8", name: "입시반", weekdays: WEEKDAYS, time: "20:00 - 21:00", staff: "이감독", students: ["예시 단원13"] },
  { id: "r6", name: "성인부", weekdays: WEEKDAYS, time: "09:00 - 10:00", staff: "허코치", students: ["예시 회원3", "예시 회원4"] }, // 출석부 맨 끝에 보인다
];

// 출석부가 생긴 뒤에 더한 기본 반: 이미 저장된 기록이 있어도 한 번은 목록에 넣어 준다
const LATER_ROLL = ["r6", "r7", "r8"];
// 한 번만 하는 정리: 앞에 넣었던 성인부를 맨 끝으로 옮긴다
const ROLL_STEPS = [...LATER_ROLL, "r6-last"];
// 없앤 기본 반: 월·수·금 성인반(r5). 성인부로 합쳐서 저장된 기록에서도 뺀다 (지난 출석 기록은 그대로 남음)
const REMOVED_ROLL = ["r5"];
function addLaterRoll(groups: ClassProgram[], added: string[]) {
  groups = groups.filter((g) => !REMOVED_ROLL.includes(g.id));
  const extra = DEFAULT_ROLL.filter((g) => LATER_ROLL.includes(g.id) && !added.includes(g.id) && !groups.some((x) => x.id === g.id));
  let out = [...groups];
  // 새로 더한 반은 성인부 바로 앞에 넣는다 (성인부가 없으면 맨 끝)
  for (const g of extra) {
    const adult = out.findIndex((x) => x.id === "r6");
    if (g.id !== "r6" && adult >= 0) out.splice(adult, 0, g);
    else out.push(g);
  }
  if (!added.includes("r6-last")) out = [...out.filter((g) => g.id !== "r6"), ...out.filter((g) => g.id === "r6")];
  return out;
}

const labelDate = (k: string) => {
  const d = fromKey(k);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEK[d.getDay()]})`;
};
const stamp = (iso: string) => {
  const d = new Date(iso);
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

// 처음 열었을 때 보여 줄 예시: 어제 업무 중 하나는 미완료로 남겨 반복 체크를 보여 준다
// (예시가 주말에도 보이도록 첫 이틀은 요일과 상관없이 고정 업무를 모두 넣는다)
function seed(today: string): BoardState {
  const y = addDays(today, -1);
  const everyDay = DEFAULT_FIXED.map((f) => ({ ...f, weekdays: [0, 1, 2, 3, 4, 5, 6] }));
  const yTasks: Task[] = fixedTasksFor(everyDay, y).map((t, i): Task => {
    const done = new Date(fromKey(y));
    done.setHours(18 + Math.floor(i / 2), (i * 13) % 60);
    if (i === 4) return { ...t, report: "회원 상담이 길어져 진행 못 함 (전화 보고)" };
    return { ...t, doneAt: done.toISOString() };
  });
  yTasks.push({
    id: newId(),
    date: y,
    section: "수업",
    slot: "선발전 단원 9:00 - 10:00",
    content: "900도 회전발차기 체크리스트 진행",
    assignee: "이감독",
    kind: "추가",
  });
  return {
    tasks: [...yTasks, ...fixedTasksFor(everyDay, today)],
    notes: {},
    remarks: [{ id: "note-seed", date: y, text: "선발전 대비 연습 일정 학부모 공지 필요", assignee: "이감독" }],
    generated: [y, today],
    startDate: y,
    fixed: DEFAULT_FIXED,
    consults: [
      {
        id: newId(),
        date: y,
        target: "학부모",
        name: "예시 단원",
        counselor: "이감독",
        content: "선발전 준비로 귀가가 늦어지는 것에 대해 상담. 주 2회는 8시 귀가로 조정 희망.",
        followUp: "다음 주부터 화·목 8시 귀가로 조정, 코치진 공유",
        createdAt: new Date(fromKey(y).setHours(20, 10)).toISOString(),
      },
    ],
    logs: [
      {
        id: newId(),
        date: y,
        name: "예시 단원",
        writer: "허코치",
        condition: "좋음",
        content: "턴차기 720도 20회, 지정음원 연결 3세트",
        memo: "900도 착지 성공 3/10",
        createdAt: new Date(fromKey(y).setHours(21, 5)).toISOString(),
      },
    ],
    students: [
      {
        name: "예시 단원",
        school: "OO중학교 2학년",
        kakao: "example_kakao",
        note: "선발전 준비 중, 화·목 8시 귀가",
        parentPhone: "010-0000-0000 (어머니)",
        medical: "12/10 정형외과, 발목 염좌 · 2주 점프 금지",
      },
    ],
    programs: DEFAULT_PROGRAMS,
    classRecords: [],
    rollGroups: DEFAULT_ROLL,
    rollAdded: ROLL_STEPS,
    rollRecords: [],
    staffLogs: [],
    staff: DEFAULT_STAFF,
  };
}

// 저장된 기록을 읽는다. 읽지 못하면 원래 기록을 따로 보관하고 예시 데이터를 보여 준다 (lib/storage.ts)
function load(today: string): Loaded<BoardState> {
  return loadSaved(
    STORAGE_KEY,
    (parsed) => {
      const saved = asRecord(parsed);
      const generated = listOr<string>(saved.generated);
      return catchUp(
        {
          // 일부 칸이 빠진 기록(예전 버전 등)도 화면이 열리도록 빈 값으로 채운다
          tasks: listOr<Task>(saved.tasks),
          notes: objectOr<Record<string, string>>(saved.notes, {}),
          // 특이사항 줄이 생기기 전에 저장된 기록은 예전 특이사항 글을 한 줄씩 옮겨 준다 (예전 글도 그대로 보관)
          remarks: Array.isArray(saved.remarks)
            ? listOr<Remark>(saved.remarks)
            : notesToRemarks(objectOr<Record<string, string>>(saved.notes, {})),
          generated,
          // 시작한 날이 없던 예전 데이터는 처음 업무를 만든 날을 시작한 날로 본다
          startDate: typeof saved.startDate === "string" ? saved.startDate : ([...generated].sort()[0] ?? today),
          fixed: listOr<FixedTemplate>(saved.fixed, DEFAULT_FIXED), // 고정 업무 관리가 생기기 전에 저장된 데이터
          // 예전에 "실장"으로 적힌 상담자·작성자는 "실장님"으로 바꿔 보여 준다
          consults: listOr<Consult>(saved.consults).map((c) => ({ ...c, counselor: ownerName(c.counselor) })),
          logs: listOr<TrainingLog>(saved.logs).map((l) => ({ ...l, writer: ownerName(l.writer) })),
          students: listOr<Student>(saved.students),
          // 수업 체크가 생기기 전에 저장된 데이터는 예시로 채운다. 위버지니어스 수업 출석 칸은 없앴으므로 목록에서 뺀다 (출근 기록은 그대로)
          programs: listOr<ClassProgram>(saved.programs, DEFAULT_PROGRAMS).filter((p) => !p.name.includes("위버지니어스")),
          classRecords: listOr<ClassRecord>(saved.classRecords),
          // 출석부가 생기기 전에 저장된 데이터는 예시로 채우고, 나중에 더한 기본 반(성인부)은 한 번만 넣어 준다
          rollGroups: addLaterRoll(listOr<ClassProgram>(saved.rollGroups, DEFAULT_ROLL), listOr<string>(saved.rollAdded)),
          rollAdded: ROLL_STEPS,
          rollRecords: listOr<ClassRecord>(saved.rollRecords),
          staffLogs: listOr<StaffLog>(saved.staffLogs),
          staff: listOr<string>(saved.staff, DEFAULT_STAFF).filter((n) => typeof n === "string" && n.trim()),
        },
        today,
      );
    },
    () => seed(today),
  );
}

// ── 화면 ─────────────────────────────────────────────────
export default function Board() {
  const today = useMemo(() => toKey(new Date()), []);
  const [loaded] = useState(() => load(today));
  const [state, setState] = useState<BoardState>(loaded.data);
  const [view, setView] = useState(today);
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [reportText, setReportText] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null); // 업무 내용을 고치는 중인 줄
  const [editText, setEditText] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [showFixed, setShowFixed] = useState(false);
  const [showStaff, setShowStaff] = useState(false);
  const [mode, setMode] = useState<ViewMode>("day"); // 하루 업무 보기: 일간·주간·월간
  const [tab, setTab] = useState<"board" | "attendance" | "special" | "students" | "schedule" | "competitions">("board");
  const [scheduleKey, setScheduleKey] = useState(0);

  const board = state;
  const STAFF = board.staff.length ? board.staff : DEFAULT_STAFF; // 수업·출석부·출근 담당 지도진 선택지
  const ASSIGNEES = assigneeOptions(STAFF); // 업무 담당자 선택지

  useEffect(() => {
    // 원래 기록을 보관하지 못한 채 읽기에 실패했다면, 원래 기록을 지키기 위해 덮어쓰지 않는다
    if (!loaded.canSave) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state, loaded.canSave]);

  // 날짜를 옮길 때: 지난 날짜는 새로 만들지 않고, 앞으로의 날짜만 미리 만든다
  const goTo = (k: string) => {
    setView(k);
    setState((s) => openDay(s, k, today));
  };
  const beforeStart = view < board.startDate;
  // 화살표: 일간은 하루, 주간은 한 주, 월간은 한 달씩 옮긴다 (주간·월간은 앞날을 미리 만들지 않는다)
  const step = (n: number) => {
    if (mode === "day") goTo(addDays(view, n));
    else setView(mode === "week" ? addDays(view, 7 * n) : addMonths(view, n));
  };
  const week = weekOf(view);
  const rangeLabel =
    mode === "week"
      ? `${fromKey(week[0]).getMonth() + 1}월 ${fromKey(week[0]).getDate()}일 ~ ${fromKey(week[6]).getMonth() + 1}월 ${fromKey(week[6]).getDate()}일`
      : `${fromKey(view).getFullYear()}년 ${fromKey(view).getMonth() + 1}월`;
  const inRange = mode === "week" ? week.includes(today) : view.slice(0, 7) === today.slice(0, 7);

  const dayTasks = board.tasks.filter((t) => t.date === view);
  const carry = carryOver(board.tasks, view);
  const doneCount = dayTasks.filter((t) => t.doneAt).length;

  const update = (id: string, patch: Partial<Task>) =>
    setState((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));

  const toggleDone = (t: Task) => {
    if (t.doneAt) {
      if (confirm(`"${t.content}" 완료 체크를 취소할까요?`)) update(t.id, { doneAt: undefined });
    } else {
      update(t.id, { doneAt: checkTime(view) });
      setJustDone({ id: t.id, content: t.content });
    }
  };

  // 휴대폰에서 잘못 누른 완료 체크를 확인 창 없이 바로 되돌릴 수 있게, 체크 직후 5초 동안 안내를 띄운다
  const [justDone, setJustDone] = useState<{ id: string; content: string } | null>(null);
  useEffect(() => {
    if (!justDone) return;
    const timer = setTimeout(() => setJustDone(null), 5000);
    return () => clearTimeout(timer);
  }, [justDone]);
  const undoDone = () => {
    if (justDone) update(justDone.id, { doneAt: undefined });
    setJustDone(null);
  };

  // 업무 내용 저장: 비어 있으면 저장하지 않는다. 고정 업무는 그날 것만 바뀐다
  const saveContent = (t: Task) => {
    const content = editText.trim();
    if (content && content !== t.content) update(t.id, { content, edited: true });
    setEditingId(null);
  };

  const saveReport = (id: string) => {
    update(id, { report: reportText.trim() || undefined });
    setReportingId(null);
    setReportText("");
  };

  // 추가 지시·담당자 설정 칸 열고 닫기 (한 번에 하나만 열린다)
  const openPanel = (what: "add" | "staff") => {
    setShowFixed(false);
    setShowAdd((v) => (what === "add" ? !v : false));
    setShowStaff((v) => (what === "staff" ? !v : false));
  };

  // 표 안에서 바로 적기 (홍보·마케팅): 채널은 비워도 되고, 업무 내용이 있어야 넣는다
  const quickAdd = (form: FormData, section: Section) => {
    const content = String(form.get("content") || "").trim();
    if (!content) return;
    const task: Task = {
      id: newId(),
      date: view,
      section,
      slot: String(form.get("slot") || "").trim() || "직접 입력",
      content,
      assignee: String(form.get("assignee")),
      kind: "추가",
    };
    setState((s) => ({ ...s, tasks: [...s.tasks, task] }));
  };

  // 특이사항: 그날 한 줄씩 적고, 담당자를 고르거나 바꾸고, 지운다
  const dayRemarks = board.remarks.filter((r) => r.date === view);
  const addRemark = (form: FormData) => {
    const text = String(form.get("text") || "").trim();
    if (!text) return;
    const remark: Remark = { id: newId(), date: view, text, assignee: String(form.get("assignee") || "") };
    setState((s) => ({ ...s, remarks: [...s.remarks, remark] }));
  };
  const updateRemark = (id: string, assignee: string) =>
    setState((s) => ({ ...s, remarks: s.remarks.map((r) => (r.id === id ? { ...r, assignee } : r)) }));
  const removeRemark = (r: Remark) => {
    if (confirm(`특이사항 "${r.text}"을(를) 지울까요?`)) setState((s) => ({ ...s, remarks: s.remarks.filter((x) => x.id !== r.id) }));
  };

  const addTask = (form: FormData) => {
    const content = String(form.get("content") || "").trim();
    if (!content) return;
    const task: Task = {
      id: newId(),
      date: view,
      section: form.get("section") as Section,
      slot: String(form.get("slot") || "").trim() || "추가 지시",
      content,
      assignee: String(form.get("assignee")),
      kind: "추가",
    };
    setState((s) => ({ ...s, tasks: [...s.tasks, task] }));
    setShowAdd(false);
  };

  // 고정 업무를 바꾸면 내일 이후로 이미 열어 둔 날짜에도 바로 반영한다
  const saveFixed = (next: FixedTemplate[]) =>
    setState((s) => ({ ...s, fixed: next, tasks: applyTemplates(s.tasks, s.generated, next, today) }));

  const resetDemo = () => {
    // 되돌릴 수 없으므로 지워지는 것을 모두 알리고, 직접 "지우기"를 입력해야 진행한다
    const typed = prompt(
      "이 브라우저에 저장된 모든 기록이 지워지고 예시 데이터로 바뀝니다. 되돌릴 수 없습니다.\n\n" +
        "지워지는 것: 업무 체크·미완료 보고·특이사항, 고정 업무, 단원 정보(사진·연락처 포함), 수업 출석·출석부·지도진 출근, 상담 기록, 운동일지, 일정·계획, 대회 기록\n\n" +
        "계속하려면 아래에 지우기 라고 입력하세요.",
    );
    if (typed?.trim() !== "지우기") return;
    setState(seed(today));
    setView(today);
    localStorage.removeItem("jidojin-schedule-v1");
    localStorage.removeItem(COMPETITION_KEY);
    setScheduleKey((k) => k + 1);
  };

  const slots = Array.from(new Set(board.tasks.map((t) => t.slot)));

  // 업무 한 줄. 완료는 청, 미완료로 넘어온 줄은 홍으로 왼쪽 띠를 칠한다
  // 반복 체크에서 더 챙길 필요 없는 업무를 지운다 (그 업무가 생긴 날의 목록에서도 함께 빠진다)
  // 묻는 창(confirm)은 휴대폰 앱 안 브라우저 등에서 안 뜨고 바로 "취소"가 되는 일이 있어서, 화면 안에서 한 번 더 묻는다
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const removeTask = (t: Task) => {
    setState((s) => ({ ...s, tasks: s.tasks.filter((x) => x.id !== t.id) }));
    setDeletingId(null);
  };

  const renderRow = (t: Task, carried: boolean) => (
    <tr
      key={t.id}
      className={`border-b border-line last:border-b-0 ${t.doneAt ? "bg-chung-soft/60" : carried ? "bg-hong-soft/50" : ""}`}
    >
      {/* 반·시간 칸은 넓은 화면에서만 따로 보이고, 휴대폰에서는 업무 이름 위에 작게 붙는다 */}
      <td
        className={`hidden border-l-4 px-3 py-2.5 align-top text-sm font-medium text-mute sm:table-cell sm:whitespace-nowrap ${
          t.doneAt ? "border-chung" : carried ? "border-hong" : "border-transparent"
        }`}
      >
        {t.slot}
        {carried && (
          <div className="mt-1 text-xs font-semibold text-hong">
            {labelDate(t.date)}부터, {daysBetween(t.date, view) + 1}일째
          </div>
        )}
      </td>
      <td
        className={`border-l-4 px-3 py-2.5 align-top sm:border-l-0 ${
          t.doneAt ? "border-chung" : carried ? "border-hong" : "border-transparent"
        }`}
      >
        <div className="mb-1 text-xs text-mute sm:hidden">
          {t.slot}
          {carried && (
            <span className="font-semibold text-hong">
              {" "}· {labelDate(t.date)}부터 {daysBetween(t.date, view) + 1}일째
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          {t.kind === "추가" && <span className="rounded-md bg-chung-soft px-1.5 py-px text-xs font-bold text-chung-deep">추가</span>}
          {/* 2) 업무 내용 직접 고치기: 연필을 누르면 칸이 열리고, Enter나 저장으로 그날 업무에 반영한다 */}
          {editingId === t.id ? (
            <span className="flex min-w-60 flex-1 items-center gap-1.5">
              <input
                autoFocus
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") saveContent(t);
                  if (e.key === "Escape") setEditingId(null);
                }}
                aria-label="업무 내용"
                className="field flex-1 text-sm"
              />
              <button onClick={() => saveContent(t)} className="rounded-md bg-chung px-2.5 py-1 text-sm font-semibold text-paper hover:bg-chung-deep">
                저장
              </button>
              <button onClick={() => setEditingId(null)} className="px-1 text-sm text-mute">
                취소
              </button>
            </span>
          ) : (
            <>
              <span className={t.doneAt ? "text-mute line-through decoration-mute/60" : "font-medium"}>{t.content}</span>
              {!t.doneAt && (
                <button
                  onClick={() => {
                    setEditingId(t.id);
                    setEditText(t.content);
                  }}
                  className="text-xs text-mute hover:text-chung"
                  aria-label={`"${t.content}" 업무 내용 고치기`}
                  title="업무 내용 고치기 (이날 업무만 바뀝니다)"
                >
                  ✏️
                </button>
              )}
            </>
          )}
          {t.doneAt ? (
            <span className="text-sm text-mute">{t.assignee}</span>
          ) : (
            // 그날만 담당자를 바꾼다. 고정 업무에 정해 둔 담당자는 그대로라 다음 날은 원래대로 나온다
            <label className="flex items-center gap-1 text-sm text-mute">
              <span className="sr-only">담당자</span>
              <select
                value={t.assignee}
                onChange={(e) => update(t.id, { assignee: e.target.value, assigneeChanged: true })}
                className={`rounded-md border px-1.5 py-0.5 text-sm ${t.assigneeChanged ? "border-chung bg-chung-soft text-chung-deep" : "border-line bg-paper text-ink"}`}
                title="이날만 담당자 바꾸기"
              >
                {[...new Set([...ASSIGNEES, t.assignee])].map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
              {t.assigneeChanged && <span className="text-xs font-semibold text-chung-deep">이날만 변경</span>}
            </label>
          )}
        </div>
        {t.report && !t.doneAt && (
          <div className="mt-1.5 text-sm text-hong-deep">전화 보고: {t.report}</div>
        )}
        {reportingId === t.id && (
          <div className="mt-2 flex gap-2">
            <input
              autoFocus
              value={reportText}
              onChange={(e) => setReportText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && saveReport(t.id)}
              placeholder="전화로 보고받은 미완료 사유"
              className="field flex-1 text-sm"
            />
            <button onClick={() => saveReport(t.id)} className="rounded-md bg-chung px-3 py-1 text-sm font-semibold text-paper hover:bg-chung-deep">
              보고 저장
            </button>
            <button onClick={() => setReportingId(null)} className="px-2 py-1 text-sm text-mute">
              취소
            </button>
          </div>
        )}
      </td>
      <td className="px-2 py-2.5 align-top text-center whitespace-nowrap sm:px-3">
        <button
          onClick={() => toggleDone(t)}
          aria-pressed={!!t.doneAt}
          className={`w-20 rounded-md px-3 sm:w-24 py-1.5 text-sm font-semibold ${
            t.doneAt
              ? "bg-chung text-paper hover:bg-chung-deep"
              : "border-2 border-chung bg-paper text-chung-deep hover:bg-chung-soft"
          }`}
        >
          {t.doneAt ? "✓ 완료" : "완료 체크"}
        </button>
        {t.doneAt ? (
          <div className="mt-1 text-xs text-mute">{OWNER} {stamp(t.doneAt)}</div>
        ) : (
          <button
            onClick={() => {
              setReportingId(t.id);
              setReportText(t.report ?? "");
            }}
            className="mt-1 block w-full text-xs font-medium text-hong hover:underline"
          >
            미완료 보고
          </button>
        )}
        {carried && !t.doneAt && deletingId !== t.id && (
          <button
            onClick={() => setDeletingId(t.id)}
            className="mt-1.5 w-20 rounded-md border border-hong px-2 py-1 text-xs font-semibold text-hong hover:bg-hong-soft sm:w-24"
            aria-label={`"${t.content}" 반복 체크에서 삭제`}
          >
            🗑 삭제
          </button>
        )}
        {carried && !t.doneAt && deletingId === t.id && (
          <div role="alert" className="mt-1.5 rounded-md border border-hong bg-hong-soft p-2 text-left text-xs whitespace-normal">
            <p className="font-semibold text-hong-deep">정말 삭제할까요?</p>
            <p className="mt-0.5 text-mute">{labelDate(t.date)} 업무 목록에서도 빠지고, 되돌릴 수 없어요.</p>
            <div className="mt-1.5 flex gap-1.5">
              <button onClick={() => removeTask(t)} className="flex-1 rounded bg-hong px-2 py-1 font-semibold text-paper hover:bg-hong-deep">
                삭제
              </button>
              <button onClick={() => setDeletingId(null)} className="flex-1 rounded border border-line bg-paper px-2 py-1 text-mute hover:text-ink">
                취소
              </button>
            </div>
          </div>
        )}
      </td>
    </tr>
  );

  // 표 안의 구역 머리줄 (도복 띠처럼 먹색 띠)
  const bandRow = (label: string) => (
    <tr>
      <td colSpan={3} className="bg-chung-soft px-3 py-1.5 text-sm font-bold text-chung-deep">
        {label}
      </td>
    </tr>
  );

  const tabs = [
    ["board", "하루 업무"],
    ["attendance", "출석부"],
    ["special", "위버·스킬업"],
    ["students", "단원·상담"],
    ["schedule", "일정·계획"],
    ["competitions", "대회"],
  ] as const;
  // 탭마다 글자색을 다르게 해서 한눈에 구분한다 (흰 바탕에서 읽기 쉬운 진한 색)
  const TAB_COLORS: Record<(typeof tabs)[number][0], string> = {
    board: "#2563eb", // 파랑
    attendance: "#dc2626", // 빨강
    special: "#7c3aed", // 보라
    students: "#15803d", // 초록
    schedule: "#c2410c", // 주황
    competitions: "#be185d", // 분홍
  };

  // 출석부·위버·스킬업 화면 위쪽의 날짜 이동 줄
  const dateHeader = (label: string) => (
    <section className="flex items-center gap-x-1 pt-2 sm:gap-x-2">
      <button onClick={() => goTo(addDays(view, -1))} aria-label="전날" className="h-9 w-9 rounded-md text-lg hover:bg-chung-soft hover:text-chung-deep">
        ◀
      </button>
      <h1 className="font-display min-w-0 text-xl tracking-tight sm:text-4xl">
        {labelDate(view)} <span className="block text-sm text-mute sm:inline sm:text-2xl">{label}</span>
      </h1>
      <button onClick={() => goTo(addDays(view, 1))} aria-label="다음 날" className="h-9 w-9 rounded-md text-lg hover:bg-chung-soft hover:text-chung-deep">
        ▶
      </button>
      {view === today ? (
        <span className="text-sm text-mute">오늘</span>
      ) : (
        <button onClick={() => goTo(today)} className="text-sm font-semibold text-chung hover:underline">
          오늘로 돌아가기
        </button>
      )}
    </section>
  );

  // 스킬업 등 수업은 수업마다 따로 칸을 둔다. 한 칸에서 고치거나 지우거나 더한 내용은 전체 목록에 다시 끼워 넣는다
  const specialProps = {
    view,
    records: board.classRecords,
    staffList: STAFF,
    studentNames: board.students.map((s) => s.name),
    now: () => checkTime(view),
    onRecords: (classRecords: ClassRecord[]) => setState((s) => ({ ...s, classRecords })),
  };
  const replaceProgram = (id: string, next: ClassProgram[]) =>
    setState((s) => ({ ...s, programs: s.programs.flatMap((x) => (x.id === id ? next : [x])) }));

  const carryLeft = carry.filter((t) => !t.doneAt).length;

  return (
    <div className="min-h-screen bg-mat text-ink">
      <header className="border-b border-line bg-paper text-ink">
        <div className="mx-auto flex max-w-5xl flex-wrap items-end justify-between gap-x-6 gap-y-2 px-4 pt-3">
          <div className="flex items-center gap-3 pb-3">
            {/* 로고 그림에서 독수리 모양만 잘라 베이비블루로 보여 준다 */}
            <span className="relative block h-11 w-9 shrink-0 overflow-hidden" aria-hidden>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/airkick-logo-babyblue.png"
                alt=""
                className="absolute max-w-none"
                style={{ width: 122, left: -45, top: -28 }}
              />
            </span>
            <div className="leading-tight">
              <div className="font-display text-xl tracking-tight">지도진 업무보드</div>
              <div className="text-xs text-mute">Air Kick 태권도</div>
            </div>
          </div>
          <nav className="order-last grid w-full grid-cols-3 sm:order-none sm:flex sm:w-auto sm:gap-1" aria-label="화면 이동">
            {tabs.map(([k, label]) => (
              <button
                key={k}
                onClick={() => setTab(k)}
                aria-current={tab === k ? "page" : undefined}
                style={{ color: TAB_COLORS[k], borderColor: tab === k ? TAB_COLORS[k] : "transparent" }}
                className={`border-b-4 px-1 pt-1 pb-2 text-sm whitespace-nowrap sm:px-3 sm:pb-2.5 ${
                  tab === k ? "font-bold" : "font-semibold hover:underline"
                }`}
              >
                {label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <StorageWarning loaded={loaded} label="업무보드" />

      {/* 출석부: 반별 출석·지각·결석과 이유, 지각·결석자 확인 */}
      {tab === "attendance" && (
        <main className="mx-auto max-w-5xl space-y-5 px-4 py-6">
          {dateHeader("출석부")}

          <Absentees
            view={view}
            programs={board.rollGroups}
            records={board.rollRecords}
            onRecords={(rollRecords) => setState((s) => ({ ...s, rollRecords }))}
            byTime={false}
          />

          <Classes
            title="출석부"
            unit="반"
            byTime={false}
            view={view}
            programs={board.rollGroups}
            records={board.rollRecords}
            staffList={STAFF}
            studentNames={activeNames(board.students)}
            now={() => checkTime(view)}
            onPrograms={(rollGroups) => setState((s) => ({ ...s, rollGroups }))}
            onRecords={(rollRecords) => setState((s) => ({ ...s, rollRecords }))}
          />
        </main>
      )}

      {/* 위버지니어스: 지도진 출근만 / 스킬업 등: 수업마다 단독 칸으로 출석·지각·결석과 담당 지도진을 체크한다 */}
      {tab === "special" && (
        <main className="mx-auto max-w-5xl space-y-5 px-4 py-6">
          {dateHeader("위버·스킬업")}
          <StaffAttendance
            view={view}
            classId={WEAVER_ID}
            className="위버지니어스"
            staffList={STAFF}
            logs={board.staffLogs}
            onLogs={(staffLogs) => setState((s) => ({ ...s, staffLogs }))}
          />
          {board.programs.length === 0 ? (
            <Classes {...specialProps} title="스킬업" programs={[]} onPrograms={(programs) => setState((s) => ({ ...s, programs }))} />
          ) : (
            board.programs.map((p) => (
              <Classes key={p.id} {...specialProps} title={p.name} programs={[p]} onPrograms={(next) => replaceProgram(p.id, next)} />
            ))
          )}
        </main>
      )}

      {/* 단원 관리·상담 기록·운동일지: 하루 업무에서 따로 떼어 낸 단독 화면 */}
      {tab === "students" && (
        <main className="mx-auto max-w-5xl space-y-5 px-4 py-6">
          {dateHeader("단원·상담")}
          <Consults
            view={view}
            writers={[OWNER, ...STAFF]}
            consults={board.consults}
            logs={board.logs}
            students={board.students}
            onAddConsult={(c) =>
              setState((s) => ({
                ...s,
                consults: [...s.consults, { ...c, id: newId(), date: view, createdAt: checkTime(view) }],
              }))
            }
            onDeleteConsult={(id) => setState((s) => ({ ...s, consults: s.consults.filter((c) => c.id !== id) }))}
            onAddLog={(l) =>
              setState((s) => ({
                ...s,
                logs: [...s.logs, { ...l, id: newId(), date: view, createdAt: checkTime(view) }],
              }))
            }
            onDeleteLog={(id) => setState((s) => ({ ...s, logs: s.logs.filter((l) => l.id !== id) }))}
            onSaveStudent={(st, oldName) =>
              // 이름이 다른 단원과 겹치면 저장하지 않는다 (입력 폼에서 먼저 안내한다)
              setState((s) => saveStudent(s, st, oldName))
            }
          />
        </main>
      )}

      {tab === "schedule" && (
        <Schedule
          key={scheduleKey}
          onOpenDay={(k) => {
            goTo(k);
            setTab("board");
          }}
        />
      )}

      {tab === "competitions" && <Competitions key={scheduleKey} studentNames={activeNames(board.students)} />}

      <main className={`mx-auto max-w-5xl space-y-5 px-4 py-6 ${tab === "board" ? "" : "hidden"}`}>
        {/* 날짜와 진행 막대: 업무 한 줄이 사선 하나. 완료하면 청색으로 찬다 */}
        <section className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 pt-2">
          <div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => step(-1)}
                aria-label={mode === "day" ? "전날" : mode === "week" ? "지난주" : "지난달"}
                className="h-9 w-9 rounded-md text-lg hover:bg-chung-soft hover:text-chung-deep"
              >
                ◀
              </button>
              <h1 className="font-display text-3xl tracking-tight whitespace-nowrap sm:text-5xl">{mode === "day" ? labelDate(view) : rangeLabel}</h1>
              <button
                onClick={() => step(1)}
                aria-label={mode === "day" ? "다음 날" : mode === "week" ? "다음 주" : "다음 달"}
                className="h-9 w-9 rounded-md text-lg hover:bg-chung-soft hover:text-chung-deep"
              >
                ▶
              </button>
            </div>
            <div className="mt-1 h-5 pl-10 text-sm">
              {(mode === "day" ? view === today : inRange) ? (
                <span className="text-mute">{mode === "day" ? "오늘" : mode === "week" ? "이번 주" : "이번 달"}</span>
              ) : (
                <button onClick={() => (mode === "day" ? goTo(today) : setView(today))} className="font-semibold text-chung hover:underline">
                  {mode === "day" ? "오늘로" : mode === "week" ? "이번 주로" : "이번 달로"} 돌아가기
                </button>
              )}
            </div>
          </div>

          {/* 보기 바꾸기 */}
          <div role="group" aria-label="업무 보기" className="flex overflow-hidden rounded-md border border-chung text-sm font-semibold">
            {(
              [
                ["day", "일간"],
                ["week", "주간"],
                ["month", "월간"],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                aria-pressed={mode === m}
                onClick={() => {
                  setMode(m);
                  if (m === "day") goTo(view);
                }}
                className={`px-4 py-1.5 ${mode === m ? "bg-chung text-paper" : "bg-paper text-chung-deep hover:bg-chung-soft"}`}
              >
                {label}
              </button>
            ))}
          </div>

          {mode === "day" && (
          <div className="min-w-64 flex-1 sm:max-w-sm">
            <div className="flex h-7 gap-1.5 px-3" role="img" aria-label={`업무 ${dayTasks.length}건 중 ${doneCount}건 완료`}>
              {dayTasks.map((t) => (
                <span key={t.id} className={`kick-stripe flex-1 ${t.doneAt ? "bg-chung" : "bg-line"}`} />
              ))}
            </div>
            <div className="mt-2 flex justify-between gap-4 text-sm">
              <span>
                <b className="font-display text-lg text-chung">{doneCount}</b>
                <span className="text-mute"> / {dayTasks.length}건 완료</span>
              </span>
              <span className={carryLeft ? "font-semibold text-hong" : "text-mute"}>반복 체크 {carryLeft}건 남음</span>
            </div>
          </div>
          )}
        </section>

        {mode !== "day" && (
          <TaskViews
            mode={mode}
            view={view}
            today={today}
            board={board}
            onPickDay={(d) => {
              setMode("day");
              goTo(d);
            }}
          />
        )}

        {mode === "day" && (
          <>

        {/* 미완료 반복 체크 */}
        {carry.length > 0 && (
          <section className="bg-paper" style={{ borderTop: "3px solid var(--color-hong)" }}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 px-4 pt-3 pb-2">
              <h2 className="font-display text-xl text-hong">미완료 반복 체크</h2>
              <p className="text-sm text-mute">완료할 때까지 매일 여기에 남습니다</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <tbody>{carry.map((t) => renderRow(t, true))}</tbody>
              </table>
            </div>
          </section>
        )}

        {/* 오늘의 업무 표 */}
        <section className="panel">
          <div className="flex items-center justify-between px-4 pt-3 pb-2">
            <h2 className="font-display text-xl">하루 업무와 진행 상황</h2>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setShowFixed((v) => !v);
                  setShowAdd(false);
                  setShowStaff(false);
                }}
                aria-expanded={showFixed}
                className="rounded-md px-3 py-1.5 text-sm font-semibold text-chung hover:bg-chung-soft"
              >
                고정 업무 관리
              </button>
              <button
                onClick={() => openPanel("staff")}
                aria-expanded={showStaff}
                className="rounded-md px-3 py-1.5 text-sm font-semibold text-chung hover:bg-chung-soft"
              >
                담당자 설정
              </button>
              <button
                onClick={() => openPanel("add")}
                aria-expanded={showAdd}
                className="rounded-md bg-chung px-3 py-1.5 text-sm font-semibold text-paper hover:bg-chung-deep"
              >
                {showAdd ? "닫기" : "+ 추가 지시"}
              </button>
            </div>
          </div>

          {showFixed && (
            <FixedTasks
              templates={board.fixed}
              assignees={ASSIGNEES}
              onChange={saveFixed}
              onClose={() => setShowFixed(false)}
            />
          )}

          {showStaff && (
            <StaffSettings
              staff={STAFF}
              onChange={(staff) => setState((s) => ({ ...s, staff }))}
              onClose={() => setShowStaff(false)}
            />
          )}

          {showAdd && (
            <form action={addTask} className="flex flex-wrap items-end gap-2 border-y border-line bg-mat px-4 py-3 text-sm">
              <label className="flex flex-col gap-1">
                구분
                <select name="section" className="field">
                  {SECTIONS.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                반·시간 / 채널
                <input name="slot" list="slots" placeholder="예: 선수단 7:00 - 8:00" className="field" />
                <datalist id="slots">
                  {slots.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </label>
              <label className="flex min-w-60 flex-1 flex-col gap-1">
                지시 내용
                <input name="content" required placeholder="예: 대회 신청서 학부모 회수" className="field" />
              </label>
              <label className="flex flex-col gap-1">
                담당자
                <select name="assignee" className="field">
                  {ASSIGNEES.map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
              </label>
              <button className="rounded-md bg-chung px-4 py-1.5 font-semibold text-paper hover:bg-chung-deep">지시 등록</button>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="w-full border-collapse sm:min-w-[36rem]">
              <thead>
                <tr className="border-b border-line text-xs text-mute">
                  <th className="hidden w-56 px-3 py-2 text-left font-semibold sm:table-cell">반·시간</th>
                  <th className="px-3 py-2 text-left font-semibold">업무 내용과 담당자</th>
                  <th className="w-32 px-3 py-2 font-semibold">{OWNER} 체크</th>
                </tr>
              </thead>
              {SECTIONS.map((sec) => {
                const rows = dayTasks.filter((t) => t.section === sec);
                // 구매·상담 같은 구분은 그날 업무가 있을 때만 칸을 보여 준다
                if (!rows.length && !MAIN_SECTIONS.includes(sec)) return null;
                return (
                  <tbody key={sec}>
                    {bandRow(sec)}
                    {rows.length ? (
                      rows.map((t) => renderRow(t, false))
                    ) : (
                      <tr>
                        <td colSpan={3} className="px-3 py-3 text-sm text-mute">
                          {beforeStart
                            ? `업무보드를 쓰기 시작한 ${labelDate(board.startDate)} 이전이라 기록이 없습니다.`
                            : sec === "홍보·마케팅"
                              ? "이날 홍보·마케팅 업무가 없습니다. 아래 칸에 바로 적어 넣을 수 있어요."
                              : `이날 ${sec} 업무가 없습니다. 위의 추가 지시로 넣을 수 있어요.`}
                        </td>
                      </tr>
                    )}
                    {/* 홍보·마케팅은 표 안에서 바로 적어 넣는다 */}
                    {sec === "홍보·마케팅" && !beforeStart && (
                      <tr className="border-t border-line bg-mat/60">
                        <td colSpan={3} className="px-3 py-2">
                          <form action={(form) => quickAdd(form, "홍보·마케팅")} className="flex flex-wrap items-center gap-2 text-sm">
                            <span className="font-semibold text-chung-deep">+ 바로 적기</span>
                            <input name="slot" list="marketing-slots" placeholder="채널 (예: 인스타그램)" aria-label="홍보 채널" className="field w-44" />
                            <datalist id="marketing-slots">
                              {Array.from(new Set(board.tasks.filter((t) => t.section === "홍보·마케팅").map((t) => t.slot))).map((x) => (
                                <option key={x} value={x} />
                              ))}
                            </datalist>
                            <input name="content" required placeholder="홍보·마케팅 업무 내용" aria-label="홍보·마케팅 업무 내용" className="field min-w-48 flex-1" />
                            <select name="assignee" aria-label="담당자" className="field">
                              {ASSIGNEES.map((a) => (
                                <option key={a}>{a}</option>
                              ))}
                            </select>
                            <button className="rounded-md bg-chung px-3 py-1.5 font-semibold text-paper hover:bg-chung-deep">넣기</button>
                          </form>
                        </td>
                      </tr>
                    )}
                  </tbody>
                );
              })}
              <tbody>
                {bandRow("특이사항")}
                {dayRemarks.map((r) => (
                  <tr key={r.id} className="border-b border-line">
                    <td colSpan={2} className="px-3 py-2.5 text-sm whitespace-pre-wrap">
                      {r.text}
                    </td>
                    <td className="px-2 py-2 text-center whitespace-nowrap sm:px-3">
                      <select
                        value={r.assignee}
                        onChange={(e) => updateRemark(r.id, e.target.value)}
                        aria-label="특이사항 담당자"
                        className="rounded-md border border-line bg-paper px-1.5 py-0.5 text-sm"
                      >
                        <option value="">담당 없음</option>
                        {[...new Set([...ASSIGNEES, ...(r.assignee ? [r.assignee] : [])])].map((a) => (
                          <option key={a}>{a}</option>
                        ))}
                      </select>
                      <button
                        onClick={() => removeRemark(r)}
                        className="ml-2 text-xs text-mute hover:text-hong"
                        aria-label={`특이사항 "${r.text.slice(0, 10)}" 지우기`}
                      >
                        지우기
                      </button>
                    </td>
                  </tr>
                ))}
                {!beforeStart && (
                  <tr className="bg-mat/60">
                    <td colSpan={3} className="px-3 py-2">
                      <form action={addRemark} className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-semibold text-chung-deep">+ 바로 적기</span>
                        <input name="text" required placeholder="특이사항과 전달사항" aria-label="특이사항" className="field min-w-48 flex-1" />
                        <select name="assignee" aria-label="담당자" className="field">
                          <option value="">담당 없음</option>
                          {ASSIGNEES.map((a) => (
                            <option key={a}>{a}</option>
                          ))}
                        </select>
                        <button className="rounded-md bg-chung px-3 py-1.5 font-semibold text-paper hover:bg-chung-deep">넣기</button>
                      </form>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
          </>
        )}

        <div className="space-y-1 text-center text-xs text-mute">
          <p>화면 시안입니다. 데이터는 이 브라우저에만 저장되며, 다른 기기와 공유되지 않습니다.</p>
          {/* 모든 기록을 지우는 버튼이라 머리줄에서 빼고 맨 아래에 둔다 */}
          <button onClick={resetDemo} className="text-hong underline-offset-2 hover:underline">
            모든 기록 지우고 예시 데이터로 되돌리기
          </button>
        </div>
      </main>

      {/* 완료 체크 직후 되돌리기 안내 (화면 아래 가운데) */}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex justify-center px-4">
        {justDone && (
          <div className="pointer-events-auto flex max-w-md items-center gap-3 rounded-xl bg-ink px-4 py-3 text-sm text-paper shadow-lg">
            <span className="min-w-0 truncate">
              <b className="text-chung-soft">완료 체크</b> · {justDone.content}
            </span>
            <button onClick={undoDone} className="shrink-0 rounded-md border border-paper/40 px-2.5 py-1 font-semibold hover:bg-paper hover:text-ink">
              되돌리기
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// 보고 있는 날짜에 체크하면 그 날짜의 현재 시각으로 기록한다 (시안에서 날짜 이동 테스트용)
function checkTime(view: string) {
  const now = new Date();
  const d = fromKey(view);
  d.setHours(now.getHours(), now.getMinutes(), now.getSeconds());
  return d.toISOString();
}
