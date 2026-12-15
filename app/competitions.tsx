"use client";

import { useEffect, useState } from "react";
import { listOr, loadSaved, type Loaded } from "./lib/storage";
import StorageWarning from "./storage-warning";

// ── 데이터 모양 ────────────────────────────────────────────
export type Medal = "금" | "은" | "동" | "입상" | "참가";

// 참가 단원 한 명. 성적은 대회가 끝난 뒤 고른다.
type Participant = {
  id: string;
  name: string; // 단원 이름
  division: string; // 종목·부문 (예: 개인 품새 중등부)
  medal?: Medal; // 비어 있으면 결과 전
  note?: string;
};

export type Competition = {
  id: string;
  name: string;
  start: string; // YYYY-MM-DD
  end?: string;
  place: string;
  lodging?: string; // 숙소 이름·주소·연락처·체크인
  meals?: string; // 식사 계획
  memo?: string;
  participants: Participant[];
};

export const COMPETITION_KEY = "jidojin-competitions-v1";
const MEDALS: Medal[] = ["금", "은", "동", "입상", "참가"];
const MEDAL_STYLE: Record<Medal, string> = {
  금: "bg-gold text-ink",
  은: "bg-silver text-ink",
  동: "bg-bronze text-ink",
  입상: "bg-chung-soft text-chung-deep",
  참가: "bg-mat text-mute",
};

// ── 날짜 도우미 ────────────────────────────────────────────
const pad = (n: number) => String(n).padStart(2, "0");
const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = (k: string) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
const dayLabel = (k: string) => {
  const d = fromKey(k);
  return `${d.getMonth() + 1}/${d.getDate()}(${WEEK[d.getDay()]})`;
};
const period = (c: Competition) =>
  c.end && c.end !== c.start ? `${dayLabel(c.start)} ~ ${dayLabel(c.end)}` : dayLabel(c.start);
const dday = (c: Competition, today: string) => {
  const diff = Math.round((fromKey(c.start).getTime() - fromKey(today).getTime()) / 86400000);
  if (today >= c.start && today <= (c.end ?? c.start)) return { label: "진행 중", style: "bg-hong text-paper" };
  if (diff > 0) return { label: `D-${diff}`, style: diff <= 14 ? "bg-hong-soft text-hong-deep" : "bg-mat text-mute" };
  return { label: "종료", style: "bg-line text-mute" };
};

let seq = 0;
const newId = () => `${Date.now().toString(36)}-${(seq++).toString(36)}`;

function seed(today: string): Competition[] {
  const y = fromKey(today).getFullYear();
  const d = (m: number, day: number) => `${y}-${pad(m)}-${pad(day)}`;
  const r = (name: string, division: string, medal?: Medal, note?: string): Participant => ({ id: newId(), name, division, medal, note });
  return [
    {
      id: newId(),
      name: "시도 품새 선발전",
      start: d(9, 13),
      place: "OO시 실내체육관",
      lodging: "당일 대회 (숙박 없음)",
      meals: "점심: 도시락 단체 주문 (12명) · 간식 바나나·물",
      participants: [
        r("예시 단원", "개인 품새 중등부", "금", "전국 대회 출전권 획득"),
        r("예시 단원2", "개인 품새 고등부", "동"),
        r("예시 단원3", "개인 품새 초등부", "참가"),
      ],
    },
    {
      id: newId(),
      name: "전국 품새 대회",
      start: d(10, 17),
      end: d(10, 19),
      place: "OO체육관 (OO시)",
      lodging: "OO호텔 · 2인 1실 6실 · 체크인 10/16 15시 · 숙소 연락처 000-0000-0000",
      meals: "10/16 저녁 숙소 근처 식당 예약 · 10/17~19 아침 호텔 조식, 점심 도시락, 저녁 단체 식당",
      memo: "출발 10/16 12시 도장 앞 · 대형 버스 1대",
      participants: [r("예시 단원", "개인 품새 중등부", "은"), r("예시 단원2", "개인 품새 고등부", "입상", "5위")],
    },
    {
      id: newId(),
      name: "동계 오픈 품새 대회",
      start: d(12, 27),
      end: d(12, 28),
      place: "OO대학교 체육관",
      meals: "점심 도시락 주문 예정",
      participants: [r("예시 단원", "개인 품새 중등부"), r("예시 단원3", "개인 품새 초등부"), r("예시 단원4", "복식 품새 초등부")],
    },
  ];
}

