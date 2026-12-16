"use client";

import { useState } from "react";
import { OWNER } from "./lib/staff";
import { StudentCard, StudentForm, type Student } from "./students";

export type ConsultTarget = "선수단 단원" | "학부모";

export type Consult = {
  id: string;
  date: string; // YYYY-MM-DD
  target: ConsultTarget;
  name: string; // 단원 이름 (학부모 상담이면 자녀 이름)
  counselor: string; // 상담한 사람
  content: string; // 상담 내용
  followUp?: string; // 후속 조치
  createdAt: string; // 기록한 시각 (ISO)
};

export type Condition = "좋음" | "보통" | "나쁨";

export type TrainingLog = {
  id: string;
  date: string;
  name: string; // 단원 이름
  writer: string; // 작성한 지도자
  condition: Condition;
  content: string; // 훈련 내용
  memo?: string; // 기록·평가 (예: 900도 성공 3/10)
  createdAt: string;
};

const TARGETS: ConsultTarget[] = ["선수단 단원", "학부모"];
// 상담자·작성자 선택지: 실장님 + 담당자 명단
const DEFAULT_WRITERS = [OWNER, "이감독", "허코치"];
const CONDITIONS: Condition[] = ["좋음", "보통", "나쁨"];
const CONDITION_STYLE: Record<Condition, string> = {
  좋음: "bg-chung-soft text-chung-deep",
  보통: "bg-mat text-mute",
  나쁨: "bg-hong-soft text-hong-deep",
};

