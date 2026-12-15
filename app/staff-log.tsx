"use client";

import { useState } from "react";
import { editLog, monthStaff, staffLogId, toggleCheckIn, type StaffLog } from "./lib/staff-log";
import { WEEK, fromKey, pad } from "./lib/tasks";

type Props = {
  view: string; // 보고 있는 날짜
  classId: string;
  className: string; // 예: 위버지니어스
  staffList: string[]; // 이감독, 허코치
  logs: StaffLog[];
  onLogs: (next: StaffLog[]) => void;
};

const nowTime = () => {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const md = (k: string) => {
  const d = fromKey(k);
  return `${d.getMonth() + 1}/${d.getDate()}(${WEEK[d.getDay()]})`;
};

// 지도진 출근 체크: 날짜별로 누가 몇 시에 출근해 어떤 수업을 했는지 남기고, 이달 출근 횟수를 보여 준다
export default function StaffAttendance({ view, classId, className, staffList, logs, onLogs }: Props) {
  const [showMonth, setShowMonth] = useState(false);
  const month = view.slice(0, 7);
  const summary = monthStaff(logs, classId, month, staffList);
  const monthLogs = summary.flatMap((s) => s.days).sort((a, b) => a.date.localeCompare(b.date) || a.staff.localeCompare(b.staff));

  return (
    <section className="panel bg-paper">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
        <div>
          <h2 className="font-display text-xl">{className} 지도진 출근</h2>
          <p className="text-sm text-mute">출근 날짜·시간과 수업 내용을 남기고, 이달 출근 횟수를 셉니다</p>
        </div>
        <button
          onClick={() => setShowMonth(!showMonth)}
          aria-pressed={showMonth}
          className="rounded-md border border-chung px-3 py-1.5 text-sm font-semibold text-chung-deep hover:bg-chung-soft"
        >
          이달 출근 기록
        </button>
      </div>

      {/* 이달 출근 횟수: 늘 보이게 위에 둔다 */}
      <p className="border-b border-line bg-mat px-4 py-2 text-sm">
        <b>{Number(month.slice(5))}월 출근</b>{" "}
        {summary.map((s, i) => (
          <span key={s.staff}>
            {i > 0 && " · "}
            {s.staff} <b className="text-chung">{s.count}회</b>
          </span>
        ))}
      </p>

      {showMonth && (
        <div className="overflow-x-auto border-b border-line bg-mat px-4 py-3">
          {monthLogs.length === 0 ? (
            <p className="text-sm text-mute">이달 출근 기록이 아직 없습니다.</p>
          ) : (
            <table className="w-full border-collapse bg-paper text-sm">
              <thead>
                <tr className="border-b border-line text-xs text-mute">
                  <th className="px-2 py-1.5 text-left font-semibold">날짜</th>
                  <th className="px-2 py-1.5 text-left font-semibold">지도진</th>
                  <th className="px-2 py-1.5 text-left font-semibold">출근</th>
                  <th className="px-2 py-1.5 text-left font-semibold">수업 내용</th>
                </tr>
              </thead>
              <tbody>
                {monthLogs.map((l) => (
                  <tr key={l.id} className="border-b border-line align-top">
                    <td className="px-2 py-1.5 whitespace-nowrap">{md(l.date)}</td>
                    <td className="px-2 py-1.5 whitespace-nowrap">{l.staff}</td>
                    <td className="px-2 py-1.5 whitespace-nowrap">{l.time}</td>
                    <td className={`px-2 py-1.5 ${l.content ? "" : "text-hong"}`}>{l.content || "수업 내용 미입력"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* 이날 출근 체크 */}
      <ul className="divide-y divide-line">
        {staffList.map((staff) => {
          const log = logs.find((l) => l.id === staffLogId(view, classId, staff));
          return (
            <li key={staff} className="px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <b className="min-w-16">{staff}</b>
                {log ? (
                  <>
                    <span className="rounded-md border border-chung bg-chung-soft px-2 py-0.5 text-sm font-semibold text-chung-deep">✓ 출근</span>
                    <label className="flex items-center gap-1 text-sm">
                      시각
                      <input
                        type="time"
                        value={log.time}
                        onChange={(e) => onLogs(editLog(logs, view, classId, staff, { time: e.target.value }))}
                        className="field py-0.5"
                      />
                    </label>
                    <button
                      onClick={() => {
                        if (confirm(`${staff} 출근 기록을 지울까요? 적어 둔 수업 내용도 함께 지워집니다.`)) {
                          onLogs(toggleCheckIn(logs, view, classId, staff, ""));
                        }
                      }}
                      className="ml-auto text-xs text-mute hover:text-hong"
                    >
                      출근 취소
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => onLogs(toggleCheckIn(logs, view, classId, staff, nowTime()))}
                    className="rounded-md border border-chung px-3 py-1 text-sm font-semibold text-chung-deep hover:bg-chung-soft"
                  >
                    출근 체크
                  </button>
                )}
              </div>
              {log && (
                <textarea
                  value={log.content}
                  onChange={(e) => onLogs(editLog(logs, view, classId, staff, { content: e.target.value }))}
                  rows={2}
                  placeholder="수업 내용 (예: 균형 감각 놀이, 앞차기 기본 10회)"
                  aria-label={`${staff} 수업 내용`}
                  className="field mt-2 w-full text-sm"
                />
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
