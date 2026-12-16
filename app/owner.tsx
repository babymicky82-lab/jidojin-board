"use client";

import { useState } from "react";
import { DEFAULT_STAFF, staffProblem } from "./lib/staff";

// ── 담당자 설정 ─────────────────────────────────────────────
// 업무·수업 담당자로 고를 지도진 명단을 실장님이 더하거나 뺀다.
// 명단에서 빼도 이미 적힌 업무·출석 기록의 이름은 그대로 남는다.
export function StaffSettings({
  staff,
  onChange,
  onClose,
}: {
  staff: string[];
  onChange: (next: string[]) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  const add = () => {
    const problem = staffProblem(staff, name);
    if (problem) return setError(problem);
    onChange([...staff, name.trim()]);
    setName("");
  };

  const remove = (n: string) => {
    if (staff.length <= 1) return setError("담당자는 한 명 이상 있어야 합니다.");
    if (confirm(`"${n}"을(를) 담당자 명단에서 뺄까요? 이미 적힌 업무와 기록의 이름은 그대로 남습니다.`)) {
      onChange(staff.filter((x) => x !== n));
    }
  };

  return (
    <div className="border-y border-line bg-mat px-4 py-3 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="font-display text-lg">담당자 설정</h3>
        <p className="text-mute">여기 명단이 업무·수업·출석부·지도진 출근의 담당자 고르기에 나옵니다.</p>
      </div>
      <ul className="mt-2 flex flex-wrap gap-2">
        {staff.map((n) => (
          <li key={n} className="flex items-center gap-2 rounded-md border border-line bg-paper px-3 py-1.5">
            <b>{n}</b>
            <button onClick={() => remove(n)} className="text-xs text-mute hover:text-hong" aria-label={`${n} 빼기`}>
              빼기
            </button>
          </li>
        ))}
      </ul>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
        className="mt-3 flex flex-wrap items-end gap-2"
      >
        <label className="flex flex-col gap-1">
          새 담당자 이름
          <input
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError("");
            }}
            placeholder="예: 박코치"
            className="field"
          />
        </label>
        <button className="rounded-md bg-chung px-4 py-1.5 font-semibold text-paper hover:bg-chung-deep">+ 담당자 추가</button>
        {staff.join() !== DEFAULT_STAFF.join() && (
          <button
            type="button"
            onClick={() => confirm("담당자 명단을 처음(이감독, 허코치)으로 되돌릴까요?") && onChange(DEFAULT_STAFF)}
            className="px-2 py-1.5 text-mute hover:text-ink"
          >
            처음 명단으로
          </button>
        )}
        <button type="button" onClick={onClose} className="ml-auto px-2 py-1.5 text-mute hover:text-ink">
          닫기
        </button>
        {error && (
          <p role="alert" className="w-full text-xs font-medium text-hong">
            {error}
          </p>
        )}
      </form>
    </div>
  );
}