const pad = (n: number) => String(n).padStart(2, "0");
const stamp = (iso: string) => {
  const d = new Date(iso);
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const shortDate = (k: string) => {
  const [, m, d] = k.split("-");
  return `${Number(m)}/${Number(d)}`;
};
const newest = <T extends { createdAt: string }>(a: T, b: T) => b.createdAt.localeCompare(a.createdAt);

type Props = {
  view: string;
  consults: Consult[];
  logs: TrainingLog[];
  students: Student[];
  onAddConsult: (c: Omit<Consult, "id" | "date" | "createdAt">) => void;
  onDeleteConsult: (id: string) => void;
  onAddLog: (l: Omit<TrainingLog, "id" | "date" | "createdAt">) => void;
  onDeleteLog: (id: string) => void;
  onSaveStudent: (s: Student, oldName?: string) => void;
  writers?: string[]; // 상담자·작성자로 고를 이름 (실장님 + 담당자 명단)
};

type Panel = "consult" | "log" | "student" | "graduates" | null;

export default function Consults(p: Props) {
  const [panel, setPanel] = useState<Panel>(null);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Student | null>(null);

  const q = query.trim();
  const matched = q ? p.students.filter((s) => s.name.includes(q)) : [];
  // 이름으로 찾으면 모든 날짜에서, 아니면 보고 있는 날짜의 기록만 보여 준다
  const consults = (q ? p.consults.filter((c) => c.name.includes(q)) : p.consults.filter((c) => c.date === p.view)).sort(newest);
  const logs = (q ? p.logs.filter((l) => l.name.includes(q)) : p.logs.filter((l) => l.date === p.view)).sort(newest);
  const names = p.students.map((s) => s.name);
  // 졸업생: 최근에 졸업한 단원부터
  const graduates = p.students.filter((s) => s.graduated).sort((a, b) => b.graduated!.localeCompare(a.graduated!));

  const toggle = (next: Panel) => {
    setEditing(null);
    setPanel((cur) => (cur === next ? null : next));
  };

  const submitConsult = (form: FormData) => {
    const name = String(form.get("name") || "").trim();
    const content = String(form.get("content") || "").trim();
    if (!name || !content) return;
    p.onAddConsult({
      target: form.get("target") as ConsultTarget,
      name,
      counselor: String(form.get("counselor")),
      content,
      followUp: String(form.get("followUp") || "").trim() || undefined,
    });
    setPanel(null);
  };

  const submitLog = (form: FormData) => {
    const name = String(form.get("name") || "").trim();
    const content = String(form.get("content") || "").trim();
    if (!name || !content) return;
    p.onAddLog({
      name,
      writer: String(form.get("writer")),
      condition: form.get("condition") as Condition,
      content,
      memo: String(form.get("memo") || "").trim() || undefined,
    });
    setPanel(null);
  };

  const nameButton = (name: string) => (
    <button onClick={() => setQuery(name)} className="font-bold hover:text-chung hover:underline" title="이 단원의 모든 기록 보기">
      {name}
    </button>
  );

  return (
    <section className="panel">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2">
        <h2 className="font-display text-xl">단원 관리, 상담 기록, 운동일지</h2>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            list="student-names"
            placeholder="단원 이름으로 찾기"
            className="w-44 field text-sm"
          />
          {q && (
            <button onClick={() => setQuery("")} className="text-xs text-mute hover:underline">
              지우기
            </button>
          )}
          <button onClick={() => toggle("consult")} className="rounded-md bg-chung px-3 py-1.5 text-sm font-semibold text-paper hover:bg-chung-deep">
            + 상담 기록
          </button>
          <button onClick={() => toggle("log")} className="rounded-md border-2 border-chung px-3 py-1 text-sm font-semibold text-chung-deep hover:bg-chung-soft">
            + 운동일지
          </button>
          <button onClick={() => toggle("student")} className="rounded-md px-3 py-1.5 text-sm font-semibold text-chung hover:bg-chung-soft">
            + 단원 등록
          </button>
          <button
            onClick={() => toggle("graduates")}
            aria-pressed={panel === "graduates"}
            className={`rounded-md px-3 py-1.5 text-sm font-semibold ${panel === "graduates" ? "bg-ink text-paper" : "text-mute hover:bg-mat"}`}
          >
            🎓 졸업생 {graduates.length}명
          </button>
        </div>
        <datalist id="student-names">
          {names.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
      </div>

      {/* 입력 폼 */}
      {panel === "consult" && (
        <form action={submitConsult} className="grid gap-2 border-y border-line bg-mat px-4 py-3 text-sm sm:grid-cols-4">
          <label className="flex flex-col gap-1">
            상담 대상
            <select name="target" className="field">
              {TARGETS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            단원 이름
            <input name="name" required list="student-names" defaultValue={matched.length === 1 ? matched[0].name : ""} placeholder="학부모 상담이면 자녀 이름" className="field" />
          </label>
          <label className="flex flex-col gap-1">
            상담자
            <select name="counselor" className="field">
              {(p.writers ?? DEFAULT_WRITERS).map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <div />
          <label className="flex flex-col gap-1 sm:col-span-4">
            상담 내용
            <textarea name="content" required rows={3} placeholder="상담한 내용을 지도진이 함께 볼 수 있게 적어 주세요" className="field" />
          </label>
          <label className="flex flex-col gap-1 sm:col-span-3">
            후속 조치 (선택)
            <input name="followUp" placeholder="예: 다음 주 훈련 강도 조절, 학부모에게 결과 연락" className="field" />
          </label>
          <div className="flex items-end">
            <button className="w-full rounded-md bg-chung px-4 py-1.5 font-semibold text-paper">상담 저장</button>
          </div>
        </form>
      )}

      {panel === "log" && (
        <form action={submitLog} className="grid gap-2 border-y border-line bg-mat px-4 py-3 text-sm sm:grid-cols-4">
          <label className="flex flex-col gap-1">
            단원 이름
            <input name="name" required list="student-names" defaultValue={matched.length === 1 ? matched[0].name : ""} className="field" />
          </label>
          <label className="flex flex-col gap-1">
            작성자
            <select name="writer" className="field">
              {(p.writers ?? DEFAULT_WRITERS).map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            컨디션
            <select name="condition" defaultValue="보통" className="field">
              {CONDITIONS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <div />
          <label className="flex flex-col gap-1 sm:col-span-4">
            훈련 내용
            <textarea name="content" required rows={2} placeholder="예: 턴차기 720도 20회, 지정음원 연결 3세트" className="field" />
          </label>
          <label className="flex flex-col gap-1 sm:col-span-3">
            기록·평가 (선택)
            <input name="memo" placeholder="예: 900도 착지 성공 3/10, 축 흔들림 개선" className="field" />
          </label>
          <div className="flex items-end">
            <button className="w-full rounded-md bg-chung px-4 py-1.5 font-semibold text-paper">일지 저장</button>
          </div>
        </form>
      )}

      {(panel === "student" || editing) && (
        <div className="border-y border-line bg-mat px-4 py-3">
          <StudentForm
            key={editing?.name ?? "new"}
            initial={editing ?? { name: q && !matched.length ? q : "" }}
            students={p.students}
            oldName={editing?.name}
            onCancel={() => {
              setEditing(null);
              setPanel(null);
            }}
            onSave={(s) => {
              p.onSaveStudent(s, editing?.name);
              setEditing(null);
              setPanel(null);
              setQuery(s.name);
            }}
          />
        </div>
      )}

      {/* 졸업생 목록 */}
      {panel === "graduates" && (
        <div className="space-y-2 border-y border-line bg-mat px-4 py-3">
          <p className="text-sm font-semibold">🎓 졸업생 {graduates.length}명</p>
          {graduates.length === 0 ? (
            <p className="text-sm text-mute">아직 졸업생이 없습니다. 단원 정보 수정에서 &quot;졸업생&quot;에 체크하면 여기에 모입니다.</p>
          ) : (
            graduates.map((s) => <StudentCard key={s.name} student={s} onEdit={() => { setPanel(null); setEditing(s); }} />)
          )}
        </div>
      )}

      {/* 찾은 단원 정보 (졸업생 목록을 펼쳤을 때는 겹치지 않게 숨긴다) */}
      {panel !== "graduates" && matched.length > 0 && (
        <div className="space-y-2 border-b px-4 py-3">
          {matched.map((s) => (
            <StudentCard key={s.name} student={s} onEdit={() => { setPanel(null); setEditing(s); }} />
          ))}
        </div>
      )}
      {q && matched.length === 0 && (
        <p className="border-b border-line px-4 py-2 text-sm text-mute">
          &quot;{q}&quot; 단원 정보가 아직 없습니다.{" "}
          <button onClick={() => toggle("student")} className="font-semibold text-chung hover:underline">
            단원 등록하기
          </button>
        </p>
      )}

      <div className="grid md:grid-cols-2 md:divide-x divide-line">
        {/* 상담 기록 */}
        <div>
          <h3 className="border-b border-line px-4 pt-3 pb-1.5 text-sm font-bold">
            상담 기록 {q ? "· 전체 기간" : "· 이날"} ({consults.length})
          </h3>
          <div className="divide-y divide-line">
            {consults.length === 0 && <p className="px-4 py-4 text-sm text-mute">상담 기록이 없습니다.</p>}
            {consults.map((c) => (
              <article key={c.id} className="px-4 py-3">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className={`rounded px-1.5 py-0.5 text-xs font-bold ${c.target === "학부모" ? "bg-hong-soft text-hong-deep" : "bg-chung-soft text-chung-deep"}`}>
                    {c.target}
                  </span>
                  {nameButton(c.name)}
                  <span className="text-mute">· {c.counselor}</span>
                  <span className="ml-auto text-xs text-mute">{stamp(c.createdAt)}</span>
                  <button onClick={() => confirm(`${c.name} 상담 기록을 삭제할까요?`) && p.onDeleteConsult(c.id)} className="text-xs text-mute hover:text-hong">
                    삭제
                  </button>
                </div>
                <p className="mt-1.5 whitespace-pre-wrap text-sm text-ink">{c.content}</p>
                {c.followUp && <p className="mt-1 text-sm text-chung">후속 조치: {c.followUp}</p>}
              </article>
            ))}
          </div>
        </div>

        {/* 운동일지 */}
        <div>
          <h3 className="border-b border-line px-4 pt-3 pb-1.5 text-sm font-bold">
            운동일지 {q ? "· 전체 기간" : "· 이날"} ({logs.length})
          </h3>
          <div className="divide-y divide-line">
            {logs.length === 0 && <p className="px-4 py-4 text-sm text-mute">운동일지가 없습니다.</p>}
            {logs.map((l) => (
              <article key={l.id} className="px-4 py-3">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  {q && <span className="text-xs font-semibold text-mute">{shortDate(l.date)}</span>}
                  {nameButton(l.name)}
                  <span className={`rounded px-1.5 py-0.5 text-xs font-bold ${CONDITION_STYLE[l.condition]}`}>컨디션 {l.condition}</span>
                  <span className="text-mute">· {l.writer}</span>
                  <span className="ml-auto text-xs text-mute">{stamp(l.createdAt)}</span>
                  <button onClick={() => confirm(`${l.name} 운동일지를 삭제할까요?`) && p.onDeleteLog(l.id)} className="text-xs text-mute hover:text-hong">
                    삭제
                  </button>
                </div>
                <p className="mt-1.5 whitespace-pre-wrap text-sm text-ink">{l.content}</p>
                {l.memo && <p className="mt-1 text-sm text-ink">기록: {l.memo}</p>}
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