// 저장된 기록을 읽는다. 읽지 못하면 원래 기록을 따로 보관하고 예시 데이터를 보여 준다 (lib/storage.ts)
function load(today: string): Loaded<Competition[]> {
  return loadSaved(
    COMPETITION_KEY,
    (parsed) => {
      if (!Array.isArray(parsed)) throw new Error("대회 기록의 모양이 예상과 다릅니다");
      return (parsed as Competition[]).map((c) => ({ ...c, participants: listOr(c.participants) }));
    },
    () => seed(today),
  );
}

// 일정·계획 탭에서 대회를 달력에 함께 보여 주려고 읽기 전용으로 꺼낸다
export function readCompetitions(): Competition[] {
  const today = toKey(new Date());
  const list = load(today).data;
  if (!localStorage.getItem(COMPETITION_KEY)) localStorage.setItem(COMPETITION_KEY, JSON.stringify(list));
  return list;
}

// ── 화면 ─────────────────────────────────────────────────
export default function Competitions({ studentNames }: { studentNames: string[] }) {
  const today = toKey(new Date());
  const [loaded] = useState(() => load(today));
  const [list, setList] = useState<Competition[]>(loaded.data);
  const [year, setYear] = useState(fromKey(today).getFullYear());
  const [editing, setEditing] = useState<Competition | "new" | null>(null);

  useEffect(() => {
    // 원래 기록을 보관하지 못한 채 읽기에 실패했다면, 원래 기록을 지키기 위해 덮어쓰지 않는다
    if (!loaded.canSave) return;
    localStorage.setItem(COMPETITION_KEY, JSON.stringify(list));
  }, [list, loaded.canSave]);

  const ofYear = list.filter((c) => c.start.startsWith(String(year))).sort((a, b) => a.start.localeCompare(b.start));
  const tally = MEDALS.slice(0, 3).map((m) => ({ m, n: ofYear.flatMap((c) => c.participants).filter((p) => p.medal === m).length }));

  const update = (id: string, f: (c: Competition) => Competition) => setList((l) => l.map((c) => (c.id === id ? f(c) : c)));

  const save = (form: FormData) => {
    const get = (k: string) => String(form.get(k) || "").trim();
    if (!get("name") || !get("start")) return;
    const base = {
      name: get("name"),
      start: get("start"),
      end: get("end") && get("end") > get("start") ? get("end") : undefined,
      place: get("place"),
      lodging: get("lodging") || undefined,
      meals: get("meals") || undefined,
      memo: get("memo") || undefined,
    };
    if (editing === "new") setList((l) => [...l, { ...base, id: newId(), participants: [] }]);
    else if (editing) update(editing.id, (c) => ({ ...c, ...base }));
    setYear(fromKey(base.start).getFullYear());
    setEditing(null);
  };

  const remove = (c: Competition) => {
    if (confirm(`"${c.name}" 대회를 삭제할까요? 성적 기록도 함께 지워집니다.`)) setList((l) => l.filter((x) => x.id !== c.id));
  };

  const addParticipant = (id: string, form: FormData) => {
    const name = String(form.get("name") || "").trim();
    if (!name) return;
    const p: Participant = { id: newId(), name, division: String(form.get("division") || "").trim() };
    update(id, (c) => ({ ...c, participants: [...c.participants, p] }));
  };

  const updateParticipant = (cid: string, pid: string, patch: Partial<Participant>) =>
    update(cid, (c) => ({ ...c, participants: c.participants.map((p) => (p.id === pid ? { ...p, ...patch } : p)) }));

  const months = Array.from(new Set(ofYear.map((c) => fromKey(c.start).getMonth())));
  const e = editing && editing !== "new" ? editing : null;

  return (
    <>
    <StorageWarning loaded={loaded} label="대회" />
    <main className="mx-auto max-w-5xl space-y-4 px-4 py-6">
      <section className="flex flex-wrap items-center justify-between gap-3 panel px-4 py-3">
        <div className="flex items-center gap-2">
          <button onClick={() => setYear(year - 1)} className="h-8 w-8 rounded-md hover:bg-chung-soft hover:text-chung-deep">
            ◀
          </button>
          <h1 className="min-w-36 text-center font-display text-2xl tracking-tight">{year}년 대회</h1>
          <button onClick={() => setYear(year + 1)} className="h-8 w-8 rounded-md hover:bg-chung-soft hover:text-chung-deep">
            ▶
          </button>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-mute">대회 {ofYear.length}개</span>
          {tally.map(({ m, n }) => (
            <span key={m} className={`rounded px-2 py-0.5 font-bold ${MEDAL_STYLE[m]}`}>
              {m} {n}
            </span>
          ))}
        </div>
        <button onClick={() => setEditing(editing === "new" ? null : "new")} className="rounded-md bg-hong px-3 py-1.5 text-sm font-semibold text-paper hover:bg-hong-deep">
          + 대회 등록
        </button>
      </section>

      {editing && (
        <form key={e?.id ?? "new"} action={save} className="grid gap-2 rounded-sm border-t-[3px] border-hong bg-paper p-3 text-sm sm:grid-cols-4">
          <b className="sm:col-span-4">{e ? `"${e.name}" 수정` : "새 대회 등록"}</b>
          <label className="flex flex-col gap-1 sm:col-span-2">
            대회 이름
            <input name="name" required defaultValue={e?.name} placeholder="예: 전국 품새 대회" className="field" />
          </label>
          <label className="flex flex-col gap-1">
            시작일
            <input name="start" type="date" required defaultValue={e?.start} className="field" />
          </label>
          <label className="flex flex-col gap-1">
            종료일 (선택)
            <input name="end" type="date" defaultValue={e?.end} className="field" />
          </label>
          <label className="flex flex-col gap-1 sm:col-span-4">
            장소
            <input name="place" defaultValue={e?.place} placeholder="예: OO체육관 (OO시)" className="field" />
          </label>
          <label className="flex flex-col gap-1 sm:col-span-2">
            숙소
            <textarea name="lodging" rows={2} defaultValue={e?.lodging} placeholder="숙소 이름 · 방 배정 · 체크인 시간 · 연락처" className="field" />
          </label>
          <label className="flex flex-col gap-1 sm:col-span-2">
            식사
            <textarea name="meals" rows={2} defaultValue={e?.meals} placeholder="날짜별 아침·점심·저녁 계획, 도시락 주문" className="field" />
          </label>
          <label className="flex flex-col gap-1 sm:col-span-3">
            메모 (선택)
            <input name="memo" defaultValue={e?.memo} placeholder="예: 출발 시간·차량, 준비물" className="field" />
          </label>
          <div className="flex items-end gap-2">
            <button type="button" onClick={() => setEditing(null)} className="rounded px-3 py-1.5 text-mute">
              취소
            </button>
            <button className="flex-1 rounded-md bg-chung px-3 py-1.5 font-semibold text-paper">저장</button>
          </div>
        </form>
      )}

      {ofYear.length === 0 && <p className="panel p-6 text-center text-sm text-mute">{year}년에 등록된 대회가 없습니다.</p>}

      <datalist id="competition-students">
        {studentNames.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>

      {months.map((m) => (
        <section key={m}>
          <h2 className="mb-2 font-display text-xl">{m + 1}월</h2>
          <div className="space-y-3">
            {ofYear
              .filter((c) => fromKey(c.start).getMonth() === m)
              .map((c) => {
                const dd = dday(c, today);
                return (
                  <article key={c.id} className="panel overflow-hidden">
                    <header className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2.5">
                      <span className={`rounded px-1.5 py-0.5 text-xs font-bold ${dd.style}`}>{dd.label}</span>
                      <h3 className="text-base font-bold">{c.name}</h3>
                      <div className="ml-auto flex gap-3 text-xs">
                        <button onClick={() => setEditing(c)} className="font-semibold text-chung hover:underline">
                          수정
                        </button>
                        <button onClick={() => remove(c)} className="text-mute hover:text-hong">
                          삭제
                        </button>
                      </div>
                    </header>

                    <dl className="grid gap-x-4 gap-y-1.5 px-4 py-3 text-sm sm:grid-cols-[4.5rem_1fr]">
                      <dt className="font-semibold text-mute">기간</dt>
                      <dd>{period(c)}</dd>
                      <dt className="font-semibold text-mute">장소</dt>
                      <dd>{c.place || <span className="text-mute/60">미정</span>}</dd>
                      <dt className="font-semibold text-mute">숙소</dt>
                      <dd className="whitespace-pre-wrap">{c.lodging || <span className="text-mute/60">미정</span>}</dd>
                      <dt className="font-semibold text-mute">식사</dt>
                      <dd className="whitespace-pre-wrap">{c.meals || <span className="text-mute/60">미정</span>}</dd>
                      {c.memo && (
                        <>
                          <dt className="font-semibold text-mute">메모</dt>
                          <dd className="whitespace-pre-wrap">{c.memo}</dd>
                        </>
                      )}
                    </dl>

                    {/* 참가 단원 · 성적 */}
                    <div className="border-t border-line px-4 py-3">
                      <h4 className="mb-1.5 text-sm font-bold">
                        참가 단원과 성적 ({c.participants.length}명
                        {c.participants.some((p) => !p.medal) && c.participants.length > 0
                          ? ` · 결과 전 ${c.participants.filter((p) => !p.medal).length}명`
                          : ""}
                        )
                      </h4>
                      {c.participants.length > 0 && (
                        <table className="mb-2 w-full text-sm">
                          <thead>
                            <tr className="border-b border-line text-left text-xs text-mute">
                              <th className="py-1 pr-2 font-semibold">이름</th>
                              <th className="py-1 pr-2 font-semibold">종목·부문</th>
                              <th className="py-1 pr-2 font-semibold">성적</th>
                              <th className="py-1 pr-2 font-semibold">비고</th>
                              <th />
                            </tr>
                          </thead>
                          <tbody>
                            {c.participants.map((p) => (
                              <tr key={p.id} className="border-b border-line last:border-0">
                                <td className="py-1 pr-2 font-semibold">{p.name}</td>
                                <td className="py-1 pr-2 text-mute">{p.division}</td>
                                <td className="py-1 pr-2">
                                  <select
                                    value={p.medal ?? ""}
                                    onChange={(ev) => updateParticipant(c.id, p.id, { medal: (ev.target.value || undefined) as Medal | undefined })}
                                    className={`rounded px-1.5 py-0.5 text-xs font-bold ${p.medal ? MEDAL_STYLE[p.medal] : "border border-dashed border-line text-mute"}`}
                                  >
                                    <option value="">결과 전</option>
                                    {MEDALS.map((m) => (
                                      <option key={m} value={m}>
                                        {m}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                                <td className="py-1 pr-2">
                                  <input
                                    value={p.note ?? ""}
                                    onChange={(ev) => updateParticipant(c.id, p.id, { note: ev.target.value || undefined })}
                                    placeholder="예: 5위, 출전권 획득"
                                    className="w-full rounded border border-transparent px-1 py-0.5 text-mute hover:border-line focus:border-line"
                                  />
                                </td>
                                <td className="py-1 text-right">
                                  <button
                                    onClick={() => update(c.id, (x) => ({ ...x, participants: x.participants.filter((y) => y.id !== p.id) }))}
                                    className="text-xs text-mute hover:text-hong"
                                  >
                                    빼기
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                      <form action={(f) => addParticipant(c.id, f)} className="flex flex-wrap items-center gap-2 text-sm">
                        <input name="name" required list="competition-students" placeholder="단원 이름" className="w-28 field" />
                        <input name="division" placeholder="종목·부문 (예: 개인 품새 중등부)" className="min-w-48 flex-1 field" />
                        <button className="rounded-md bg-chung px-3 py-1 font-semibold text-paper hover:bg-chung-deep">참가 단원 추가</button>
                      </form>
                    </div>
                  </article>
                );
              })}
          </div>
        </section>
      ))}
    </main>
    </>
  );
}
