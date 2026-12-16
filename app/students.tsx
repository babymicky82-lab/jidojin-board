"use client";

import { useState } from "react";
import { nameProblem } from "./lib/students";

// 단원 한 명의 기본 정보. 상담 기록과는 단원 이름으로 연결된다.
export type Student = {
  name: string;
  photo?: string; // 작게 줄인 사진 (data URL)
  school?: string; // 소속 학교
  phone?: string; // 단원 연락처
  parentPhone?: string; // 부모님 연락처
  address?: string;
  poomdanNo?: string; // 품·단증 번호
  instagram?: string;
  kakao?: string; // 카카오톡 ID
  note?: string; // 특이사항
  medical?: string; // 병원 진료 내용
  graduated?: string; // 졸업한 날 (YYYY-MM-DD). 있으면 졸업생
  group?: string; // 반 (초등부·주니어시범단·선수단·취미반·성인부·품단증반·입시반·기타)
};

// 단원이 다니는 반 고르기
export const STUDENT_GROUPS = ["초등부", "주니어시범단", "선수단", "취미반", "성인부", "품단증반", "입시반", "기타"];

type Field = { key: Exclude<keyof Student, "name" | "photo" | "graduated" | "group">; label: string; placeholder: string; long?: boolean };

const BASIC: Field[] = [
  { key: "school", label: "소속 학교", placeholder: "예: OO중학교 2학년" },
  { key: "instagram", label: "인스타그램", placeholder: "@아이디" },
  { key: "kakao", label: "카카오톡 ID", placeholder: "카톡 아이디" },
  { key: "note", label: "특이사항", placeholder: "예: 왼쪽 무릎 부상 이력, 수요일 학원", long: true },
];
const PRIVATE: Field[] = [
  { key: "phone", label: "단원 연락처", placeholder: "010-0000-0000" },
  { key: "parentPhone", label: "부모님 연락처", placeholder: "010-0000-0000 (어머니)" },
  { key: "address", label: "주소", placeholder: "시·구·동, 상세 주소" },
  { key: "poomdanNo", label: "품·단증 번호", placeholder: "품·단증 번호" },
  { key: "medical", label: "병원 진료", placeholder: "예: 12/10 OO정형외과, 발목 염좌, 2주 점프 금지", long: true },
];

