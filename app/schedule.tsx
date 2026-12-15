"use client";

import { useEffect, useState } from "react";
import { readCompetitions } from "./competitions";

// ── 데이터 모양 ────────────────────────────────────────────
type Category = "대회" | "심사" | "행사" | "훈련" | "기타";
type Mode = "연간" | "반기" | "월간" | "주간" | "일간";

type Event = {
  id: string;
  title: string;
  category: Category;
  start: string; // YYYY-MM-DD
  end?: string; // 여러 날 일정이면 마지막 날
  memo?: string;
};

type ScheduleState = {
  events: Event[];
  plans: Record<string, string>; // 기간별 계획·목표 (키 예: 2026, 2026-H2, 2026-12, W2026-12-14, 2026-12-15)
};

const STORAGE_KEY = "jidojin-schedule-v1";
const MODES: Mode[] = ["연간", "반기", "월간", "주간", "일간"];
const CATEGORIES: Category[] = ["대회", "심사", "행사", "훈련", "기타"];
const CAT_STYLE: Record<Category, string> = {
  대회: "bg-red-100 text-red-800 border-red-200",
  심사: "bg-purple-100 text-purple-800 border-purple-200",
  행사: "bg-amber-100 text-amber-800 border-amber-200",
  훈련: "bg-teal-100 text-teal-800 border-teal-200",
  기타: "bg-slate-100 text-slate-700 border-slate-200",
};
const WEEK = ["월", "화", "수", "목", "금", "토", "일"];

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
const addMonths = (k: string, n: number) => {
  const d = fromKey(k);
  return toKey(new Date(d.getFullYear(), d.getMonth() + n, 1));
};
const monday = (k: string) => {
  const d = fromKey(k);
  return addDays(k, -((d.getDay() + 6) % 7));
};
const dayLabel = (k: string) => {
  const d = fromKey(k);
  return `${d.getMonth() + 1}/${d.getDate()}(${WEEK[(d.getDay() + 6) % 7]})`;
};
const ym = (y: number, m: number) => `${y}-${pad(m + 1)}`;

const onDay = (e: Event, k: string) => e.start <= k && k <= (e.end ?? e.start);
const inRange = (e: Event, from: string, to: string) => e.start <= to && (e.end ?? e.start) >= from;
const sortEvents = (a: Event, b: Event) => a.start.localeCompare(b.start);
const range = (e: Event) => (e.end && e.end !== e.start ? `${dayLabel(e.start)} ~ ${dayLabel(e.end)}` : dayLabel(e.start));

let seq = 0;
const newId = () => `${Date.now().toString(36)}-${(seq++).toString(36)}`;

// 처음 열었을 때 보여 줄 예시 일정
function seed(today: string): ScheduleState {
  const y = fromKey(today).getFullYear();
  const d = (m: number, day: number) => `${y}-${pad(m)}-${pad(day)}`;
  const ev = (title: string, category: Category, start: string, end?: string, memo?: string): Event => ({
    id: newId(),
    title,
    category,
    start,
    end,
    memo,
  });
  return {
    events: [
      ev("신학기 등록·반 편성", "행사", d(3, 2), d(3, 7)),
      ev("어린이날 시범 공연", "행사", d(5, 5), undefined, "시범단 전원, 10시 집합"),
      ev("상반기 승급 심사", "심사", d(6, 20)),
      ev("하계 합숙 훈련", "훈련", d(7, 27), d(7, 30)),
      ev("하반기 승급 심사", "심사", d(12, 19)),
      ev("송년 시범 발표회", "행사", d(12, 26), undefined, "학부모 초청"),
      ev("900도 회전발차기 점검", "훈련", monday(today), addDays(monday(today), 4)),
    ],
    plans: {
      [String(y)]: "선발전 3명 이상 통과 · 시범단 공연 연 6회 · 승급 심사 합격률 95%",
      [`${y}-H2`]: "품새 선발전·전국 대회 대비 집중 · 신규 시범단원 5명 모집",
      [today.slice(0, 7)]: "하반기 승급 심사 준비 · 송년 발표회 리허설 2회",
    },
  };
}

function load(today: string): ScheduleState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as ScheduleState;
  } catch {}
  return seed(today);
}

