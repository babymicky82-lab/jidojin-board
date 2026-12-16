"use client";

import { useState } from "react";
import { MAIN_SECTIONS, SECTIONS, WEEK, WEEK_ORDER, assigneeLabel, assigneeOn, newId, weekdayLabel, type FixedTemplate, type Section } from "./lib/tasks";

type Props = {
  templates: FixedTemplate[];
  assignees: string[];
  onChange: (next: FixedTemplate[]) => void;
  onClose: () => void;
};

// 고정 업무 관리: 매일(또는 고른 요일마다) 업무보드에 자동으로 들어갈 업무를 실장님이 정한다
export default function FixedTasks({ templates, assignees, onChange, onClose }: Props) {
  const [editing, setEditing] = useState<string | "new" | null>(null);

  const save = (t: FixedTemplate) => {
    onChange(editing === "new" ? [...templates, { ...t, id: newId() }] : templates.map((x) => (x.id === t.id ? t : x)));
    setEditing(null);
  };

  const remove = (t: FixedTemplate) => {
    if (confirm(`"${t.content}" 고정 업무를 삭제할까요? 내일부터 업무보드에 나오지 않습니다.`)) {
      onChange(templates.filter((x) => x.id !== t.id));
    }
  };

  return (
    <div className="border-y border-line bg-mat px-4 py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="font-display text-lg">고정 업무 관리</h3>
        <p className="text-sm text-mute">바꾼 내용은 내일 업무부터 반영됩니다. 오늘과 지난 날짜의 업무는 그대로입니다.</p>
      </div>

      {SECTIONS.map((sec) => {
        const rows = templates.filter((t) => t.section === sec);
        if (!rows.length && !MAIN_SECTIONS.includes(sec)) return null; // 고정 업무가 있는 구분만 보여 준다
        return (
          <div key={sec} className="mt-3">
            <h4 className="mb-1 text-sm font-bold">{sec}</h4>
            <ul className="divide-y divide-line border-y border-line bg-paper">
              {rows.length === 0 && <li className="px-3 py-2 text-sm text-mute">{sec} 고정 업무가 없습니다.</li>}
              {rows.map((t) =>
                editing === t.id ? (
                  <li key={t.id} className="p-2">
                    <TemplateForm initial={t} assignees={assignees} onSave={save} onCancel={() => setEditing(null)} />
                  </li>
                ) : (
                  <li key={t.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-3 py-2 text-sm">
                    <span className="w-52 shrink-0 text-mute">{t.slot}</span>
                    <span className="font-medium">{t.content}</span>
                    <span className="text-mute">{assigneeLabel(t)}</span>
                    <span
                      className={`rounded-md border px-1.5 text-xs font-semibold ${
                        t.weekdays.length ? "border-ink" : "border-hong text-hong"
                      }`}
                    >
                      {weekdayLabel(t.weekdays)}
                    </span>
                    <span className="ml-auto flex gap-3 text-xs">
                      <button onClick={() => setEditing(t.id)} className="font-semibold text-chung hover:underline">
                        수정
                      </button>
                      <button onClick={() => remove(t)} className="text-mute hover:text-hong">
                        삭제
                      </button>
                    </span>
                  </li>
                ),
              )}
            </ul>
          </div>
        );
      })}

      <div className="mt-3 flex flex-wrap items-start justify-between gap-2">
        {editing === "new" ? (
          <div className="w-full bg-paper p-2">
            <TemplateForm
              initial={{ id: "", section: "수업", slot: "", content: "", assignee: assignees[0], weekdays: [1, 2, 3, 4, 5] }}
              assignees={assignees}
              onSave={save}
              onCancel={() => setEditing(null)}
            />
          </div>
        ) : (
          <button
            onClick={() => setEditing("new")}
            className="rounded-md bg-chung px-3 py-1.5 text-sm font-semibold text-paper hover:bg-chung-deep"
          >
            + 고정 업무 추가
          </button>
        )}
        {editing !== "new" && (
          <button onClick={onClose} className="px-2 py-1.5 text-sm text-mute hover:text-ink">
            닫기
          </button>
        )}
      </div>
    </div>
  );
}

// 고정 업무 한 줄 입력·수정 폼
function TemplateForm({
  initial,
  assignees,
  onSave,
  onCancel,
}: {
  initial: FixedTemplate;
  assignees: string[];
  onSave: (t: FixedTemplate) => void;
  onCancel: () => void;
}) {
  const [d, setD] = useState(initial);
  const toggleDay = (day: number) =>
    setD((x) => ({ ...x, weekdays: x.weekdays.includes(day) ? x.weekdays.filter((w) => w !== day) : [...x.weekdays, day] }));
  const ready = d.content.trim() && d.slot.trim() && d.weekdays.length > 0;
  // 요일마다 다른 담당자를 정하는지 (요일별 담당자가 하나라도 있으면 켜진 채로 연다)
  const [perDay, setPerDay] = useState(!!d.byDay && Object.keys(d.byDay).length > 0);
  const setDay = (day: number, who: string) =>
    setD((x) => ({ ...x, byDay: { ...x.byDay, [String(day)]: who } }));
  // 저장할 때: 고른 요일 중 기본 담당자와 다른 요일만 남긴다
  const cleanByDay = (x: FixedTemplate) => {
    if (!perDay || !x.byDay) return undefined;
    const kept = Object.fromEntries(
      Object.entries(x.byDay).filter(([day, who]) => x.weekdays.includes(Number(day)) && who && who !== x.assignee),
    );
    return Object.keys(kept).length ? kept : undefined;
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) onSave({ ...d, slot: d.slot.trim(), content: d.content.trim(), byDay: cleanByDay(d) });
      }}
      className="flex flex-wrap items-end gap-2 text-sm"
    >
      <label className="flex flex-col gap-1">
        구분
        <select value={d.section} onChange={(e) => setD({ ...d, section: e.target.value as Section })} className="field">
          {SECTIONS.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        반·시간 / 채널
        <input
          required
          value={d.slot}
          onChange={(e) => setD({ ...d, slot: e.target.value })}
          placeholder="예: 선수단 7:00 - 8:00"
          className="field"
        />
      </label>
      <label className="flex min-w-56 flex-1 flex-col gap-1">
        업무 내용
        <input
          required
          value={d.content}
          onChange={(e) => setD({ ...d, content: e.target.value })}
          placeholder="예: 지정음원 반복 연습"
          className="field"
        />
      </label>
      <label className="flex flex-col gap-1">
        {perDay ? "기본 담당자" : "담당자"}
        <select value={d.assignee} onChange={(e) => setD({ ...d, assignee: e.target.value })} className="field">
          {[...new Set([...assignees, d.assignee])].map((a) => (
            <option key={a}>{a}</option>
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
      <div className="w-full">
        <label className="flex items-center gap-1.5 font-semibold">
          <input type="checkbox" checked={perDay} onChange={(e) => setPerDay(e.target.checked)} className="h-4 w-4 accent-chung" />
          요일마다 담당자 다르게
        </label>
        {perDay && (
          <div className="mt-1.5 flex flex-wrap gap-2">
            {WEEK_ORDER.filter((day) => d.weekdays.includes(day)).map((day) => (
              <label key={day} className="flex items-center gap-1 rounded-md border border-line bg-paper px-2 py-1">
                <b>{WEEK[day]}</b>
                <select value={assigneeOn(d, day)} onChange={(e) => setDay(day, e.target.value)} className="field py-0.5">
                  {[...new Set([...assignees, assigneeOn(d, day)])].map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        )}
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={onCancel} className="px-2 py-1.5 text-mute hover:text-ink">
          취소
        </button>
        <button
          disabled={!ready}
          className="rounded-md bg-chung px-4 py-1.5 font-semibold text-paper hover:bg-chung-deep disabled:bg-line disabled:text-mute"
        >
          고정 업무 저장
        </button>
      </div>
      {d.weekdays.length === 0 && <p className="w-full text-xs text-hong">요일을 하나 이상 골라 주세요.</p>}
    </form>
  );
}