// 사진은 브라우저 저장 공간을 아끼려고 한 변 240px 이하 JPEG로 줄여서 저장한다
function shrinkPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 240 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(img.src);
      resolve(canvas.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

// 오늘 날짜 (YYYY-MM-DD, 이 기기 시각 기준)
const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const telHref = (v: string) => `tel:${v.replace(/[^0-9+]/g, "")}`;

// ── 단원 정보 카드 ───────────────────────────────────────
export function StudentCard({ student, onEdit }: { student: Student; onEdit: () => void }) {
  const [open, setOpen] = useState(false);
  const s = student;
  const hasPrivate = PRIVATE.some((f) => s[f.key]);

  return (
    <div className={`flex gap-4 border-l-4 p-3 ${s.graduated ? "border-mute bg-mat" : "border-chung bg-chung-soft/60"}`}>
      <div className="h-24 w-20 shrink-0 overflow-hidden rounded-md bg-line">
        {s.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={s.photo} alt={`${s.name} 사진`} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-mute">사진 없음</div>
        )}
      </div>
      <div className="min-w-0 flex-1 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <b className="text-base">{s.name}</b>
          {s.graduated && (
            <span className="rounded-full bg-ink px-2 py-0.5 text-xs font-semibold text-paper">
              🎓 졸업 {s.graduated.replaceAll("-", ".")}
            </span>
          )}
          {s.group && <span className="rounded-full border border-chung px-2 py-0.5 text-xs font-semibold text-chung-deep">{s.group}</span>}
          {s.school && <span className="text-mute">{s.school}</span>}
          <button onClick={onEdit} className="ml-auto text-xs text-chung hover:underline">
            단원 정보 수정
          </button>
        </div>
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-ink">
          {s.instagram && (
            <a
              href={`https://instagram.com/${s.instagram.replace(/^@/, "")}`}
              target="_blank"
              rel="noreferrer"
              className="text-hong hover:underline"
            >
              인스타 {s.instagram}
            </a>
          )}
          {s.kakao && <span>카톡 {s.kakao}</span>}
        </div>
        {s.note && <p className="mt-1 whitespace-pre-wrap text-hong-deep">특이사항: {s.note}</p>}

        {hasPrivate && (
          <div className="mt-2">
            <button onClick={() => setOpen((v) => !v)} className="text-xs font-semibold text-mute hover:underline">
              개인정보 {open ? "접기" : "펼치기"}
            </button>
            {open && (
              <dl className="mt-1 grid grid-cols-[6.5rem_1fr] gap-x-2 gap-y-0.5 rounded bg-paper p-2">
                {PRIVATE.filter((f) => s[f.key]).map((f) => (
                  <div key={f.key} className="contents">
                    <dt className="text-mute">{f.label}</dt>
                    <dd className="whitespace-pre-wrap">
                      {f.key === "phone" || f.key === "parentPhone" ? (
                        <a href={telHref(s[f.key]!)} className="text-chung hover:underline">
                          {s[f.key]}
                        </a>
                      ) : (
                        s[f.key]
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ── 단원 정보 입력·수정 폼 ─────────────────────────────────
export function StudentForm({
  initial,
  students,
  oldName,
  onSave,
  onCancel,
}: {
  initial: Student;
  students: Student[]; // 이미 등록된 단원 (이름 겹침 확인용)
  oldName?: string; // 고치는 중이면 원래 이름
  onSave: (s: Student) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<Student>(initial);
  const [photoError, setPhotoError] = useState("");
  const [nameError, setNameError] = useState("");
  const set = (k: keyof Student, v: string) => setDraft((d) => ({ ...d, [k]: v || undefined }));

  const pickPhoto = async (file?: File) => {
    if (!file) return;
    try {
      setPhotoError("");
      set("photo", await shrinkPhoto(file));
    } catch {
      setPhotoError("사진을 읽지 못했습니다. 다른 사진을 골라 주세요.");
    }
  };

  const input = (f: Field) => (
    <label key={f.key} className={`flex flex-col gap-1 ${f.long ? "sm:col-span-2" : ""}`}>
      {f.label}
      {f.long ? (
        <textarea
          rows={2}
          value={draft[f.key] ?? ""}
          onChange={(e) => set(f.key, e.target.value)}
          placeholder={f.placeholder}
          className="field"
        />
      ) : (
        <input
          value={draft[f.key] ?? ""}
          onChange={(e) => set(f.key, e.target.value)}
          placeholder={f.placeholder}
          className="field"
        />
      )}
    </label>
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        // 다른 단원과 이름이 겹치면 그 단원의 정보를 덮어쓰게 되므로 저장하지 않는다
        const problem = nameProblem(students, draft.name, oldName);
        setNameError(problem ?? "");
        if (!problem) onSave({ ...draft, name: draft.name.trim() });
      }}
      className="space-y-3 bg-paper p-3 text-sm"
    >
      <div className="flex gap-4">
        <div className="flex w-24 shrink-0 flex-col items-center gap-1">
          <div className="h-28 w-24 overflow-hidden rounded-md bg-line">
            {draft.photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={draft.photo} alt="단원 사진" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-mute">사진 없음</div>
            )}
          </div>
          <label className="cursor-pointer text-xs text-chung hover:underline">
            사진 {draft.photo ? "바꾸기" : "올리기"}
            <input type="file" accept="image/*" className="hidden" onChange={(e) => pickPhoto(e.target.files?.[0])} />
          </label>
          {draft.photo && (
            <button type="button" onClick={() => set("photo", "")} className="text-xs text-mute hover:text-hong">
              사진 삭제
            </button>
          )}
          {photoError && <p className="text-xs text-hong">{photoError}</p>}
        </div>
        <div className="grid flex-1 gap-2 sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            단원 이름
            <input
              required
              value={draft.name}
              onChange={(e) => {
                setDraft((d) => ({ ...d, name: e.target.value }));
                setNameError("");
              }}
              aria-invalid={!!nameError}
              aria-describedby={nameError ? "student-name-error" : undefined}
              className="field"
            />
            {nameError && (
              <span id="student-name-error" role="alert" className="text-xs font-medium text-hong">
                {nameError}
              </span>
            )}
          </label>
          <label className="flex flex-col gap-1">
            반
            <select value={draft.group ?? ""} onChange={(e) => set("group", e.target.value)} className="field">
              <option value="">반 고르기</option>
              {[...new Set([...STUDENT_GROUPS, ...(draft.group ? [draft.group] : [])])].map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </label>
          {BASIC.map(input)}
          <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
            <label className="flex items-center gap-1.5 font-semibold">
              <input
                type="checkbox"
                checked={!!draft.graduated}
                onChange={(e) => set("graduated", e.target.checked ? todayKey() : "")}
                className="h-4 w-4 accent-chung"
              />
              졸업생
            </label>
            {draft.graduated && (
              <label className="flex items-center gap-1.5">
                졸업한 날
                <input
                  type="date"
                  required
                  value={draft.graduated}
                  onChange={(e) => set("graduated", e.target.value)}
                  className="field"
                />
              </label>
            )}
            <span className="text-xs text-mute">졸업생은 출석부·수업·대회의 이름 고르기에서 빠지고, 기록은 그대로 남습니다.</span>
          </div>
        </div>
      </div>
      <fieldset className="grid gap-2 rounded border border-dashed border-line p-2 sm:grid-cols-2">
        <legend className="px-1 text-xs font-semibold text-mute">개인정보 (카드에서는 접힌 채로 보입니다)</legend>
        {PRIVATE.map(input)}
      </fieldset>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded px-3 py-1.5 text-mute">
          취소
        </button>
        <button className="rounded-md bg-chung px-4 py-1.5 font-semibold text-paper">단원 정보 저장</button>
      </div>
    </form>
  );
}
