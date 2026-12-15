"use client";

import { useEffect, useMemo, useState } from "react";
import Consults, { type Consult, type TrainingLog } from "./consults";
import type { Student } from "./students";
import Schedule from "./schedule";
import Competitions, { COMPETITION_KEY } from "./competitions";

// ── 데이터 모양 ────────────────────────────────────────────
type Section = "수업" | "홍보·마케팅";
type Kind = "고정" | "추가";

type Task = {
  id: string;
  date: string; // YYYY-MM-DD, 업무가 처음 생긴 날
  section: Section;
  slot: string; // 반·시간 또는 채널
  content: string;
  assignee: string;
  kind: Kind;
  doneAt?: string; // 실장이 완료 체크한 시각 (ISO)
  report?: string; // 미완료 시 전화 보고 내용
};

type BoardState = {
  tasks: Task[];
  notes: Record<string, string>; // 날짜별 특이사항
  generated: string[]; // 고정 업무를 이미 만든 날짜
  consults: Consult[]; // 선수단 단원·학부모 상담 기록
  logs: TrainingLog[]; // 단원 운동일지
  students: Student[]; // 단원 정보
};

const STORAGE_KEY = "jidojin-board-v1";
const SECTIONS: Section[] = ["수업", "홍보·마케팅"];
const ASSIGNEES = ["이감독", "김코치", "이감독, 김코치"];

// 매일 반복되는 고정 업무 (시안용 예시)
const FIXED: Omit<Task, "id" | "date" | "kind">[] = [
  { section: "수업", slot: "주니어시범단 5:30 - 6:00", content: "회전발차기 축 만들기", assignee: "이감독" },
  { section: "수업", slot: "주니어시범단·선수단 6:00 - 7:00", content: "턴차기 회전발 기본기", assignee: "이감독, 김코치" },
  { section: "수업", slot: "선수단 7:00 - 8:00", content: "지정음원 반복 연습", assignee: "이감독, 김코치" },
  { section: "수업", slot: "선수단 8:00 - 9:00", content: "본인 지정 연결기 반복 훈련", assignee: "이감독, 김코치" },
  { section: "수업", slot: "예비 고3·성인부 9:00 - 10:00", content: "고려품새 기본·집중 훈련", assignee: "김코치" },
  { section: "홍보·마케팅", slot: "SNS 선수단", content: "훈련 편집 영상 업로드", assignee: "김코치" },
  { section: "홍보·마케팅", slot: "SNS 시범단", content: "시범단 영상 업로드", assignee: "이감독" },
];