// ── 화면 ─────────────────────────────────────────────────
export default function Schedule({ onOpenDay }: { onOpenDay: (day: string) => void }) {
  const today = toKey(new Date());
  const [state, setState] = useState<ScheduleState>(() => load(today));
  const [mode, setMode] = useState<Mode>("월간");
  const [anchor, setAnchor] = useState(today);
  const [showAdd, setShowAdd] = useState(false);
  const [selected, setSelected] = useState<Event | null>(null);

  // 대회 탭에 등록한 대회를 달력에 함께 보여 준다 (여기서는 보기만, 수정은 대회 탭에서)
  const [compEvents] = useState<Event[]>(() =>
    readCompetitions().map((c) => ({
      id: `c-${c.id}`,
      title: `🏆 ${c.name}`,
      category: "대회",
      start: c.start,
      end: c.end,
      memo: [c.place && `장소: ${c.place}`, c.participants.length && `참가 ${c.participants.length}명`].filter(Boolean).join(" · ") || undefined,
    })),
  );
  const allEvents = [...state.events, ...compEvents];
  const isComp = (e: Event) => e.id.startsWith("c-");

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const a = fromKey(anchor);
  const year = a.getFullYear();
  const month = a.getMonth();
  const half = month < 6 ? 1 : 2;
  const weekStart = monday(anchor);

  // 지금 보는 기간의 이름, 계획 키, 앞뒤 이동
  const period = {
    연간: { title: `${year}년`, key: String(year), move: (n: number) => toKey(new Date(year + n, month, 1)) },
    반기: {
      title: `${year}년 ${half === 1 ? "상반기 (1~6월)" : "하반기 (7~12월)"}`,
      key: `${year}-H${half}`,
      move: (n: number) => addMonths(anchor, n * 6),
    },
    월간: { title: `${year}년 ${month + 1}월`, key: ym(year, month), move: (n: number) => addMonths(anchor, n) },
    주간: {
      title: `${dayLabel(weekStart)} ~ ${dayLabel(addDays(weekStart, 6))}`,
      key: `W${weekStart}`,
      move: (n: number) => addDays(anchor, n * 7),
    },
    일간: { title: `${year}년 ${dayLabel(anchor)}`, key: anchor, move: (n: number) => addDays(anchor, n) },
  }[mode];

  const go = (m: Mode, k: string) => {
    setMode(m);
    setAnchor(k);
  };

  const addEvent = (form: FormData) => {
    const title = String(form.get("title") || "").trim();
    const start = String(form.get("start") || "");
    if (!title || !start) return;
    const end = String(form.get("end") || "");
    const e: Event = {
      id: newId(),
      title,
      category: form.get("category") as Category,
      start,
      end: end && end > start ? end : undefined,
      memo: String(form.get("memo") || "").trim() || undefined,
    };
    setState((s) => ({ ...s, events: [...s.events, e] }));
    setShowAdd(false);
  };

  const removeEvent = (e: Event) => {
    if (!confirm(`"${e.title}" 일정을 삭제할까요?`)) return;
    setState((s) => ({ ...s, events: s.events.filter((x) => x.id !== e.id) }));
    setSelected(null);
  };

  const chip = (e: Event, compact = false) => (
    <button
      key={e.id}
      onClick={(ev) => {
        ev.stopPropagation();
        setSelected(e);
      }}
      className={`block w-full truncate rounded border px-1.5 py-0.5 text-left text-xs ${CAT_STYLE[e.category]}`}
      title={`${e.title} · ${range(e)}`}
    >
      {!compact && <span className="mr-1 opacity-70">{range(e)}</span>}
      {e.title}
    </button>
  );

  // 연간·반기에서 쓰는 월 카드
  const monthCard = (m: number, big: boolean) => {
    const key = ym(year, m);
    const first = `${key}-01`;
    const last = toKey(new Date(year, m + 1, 0));
    const evs = allEvents.filter((e) => inRange(e, first, last)).sort(sortEvents);
    const isNow = key === today.slice(0, 7);
    return (
      <div
        key={m}
        onClick={() => go("월간", first)}
        className={`cursor-pointer rounded-lg border bg-white p-3 hover:border-indigo-400 hover:shadow ${isNow ? "border-indigo-500 ring-1 ring-indigo-300" : "border-slate-200"}`}
      >
        <div className="mb-1.5 flex items-center justify-between">
          <b>{m + 1}월</b>
          <span className="text-xs text-slate-400">{evs.length}건</span>
        </div>
        {state.plans[key] && <p className="mb-1.5 line-clamp-2 text-xs text-indigo-700">🎯 {state.plans[key]}</p>}
        <div className="space-y-1">
          {(big ? evs : evs.slice(0, 3)).map((e) => chip(e))}
          {!big && evs.length > 3 && <p className="text-xs text-slate-400">외 {evs.length - 3}건</p>}
        </div>
      </div>
    );
  };

  // 월간 달력 (월요일 시작)
  const monthGrid = () => {
    const start = monday(`${ym(year, month)}-01`);
    const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
    const weeks = days[35].slice(0, 7) === ym(year, month) ? 6 : 5;
    return (
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="grid grid-cols-7 bg-slate-50 text-center text-xs font-semibold text-slate-600">
          {WEEK.map((w, i) => (
            <div key={w} className={`py-1.5 ${i === 5 ? "text-blue-600" : i === 6 ? "text-red-600" : ""}`}>
              {w}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.slice(0, weeks * 7).map((k) => {
            const d = fromKey(k);
            const evs = allEvents.filter((e) => onDay(e, k)).sort(sortEvents);
            const other = d.getMonth() !== month;
            return (
              <div
                key={k}
                onClick={() => go("일간", k)}
                className={`min-h-24 cursor-pointer border-t border-l border-slate-100 p-1 hover:bg-indigo-50/50 ${other ? "bg-slate-50/70 text-slate-400" : ""}`}
              >
                <div className={`mb-0.5 text-xs font-semibold ${k === today ? "inline-block rounded-full bg-indigo-600 px-1.5 text-white" : ""}`}>
                  {d.getDate()}
                </div>
                <div className="space-y-0.5">
                  {evs.slice(0, 3).map((e) => chip(e, true))}
                  {evs.length > 3 && <p className="text-[10px] text-slate-400">+{evs.length - 3}</p>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // 주간 (월~일 7칸)
  const weekGrid = () => (
    <div className="grid gap-2 md:grid-cols-7">
      {Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)).map((k) => {
        const evs = allEvents.filter((e) => onDay(e, k)).sort(sortEvents);
        return (
          <div key={k} className={`rounded-lg border bg-white p-2 ${k === today ? "border-indigo-500" : "border-slate-200"}`}>
            <button onClick={() => go("일간", k)} className="mb-1 text-sm font-bold hover:text-indigo-700">
              {dayLabel(k)}
            </button>
            <div className="space-y-1">
              {evs.map((e) => chip(e, true))}
              {state.plans[k] && <p className="text-xs text-slate-500">📝 {state.plans[k]}</p>}
              {!evs.length && !state.plans[k] && <p className="text-xs text-slate-300">일정 없음</p>}
            </div>
          </div>
        );
      })}
    </div>
  );

  // 일간
  const dayView = () => {
    const evs = allEvents.filter((e) => onDay(e, anchor)).sort(sortEvents);
    return (
      <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-3">
        {evs.length === 0 && <p className="text-sm text-slate-400">이날 일정이 없습니다.</p>}
        {evs.map((e) => (
          <div key={e.id} className={`rounded border p-2 text-sm ${CAT_STYLE[e.category]}`}>
            <div className="flex items-center gap-2">
              <b>[{e.category}] {e.title}</b>
              <span className="text-xs opacity-70">{range(e)}</span>
              {isComp(e) ? (
                <span className="ml-auto text-xs opacity-60">대회 탭에서 관리</span>
              ) : (
                <button onClick={() => removeEvent(e)} className="ml-auto text-xs opacity-60 hover:text-red-700">
                  삭제
                </button>
              )}
            </div>
            {e.memo && <p className="mt-1">{e.memo}</p>}
          </div>
        ))}
        <button onClick={() => onOpenDay(anchor)} className="text-sm text-indigo-700 hover:underline">
          → 이날 업무보드 보기
        </button>
      </div>
    );
  };

  const planLabel = { 연간: "연간 목표", 반기: "반기 목표", 월간: "이달 계획", 주간: "이번 주 계획", 일간: "이날 메모" }[mode];

  return (
    <main className="mx-auto max-w-5xl space-y-4 px-4 py-6">
      {/* 보기 전환 + 이동 */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-white px-4 py-3 shadow-sm">
        <div className="flex overflow-hidden rounded-md border">
          {MODES.map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`px-3 py-1.5 text-sm font-semibold ${mode === m ? "bg-slate-900 text-white" : "bg-white text-slate-600 hover:bg-slate-50"}`}
            >
              {m}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setAnchor(period.move(-1))} className="rounded border px-2 py-1 hover:bg-slate-50">
            ◀
          </button>
          <h1 className="min-w-48 text-center text-lg font-bold">{period.title}</h1>
          <button onClick={() => setAnchor(period.move(1))} className="rounded border px-2 py-1 hover:bg-slate-50">
            ▶
          </button>
          <button onClick={() => setAnchor(today)} className="ml-1 text-sm text-blue-700 hover:underline">
            오늘
          </button>
        </div>
        <button
          onClick={() => setShowAdd((v) => !v)}
          className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          + 일정 추가
        </button>
      </section>

      {showAdd && (
        <form action={addEvent} className="grid gap-2 rounded-lg bg-indigo-50 p-3 text-sm sm:grid-cols-6">
          <label className="flex flex-col gap-1 sm:col-span-2">
            일정 이름
            <input name="title" required placeholder="예: 시도 품새 대회" className="rounded border px-2 py-1" />
          </label>
          <label className="flex flex-col gap-1">
            구분
            <select name="category" className="rounded border px-2 py-1">
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            시작일
            <input name="start" type="date" required defaultValue={anchor} className="rounded border px-2 py-1" />
          </label>
          <label className="flex flex-col gap-1">
            종료일 (선택)
            <input name="end" type="date" className="rounded border px-2 py-1" />
          </label>
          <div className="flex items-end">
            <button className="w-full rounded bg-indigo-600 px-3 py-1.5 font-semibold text-white">등록</button>
          </div>
          <label className="flex flex-col gap-1 sm:col-span-6">
            메모 (선택)
            <input name="memo" placeholder="예: 8시 도장 집합, 도시락 지참" className="rounded border px-2 py-1" />
          </label>
        </form>
      )}

      {/* 기간별 계획·목표 */}
      <section className="rounded-lg border-l-4 border-indigo-500 bg-white px-4 py-3 shadow-sm">
        <label className="mb-1 block text-sm font-bold text-indigo-900">
          🎯 {planLabel} <span className="font-normal text-slate-400">· {period.title}</span>
        </label>
        <textarea
          value={state.plans[period.key] ?? ""}
          onChange={(e) => setState((s) => ({ ...s, plans: { ...s.plans, [period.key]: e.target.value } }))}
          placeholder={`${period.title} ${planLabel}를 적어 두세요`}
          rows={2}
          className="w-full resize-y rounded border border-slate-200 px-2 py-1 text-sm"
        />
      </section>

      {/* 본문 */}
      {mode === "연간" && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 12 }, (_, m) => monthCard(m, false))}</div>
      )}
      {mode === "반기" && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => monthCard((half - 1) * 6 + i, true))}
        </div>
      )}
      {mode === "월간" && monthGrid()}
      {mode === "주간" && weekGrid()}
      {mode === "일간" && dayView()}

      {/* 일정 상세 */}
      {selected && (
        <div className="fixed inset-0 z-10 flex items-center justify-center bg-black/30 p-4" onClick={() => setSelected(null)}>
          <div className="w-full max-w-sm rounded-lg bg-white p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <span className={`rounded border px-1.5 py-0.5 text-xs font-bold ${CAT_STYLE[selected.category]}`}>{selected.category}</span>
            <h3 className="mt-2 text-lg font-bold">{selected.title}</h3>
            <p className="text-sm text-slate-600">{range(selected)}</p>
            {selected.memo && <p className="mt-2 text-sm">{selected.memo}</p>}
            <div className="mt-4 flex justify-between">
              {isComp(selected) ? (
                <span className="text-xs text-slate-400">대회 탭에서 수정·삭제</span>
              ) : (
                <button onClick={() => removeEvent(selected)} className="text-sm text-red-600 hover:underline">
                  삭제
                </button>
              )}
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    go("일간", selected.start);
                    setSelected(null);
                  }}
                  className="text-sm text-indigo-700 hover:underline"
                >
                  그날 보기
                </button>
                <button onClick={() => setSelected(null)} className="text-sm text-slate-500">
                  닫기
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
