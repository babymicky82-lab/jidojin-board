"use client";

import { useState } from "react";
import {
  MARKS,
  classesOn,
  countMarks,
  monthSummary,
  recordId,
  setMark,
  setReason,
  setStaff,
  issuesOn,
  toggleFollowed,
  type ClassProgram,
  type ClassRecord,
  type Mark,
} from "./lib/classes";
import { WEEK, WEEK_ORDER, fromKey, newId, weekdayLabel } from "./lib/tasks";

type Props = {
  view: string; // 보고 있는 날짜
  programs: ClassProgram[];
  records: ClassRecord[];
  staffList: string[]; // 담당 지도진 선택지
  studentNames: string[]; // 단원 정보에 등록된 이름 (신청 단원 입력 도우미)
  now: () => string; // 체크한 시각
  onPrograms: (next: ClassProgram[]) => void;
  onRecords: (next: ClassRecord[]) => void;
  title?: string; // 칸 제목 (기본: 수업 체크)
  unit?: string; // "수업" 또는 "반"
  byTime?: boolean; // false면 목록 순서대로 (기본: 시간순)
};

// 표시별 색: 출석은 청, 지각은 금색, 결석은 홍
const MARK_STYLE: Record<Mark, string> = {
  출석: "border-chung bg-chung text-paper",
  지각: "border-[#b8902a] bg-[#f6e7b8] text-ink",
  결석: "border-hong bg-hong text-paper",
};
const md = (k: string) => {
  const d = fromKey(k);
  return `${d.getMonth() + 1}/${d.getDate()}`;
};
// 날짜 옆에 이유를 붙인다. 예: 12/15(감기)
const withWhy = (k: string, why: Record<string, string>) => (why[k] ? `${md(k)}(${why[k]})` : md(k));