// ── 날짜 도우미 ────────────────────────────────────────────
const pad = (n: number) => String(n).padStart(2, "0");
const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = (k: string) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (k: string, n: number) => {
  const d = fromKey(k);
  d.setDate(d.getDate() + n);
  return toKey(d);
};
const daysBetween = (a: string, b: string) =>
  Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 86400000);
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
const labelDate = (k: string) => {
  const d = fromKey(k);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEK[d.getDay()]})`;
};
const stamp = (iso: string) => {
  const d = new Date(iso);
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

let seq = 0;
const newId = () => `${Date.now().toString(36)}-${(seq++).toString(36)}`;

const fixedFor = (date: string): Task[] =>
  FIXED.map((f) => ({ ...f, id: newId(), date, kind: "고정" }));

// 처음 열었을 때 보여 줄 예시: 어제 업무 중 하나는 미완료로 남겨 반복 체크를 보여 준다
function seed(today: string): BoardState {
  const y = addDays(today, -1);
  const yTasks: Task[] = fixedFor(y).map((t, i): Task => {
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
    tasks: [...yTasks, ...fixedFor(today)],
    notes: { [y]: "선발전 대비 연습 일정 학부모 공지 필요" },
    generated: [y, today],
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
        writer: "김코치",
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
  };
}

function ensureDay(s: BoardState, day: string): BoardState {
  if (s.generated.includes(day)) return s;
  return { ...s, tasks: [...s.tasks, ...fixedFor(day)], generated: [...s.generated, day] };
}

function load(today: string): BoardState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as BoardState;
      return ensureDay(
        { ...saved, consults: saved.consults ?? [], logs: saved.logs ?? [], students: saved.students ?? [] },
        today,
      );
    }
  } catch {}
  return seed(today);
}

// ── 화면 ─────────────────────────────────────────────────
export default function Board() {
  const today = useMemo(() => toKey(new Date()), []);
  const [state, setState] = useState<BoardState>(() => load(today));
  const [view, setView] = useState(today);
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [reportText, setReportText] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [tab, setTab] = useState<"board" | "schedule" | "competitions">("board");
  const [scheduleKey, setScheduleKey] = useState(0);

  const board = state;

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  // 날짜를 옮길 때, 그날 고정 업무가 아직 없으면 만든다
  const goTo = (k: string) => {
    setView(k);
    setState((s) => ensureDay(s, k));
  };

  const dayTasks = board.tasks.filter((t) => t.date === view);
  const carry = board.tasks
    .filter((t) => t.date < view && !doneBefore(t, view))
    .sort((a, b) => a.date.localeCompare(b.date));
  const doneCount = dayTasks.filter((t) => t.doneAt).length;

  const update = (id: string, patch: Partial<Task>) =>
    setState((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));

  const toggleDone = (t: Task) => {
    if (t.doneAt) {
      if (confirm(`"${t.content}" 완료 체크를 취소할까요?`)) update(t.id, { doneAt: undefined });
    } else {
      update(t.id, { doneAt: checkTime(view) });
    }
  };

  const saveReport = (id: string) => {
    update(id, { report: reportText.trim() || undefined });
    setReportingId(null);
    setReportText("");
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

  const resetDemo = () => {
    if (!confirm("예시 데이터로 처음부터 다시 시작할까요? 지금까지 체크한 내용이 지워집니다.")) return;
    setState(seed(today));
    setView(today);
    localStorage.removeItem("jidojin-schedule-v1");
    localStorage.removeItem(COMPETITION_KEY);
    setScheduleKey((k) => k + 1);
  };

  const slots = Array.from(new Set(board.tasks.map((t) => t.slot)));

  // 업무 한 줄. 완료는 청, 미완료로 넘어온 줄은 홍으로 왼쪽 띠를 칠한다
  const renderRow = (t: Task, carried: boolean) => (
    <tr
      key={t.id}
      className={`border-b border-line last:border-b-0 ${t.doneAt ? "bg-chung-soft/60" : carried ? "bg-hong-soft/50" : ""}`}
    >
      <td
        className={`border-l-4 px-3 py-2.5 align-top text-sm font-medium text-mute sm:whitespace-nowrap ${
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
      <td className="px-3 py-2.5 align-top">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span
            className={`rounded-[2px] px-1.5 py-px text-[11px] font-bold ${
              t.kind === "고정" ? "border border-line text-mute" : "bg-ink text-paper"
            }`}
          >
            {t.kind}
          </span>
          <span className={t.doneAt ? "text-mute line-through decoration-mute/60" : "font-medium"}>{t.content}</span>
          <span className="text-sm text-mute">{t.assignee}</span>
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
            <button onClick={() => saveReport(t.id)} className="rounded-[2px] bg-ink px-3 py-1 text-sm font-semibold text-paper">
              보고 저장
            </button>
            <button onClick={() => setReportingId(null)} className="px-2 py-1 text-sm text-mute">
              취소
            </button>
          </div>
        )}
      </td>
      <td className="px-3 py-2.5 align-top text-center whitespace-nowrap">
        <button
          onClick={() => toggleDone(t)}
          aria-pressed={!!t.doneAt}
          className={`w-24 rounded-[2px] px-3 py-1.5 text-sm font-semibold ${
            t.doneAt
              ? "bg-chung text-paper hover:bg-chung-deep"
              : "border-2 border-ink bg-paper hover:bg-ink hover:text-paper"
          }`}
        >
          {t.doneAt ? "✓ 완료" : "완료 체크"}
        </button>
        {t.doneAt ? (
          <div className="mt-1 text-xs text-mute">실장 {stamp(t.doneAt)}</div>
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
      </td>
    </tr>
  );

  // 표 안의 구역 머리줄 (도복 띠처럼 먹색 띠)
  const bandRow = (label: string) => (
    <tr>
      <td colSpan={3} className="bg-ink px-3 py-1.5 text-sm font-bold text-paper">
        {label}
      </td>
    </tr>
  );

  const tabs = [
    ["board", "하루 업무"],
    ["schedule", "일정·계획"],
    ["competitions", "대회"],
  ] as const;
  const carryLeft = carry.filter((t) => !t.doneAt).length;

  return (
    <div className="min-h-screen bg-mat text-ink">
      <header className="bg-ink text-paper">
        <div className="mx-auto flex max-w-5xl flex-wrap items-end justify-between gap-x-6 gap-y-2 px-4 pt-3">
          <div className="flex items-center gap-3 pb-3">
            {/* 로고 그림에서 독수리 모양만 잘라 흰색으로 뒤집어 보여 준다 */}
            <span className="relative block h-11 w-9 shrink-0 overflow-hidden" aria-hidden>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/airkick-logo.gif"
                alt=""
                className="absolute max-w-none invert"
                style={{ width: 122, left: -45, top: -28 }}
              />
            </span>
            <div className="leading-tight">
              <div className="font-display text-xl tracking-tight">지도진 업무보드</div>
              <div className="text-[11px] text-paper/60">Air Kick 태권도</div>
            </div>
          </div>
          <nav className="order-last flex w-full gap-1 sm:order-none sm:w-auto" aria-label="화면 이동">
            {tabs.map(([k, label]) => (
              <button
                key={k}
                onClick={() => setTab(k)}
                aria-current={tab === k ? "page" : undefined}
                className={`border-b-4 px-3 pt-1 pb-2.5 text-sm font-semibold whitespace-nowrap ${
                  tab === k ? "border-paper text-paper" : "border-transparent text-paper/60 hover:text-paper"
                }`}
              >
                {label}
              </button>
            ))}
          </nav>
          <button onClick={resetDemo} className="pb-3.5 text-xs text-paper/60 hover:text-paper">
            예시 데이터로 초기화
          </button>
        </div>
      </header>

      {tab === "schedule" && (
        <Schedule
          key={scheduleKey}
          onOpenDay={(k) => {
            goTo(k);
            setTab("board");
          }}
        />
      )}

      {tab === "competitions" && <Competitions key={scheduleKey} studentNames={board.students.map((s) => s.name)} />}

      <main className={`mx-auto max-w-5xl space-y-5 px-4 py-6 ${tab === "board" ? "" : "hidden"}`}>
        {/* 날짜와 진행 막대: 업무 한 줄이 사선 하나. 완료하면 청색으로 찬다 */}
        <section className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 pt-2">
          <div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => goTo(addDays(view, -1))}
                aria-label="전날"
                className="h-9 w-9 rounded-[2px] text-lg hover:bg-ink hover:text-paper"
              >
                ◀
              </button>
              <h1 className="font-display text-4xl tracking-tight sm:text-5xl">{labelDate(view)}</h1>
              <button
                onClick={() => goTo(addDays(view, 1))}
                aria-label="다음 날"
                className="h-9 w-9 rounded-[2px] text-lg hover:bg-ink hover:text-paper"
              >
                ▶
              </button>
            </div>
            <div className="mt-1 h-5 pl-10 text-sm">
              {view === today ? (
                <span className="text-mute">오늘</span>
              ) : (
                <button onClick={() => goTo(today)} className="font-semibold text-chung hover:underline">
                  오늘로 돌아가기
                </button>
              )}
            </div>
          </div>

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
        </section>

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
            <button
              onClick={() => setShowAdd((v) => !v)}
              aria-expanded={showAdd}
              className="rounded-[2px] bg-ink px-3 py-1.5 text-sm font-semibold text-paper hover:bg-chung"
            >
              {showAdd ? "닫기" : "+ 추가 지시"}
            </button>
          </div>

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
              <button className="rounded-[2px] bg-chung px-4 py-1.5 font-semibold text-paper hover:bg-chung-deep">지시 등록</button>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] border-collapse">
              <thead>
                <tr className="border-b border-line text-xs text-mute">
                  <th className="w-56 px-3 py-2 text-left font-semibold">반·시간</th>
                  <th className="px-3 py-2 text-left font-semibold">업무 내용과 담당자</th>
                  <th className="w-32 px-3 py-2 font-semibold">실장 체크</th>
                </tr>
              </thead>
              {SECTIONS.map((sec) => {
                const rows = dayTasks.filter((t) => t.section === sec);
                return (
                  <tbody key={sec}>
                    {bandRow(sec)}
                    {rows.length ? (
                      rows.map((t) => renderRow(t, false))
                    ) : (
                      <tr>
                        <td colSpan={3} className="px-3 py-3 text-sm text-mute">
                          이날 {sec} 업무가 없습니다. 위의 추가 지시로 넣을 수 있어요.
                        </td>
                      </tr>
                    )}
                  </tbody>
                );
              })}
              <tbody>
                {bandRow("특이사항")}
                <tr>
                  <td colSpan={3} className="p-0">
                    <textarea
                      value={board.notes[view] ?? ""}
                      onChange={(e) =>
                        setState((s) => ({ ...s, notes: { ...s.notes, [view]: e.target.value } }))
                      }
                      placeholder="이날 특이사항과 전달사항"
                      aria-label="특이사항"
                      rows={3}
                      className="w-full resize-y px-3 py-2.5 text-sm outline-none focus:bg-chung-soft/40"
                    />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <Consults
          view={view}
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
            setState((s) => {
              const others = s.students.filter((x) => x.name !== (oldName ?? st.name) && x.name !== st.name);
              // 이름을 바꾸면 그 단원의 상담 기록·운동일지 이름도 함께 바꾼다
              const rename = <T extends { name: string }>(arr: T[]) =>
                oldName && oldName !== st.name ? arr.map((x) => (x.name === oldName ? { ...x, name: st.name } : x)) : arr;
              return { ...s, students: [...others, st], consults: rename(s.consults), logs: rename(s.logs) };
            })
          }
        />

        <p className="text-center text-xs text-mute">
          화면 시안입니다. 데이터는 이 브라우저에만 저장되며, 다른 기기와 공유되지 않습니다.
        </p>
      </main>
    </div>
  );
}

// 지난 날짜를 보는 중이라면, 그날 이전에 이미 완료된 업무는 반복 체크에서 뺀다
function doneBefore(t: Task, view: string) {
  return !!t.doneAt && toKey(new Date(t.doneAt)) < view;
}

// 보고 있는 날짜에 체크하면 그 날짜의 현재 시각으로 기록한다 (시안에서 날짜 이동 테스트용)
function checkTime(view: string) {
  const now = new Date();
  const d = fromKey(view);
  d.setHours(now.getHours(), now.getMinutes(), now.getSeconds());
  return d.toISOString();
}