// 수업 체크: 그날 요일에 열리는 수업마다 담당 지도진과 신청 단원의 출석·지각·결석을 체크한다
export default function Classes({
  view,
  programs,
  records,
  staffList,
  studentNames,
  now,
  onPrograms,
  onRecords,
  title = "수업 체크",
  unit = "수업",
  byTime = true,
}: Props) {
  const [panel, setPanel] = useState<"none" | "manage" | "month">("none");
  const today = classesOn(programs, view, byTime);
  const day = WEEK[fromKey(view).getDay()];

  return (
    <section className="panel bg-paper">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
        <div>
          <h2 className="font-display text-xl">{title}</h2>
          <p className="text-sm text-mute">신청 단원의 출석·지각·결석과 그날 담당 지도진을 남깁니다</p>
        </div>
        <div className="flex gap-2 text-sm">
          <button
            onClick={() => setPanel(panel === "month" ? "none" : "month")}
            aria-pressed={panel === "month"}
            className="rounded-md border border-chung px-3 py-1.5 font-semibold text-chung-deep hover:bg-chung-soft"
          >
            이달 출석 보기
          </button>
          <button
            onClick={() => setPanel(panel === "manage" ? "none" : "manage")}
            aria-pressed={panel === "manage"}
            className="rounded-md border border-chung px-3 py-1.5 font-semibold text-chung-deep hover:bg-chung-soft"
          >
            {unit} 관리
          </button>
        </div>
      </div>

      {panel === "manage" && (
        <ManagePrograms
          programs={programs}
          staffList={staffList}
          studentNames={studentNames}
          onChange={onPrograms}
          onClose={() => setPanel("none")}
          unit={unit}
        />
      )}
      {panel === "month" && <MonthView programs={programs} records={records} month={view.slice(0, 7)} first={today[0]?.id} />}

      {today.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-mute">
          이날({day})은 체크할 {unit}이 없습니다. 요일은 &lsquo;{unit} 관리&rsquo;에서 바꿀 수 있어요.
        </p>
      ) : (
        <div className="divide-y divide-line">
          {today.map((p) => {
            const rec = records.find((r) => r.id === recordId(view, p.id));
            const c = countMarks(rec, p.students);
            const staff = rec?.staff ?? p.staff;
            const markAll = () => {
              let next = records;
              for (const s of p.students) if (!rec?.marks[s]) next = setMark(next, p, view, s, "출석", now());
              onRecords(next);
            };
            return (
              <div key={p.id} className="px-4 py-3">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <h3 className="font-display text-lg">{p.name}</h3>
                  <span className="text-sm text-mute">
                    {weekdayLabel(p.weekdays)} · {p.time}
                  </span>
                  <label className="flex items-center gap-1 text-sm">
                    담당
                    <select
                      value={staff}
                      onChange={(e) => onRecords(setStaff(records, p, view, e.target.value))}
                      className="field py-0.5"
                    >
                      {[...new Set([...staffList, staff])].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                  <span className="ml-auto text-sm">
                    <b className="text-chung">출석 {c.출석}</b> · 지각 {c.지각} · <b className="text-hong">결석 {c.결석}</b>
                    {c.미체크 > 0 && <span className="text-mute"> · 미체크 {c.미체크}</span>}
                  </span>
                </div>

                {p.students.length === 0 ? (
                  <p className="mt-2 text-sm text-mute">단원이 없습니다. &lsquo;{unit} 관리&rsquo;에서 넣어 주세요.</p>
                ) : (
                  <>
                    <ul className="mt-2 divide-y divide-line border-y border-line">
                      {p.students.map((s) => {
                        const m = rec?.marks[s];
                        const late = m === "지각" || m === "결석";
                        return (
                          <li key={s} className="flex flex-wrap items-center gap-2 py-1.5">
                            <span className="min-w-0 flex-1 truncate font-medium">{s}</span>
                            {MARKS.map((mark) => (
                              <button
                                key={mark}
                                aria-pressed={m === mark}
                                onClick={() => onRecords(setMark(records, p, view, s, mark, now()))}
                                className={`w-14 rounded-md border py-1 text-sm font-semibold ${
                                  m === mark ? MARK_STYLE[mark] : "border-line bg-paper text-mute hover:border-ink hover:text-ink"
                                }`}
                              >
                                {mark}
                              </button>
                            ))}
                            {late && (
                              <input
                                value={rec?.reasons?.[s] ?? ""}
                                onChange={(e) => onRecords(setReason(records, view, p.id, s, e.target.value))}
                                placeholder={m === "결석" ? "결석 이유 (예: 감기, 가족 행사)" : "지각 이유 (예: 학원 늦게 끝남)"}
                                aria-label={`${s} ${m} 이유`}
                                className="field w-full py-1 text-sm"
                              />
                            )}
                          </li>
                        );
                      })}
                    </ul>
                    {c.미체크 > 0 && (
                      <button onClick={markAll} className="mt-2 text-sm font-semibold text-chung hover:underline">
                        체크 안 한 {c.미체크}명 모두 출석
                      </button>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

// 이달 출석: 수업별로 단원마다 출석 횟수, 지각·결석한 날짜, 날짜별 담당 지도진을 보여 준다
function MonthView({
  programs,
  records,
  month,
  first,
}: {
  programs: ClassProgram[];
  records: ClassRecord[];
  month: string;
  first?: string; // 처음 보여 줄 수업 (그날 열리는 수업)
}) {
  const [classId, setClassId] = useState(first ?? programs[0]?.id ?? "");
  const program = programs.find((p) => p.id === classId) ?? programs[0];
  if (!program) return <p className="border-b border-line bg-mat px-4 py-3 text-sm text-mute">등록된 수업이 없습니다.</p>;
  const { lines, staffByDay } = monthSummary(records, program, month);
  const [y, m] = month.split("-");

  return (
    <div className="border-b border-line bg-mat px-4 py-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <b>
          {y}년 {Number(m)}월
        </b>
        <select value={program.id} onChange={(e) => setClassId(e.target.value)} className="field py-0.5">
          {programs.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <span className="text-mute">수업한 날 {staffByDay.length}일</span>
      </div>
      <p className="mt-2 text-mute">
        날짜별 담당:{" "}
        {staffByDay.length ? staffByDay.map((d) => `${md(d.date)} ${d.staff}`).join(" · ") : "아직 체크한 날이 없습니다"}
      </p>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full border-collapse bg-paper">
          <thead>
            <tr className="border-b border-line text-xs text-mute">
              <th className="px-2 py-1.5 text-left font-semibold">단원</th>
              <th className="px-2 py-1.5 font-semibold">출석</th>
              <th className="px-2 py-1.5 text-left font-semibold">지각한 날</th>
              <th className="px-2 py-1.5 text-left font-semibold">결석한 날</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.student} className="border-b border-line">
                <td className="px-2 py-1.5 font-medium">{l.student}</td>
                <td className="px-2 py-1.5 text-center text-chung">{l.출석.length}회</td>
                <td className="px-2 py-1.5">{l.지각.map((d) => withWhy(d, l.이유)).join(", ") || "-"}</td>
                <td className="px-2 py-1.5 text-hong">{l.결석.map((d) => withWhy(d, l.이유)).join(", ") || "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// 수업 관리: 수업 이름, 요일, 시간, 담당 지도진, 신청 단원을 실장님이 정한다
function ManagePrograms({
  programs,
  staffList,
  studentNames,
  onChange,
  onClose,
  unit,
}: {
  programs: ClassProgram[];
  staffList: string[];
  studentNames: string[];
  onChange: (next: ClassProgram[]) => void;
  onClose: () => void;
  unit: string;
}) {
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const save = (p: ClassProgram) => {
    onChange(editing === "new" ? [...programs, { ...p, id: newId() }] : programs.map((x) => (x.id === p.id ? p : x)));
    setEditing(null);
  };
  const remove = (p: ClassProgram) => {
    if (confirm(`"${p.name}" ${unit}을(를) 삭제할까요? 지난 출석 기록은 남지만 이 ${unit}은(는) 더 나오지 않습니다.`)) {
      onChange(programs.filter((x) => x.id !== p.id));
    }
  };
  const blank: ClassProgram = { id: "", name: "", weekdays: [], time: "", staff: staffList[0] ?? "", students: [] };

  return (
    <div className="border-b border-line bg-mat px-4 py-3">
      <ul className="divide-y divide-line border-y border-line bg-paper">
        {programs.length === 0 && <li className="px-3 py-2 text-sm text-mute">등록된 {unit}이(가) 없습니다.</li>}
        {programs.map((p) =>
          editing === p.id ? (
            <li key={p.id} className="p-2">
              <ProgramForm initial={p} staffList={staffList} studentNames={studentNames} onSave={save} onCancel={() => setEditing(null)} unit={unit} />
            </li>
          ) : (
            <li key={p.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-3 py-2 text-sm">
              <b>{p.name}</b>
              <span className="text-mute">
                {weekdayLabel(p.weekdays)} · {p.time} · 담당 {p.staff}
              </span>
              <span className="text-mute">신청 {p.students.length}명</span>
              <span className="ml-auto flex gap-3 text-xs">
                <button onClick={() => setEditing(p.id)} className="font-semibold text-chung hover:underline">
                  수정
                </button>
                <button onClick={() => remove(p)} className="text-mute hover:text-hong">
                  삭제
                </button>
              </span>
            </li>
          ),
        )}
      </ul>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-2">
        {editing === "new" ? (
          <div className="w-full bg-paper p-2">
            <ProgramForm initial={blank} staffList={staffList} studentNames={studentNames} onSave={save} onCancel={() => setEditing(null)} unit={unit} />
          </div>
        ) : (
          <>
            <button onClick={() => setEditing("new")} className="rounded-md bg-chung px-3 py-1.5 text-sm font-semibold text-paper hover:bg-chung-deep">
              + {unit} 추가
            </button>
            <button onClick={onClose} className="px-2 py-1.5 text-sm text-mute hover:text-ink">
              닫기
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function ProgramForm({
  initial,
  staffList,
  studentNames,
  onSave,
  onCancel,
  unit,
}: {
  initial: ClassProgram;
  staffList: string[];
  studentNames: string[];
  onSave: (p: ClassProgram) => void;
  onCancel: () => void;
  unit: string;
}) {
  const [d, setD] = useState(initial);
  const [studentsText, setStudentsText] = useState(initial.students.join(", "));
  const students = [...new Set(studentsText.split(/[,\n]/).map((s) => s.trim()).filter(Boolean))];
  const missing = [
    !d.name.trim() && `${unit} 이름`,
    !d.time.trim() && "시간",
    d.weekdays.length === 0 && "요일",
  ].filter(Boolean);
  const toggleDay = (day: number) =>
    setD((x) => ({ ...x, weekdays: x.weekdays.includes(day) ? x.weekdays.filter((w) => w !== day) : [...x.weekdays, day] }));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (missing.length === 0) onSave({ ...d, name: d.name.trim(), time: d.time.trim(), students });
      }}
      className="flex flex-wrap items-end gap-2 text-sm"
    >
      <label className="flex flex-col gap-1">
        {unit} 이름
        <input value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} placeholder="예: 스킬업" className="field" />
      </label>
      <label className="flex flex-col gap-1">
        시간
        <input value={d.time} onChange={(e) => setD({ ...d, time: e.target.value })} placeholder="예: 17:00 - 17:50" className="field w-36" />
      </label>
      <label className="flex flex-col gap-1">
        담당 지도진
        <select value={d.staff} onChange={(e) => setD({ ...d, staff: e.target.value })} className="field">
          {[...new Set([...staffList, d.staff])].filter(Boolean).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1">요일</legend>
        <div className="flex">
          {WEEK_ORDER.map((day) => {
            const on = d.weekdays.includes(day);
            return (
              <button
                key={day}
                type="button"
                aria-pressed={on}
                onClick={() => toggleDay(day)}
                className={`-ml-px h-8 w-8 border text-sm font-semibold first:ml-0 ${
                  on ? "relative z-[1] border-chung bg-chung text-paper" : "border-line bg-paper text-mute hover:text-ink"
                }`}
              >
                {WEEK[day]}
              </button>
            );
          })}
        </div>
      </fieldset>
      <label className="flex w-full flex-col gap-1">
        신청 단원 <span className="text-xs text-mute">쉼표(,)로 구분해서 적어요. 지금 {students.length}명</span>
        <textarea
          value={studentsText}
          onChange={(e) => setStudentsText(e.target.value)}
          rows={2}
          placeholder="예: 예시 단원, 예시 단원2"
          className="field"
        />
      </label>
      {studentNames.length > 0 && (
        <p className="w-full text-xs text-mute">
          단원 정보에 있는 이름:{" "}
          {studentNames.map((n) => (
            <button
              key={n}
              type="button"
              disabled={students.includes(n)}
              onClick={() => setStudentsText([...students, n].join(", "))}
              className="mr-1 rounded border border-line px-1.5 hover:border-ink disabled:opacity-40"
            >
              + {n}
            </button>
          ))}
        </p>
      )}
      <div className="flex w-full items-center gap-2">
        {missing.length > 0 && <span className="text-xs text-hong">{missing.join(", ")}을(를) 채워 주세요.</span>}
        <span className="ml-auto flex gap-2">
          <button type="button" onClick={onCancel} className="px-2 py-1.5 text-mute hover:text-ink">
            취소
          </button>
          <button
            disabled={missing.length > 0}
            className="rounded-md bg-chung px-4 py-1.5 font-semibold text-paper hover:bg-chung-deep disabled:bg-line disabled:text-mute"
          >
            {unit} 저장
          </button>
        </span>
      </div>
    </form>
  );
}

// 지각·결석자 체크란: 그날 지각·결석한 단원을 한곳에 모아, 이유를 받았는지와 확인(연락)했는지를 체크한다
export function Absentees({
  view,
  programs,
  records,
  onRecords,
  byTime = true,
}: {
  view: string;
  programs: ClassProgram[];
  records: ClassRecord[];
  onRecords: (next: ClassRecord[]) => void;
  byTime?: boolean; // false면 목록 순서대로
}) {
  const list = issuesOn(programs, records, view, byTime);
  const late = list.filter((i) => i.mark === "지각").length;
  const absent = list.length - late;
  const open = list.filter((i) => !i.followed).length;

  return (
    <section className="panel bg-paper">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-4 py-3">
        <h2 className="font-display text-xl">지각·결석자 체크</h2>
        <p className="text-sm">
          지각 {late} · <b className="text-hong">결석 {absent}</b>
          {open > 0 ? <span className="text-hong"> · 확인 안 함 {open}</span> : list.length > 0 && <span className="text-chung"> · 모두 확인</span>}
        </p>
      </div>
      {list.length === 0 ? (
        <p className="px-4 py-5 text-center text-sm text-mute">이날 지각·결석한 단원이 없습니다. 아래 출석부에서 체크하면 여기에 모입니다.</p>
      ) : (
        <ul className="divide-y divide-line">
          {list.map((i) => (
            <li key={`${i.program.id}-${i.student}`} className={`flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 ${i.followed ? "opacity-60" : ""}`}>
              <span className={`rounded-md border px-1.5 text-xs font-bold ${MARK_STYLE[i.mark]}`}>{i.mark}</span>
              <span className="font-medium">{i.student}</span>
              <span className="text-sm text-mute">{i.program.name}</span>
              <span className={`order-last w-full text-sm sm:order-none sm:w-auto sm:min-w-0 sm:flex-1 ${i.reason ? "" : "text-hong"}`}>
                {i.reason ? `이유: ${i.reason}` : "이유 미입력"}
              </span>
              <button
                onClick={() => onRecords(toggleFollowed(records, view, i.program.id, i.student))}
                aria-pressed={i.followed}
                className={`ml-auto rounded-md border px-2.5 py-1 text-sm font-semibold ${
                  i.followed ? "border-chung bg-chung-soft text-chung-deep" : "border-ink hover:bg-chung-soft hover:text-chung-deep"
                }`}
              >
                {i.followed ? "✓ 확인함" : "확인"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
