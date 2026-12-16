"use client";

import { WEEK, fromKey, type FixedTemplate, type Task } from "./lib/tasks";
import { dayOverview, monthGrid, rangeTotals, weekOf, type DayOverview } from "./lib/task-views";

export type ViewMode = "day" | "week" | "month";

type Props = {
  mode: "week" | "month";
  view: string;
  today: string;
  board: { tasks: Task[]; generated: string[]; fixed: FixedTemplate[]; startDate: string };
  onPickDay: (date: string) => void; // 날짜를 누르면 그날 일간 보기로
};

const md = (k: string) => {
  const d = fromKey(k);
  return `${d.getMonth() + 1}/${d.getDate()}`;
};

// 하루 칸의 색: 다 끝났으면 청, 지난날에 남은 업무가 있으면 홍, 예정이면 흐리게
function tone(d: DayOverview, today: string) {
  if (d.planned) return "text-mute";
  if (!d.tasks.length) return "text-mute";
  if (d.done === d.tasks.length) return "text-chung-deep";
  return d.date < today ? "text-hong" : "text-ink";
}

function countLabel(d: DayOverview) {
  if (!d.tasks.length) return "업무 없음";
  return d.planned ? `예정 ${d.tasks.length}건` : `완료 ${d.done}/${d.tasks.length}`;
}

// 주간·월간 보기: 날짜마다 업무와 완료 수를 모아 보여 준다
export default function TaskViews({ mode, view, today, board, onPickDay }: Props) {
  const days = mode === "week" ? weekOf(view).map((d) => dayOverview(board, d, today)) : [];
  const grid = mode === "month" ? monthGrid(view) : [];
  const monthDays = grid.filter((d): d is string => !!d).map((d) => dayOverview(board, d, today));
  const totals = rangeTotals(mode === "week" ? days : monthDays);

  return (
    <section className="panel">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 pt-3 pb-2">
        <h2 className="font-display text-xl">{mode === "week" ? "주간 업무" : "월간 업무"}</h2>
        <p className="text-sm">
          완료 <b className="text-chung">{totals.done}</b> / {totals.total}건
          {totals.left > 0 && <span className="ml-2 font-semibold text-hong">남은 업무 {totals.left}건</span>}
          <span className="ml-2 text-mute">· 날짜를 누르면 그날 업무로 갑니다</span>
        </p>
      </div>

      {mode === "week" ? (
        <div className="grid border-t border-line xl:grid-cols-7 xl:divide-x xl:divide-line">
          {days.map((d) => (
            <div key={d.date} className={`border-b border-line xl:border-b-0 ${d.date === today ? "bg-chung-soft/50" : ""}`}>
              <button
                onClick={() => onPickDay(d.date)}
                className="flex w-full items-baseline justify-between gap-2 px-3 py-2 text-left hover:bg-chung-soft xl:block"
              >
                <span className="font-display text-lg whitespace-nowrap">
                  {md(d.date)} ({WEEK[fromKey(d.date).getDay()]})
                </span>
                <span className={`block text-xs font-semibold ${tone(d, today)}`}>{countLabel(d)}</span>
              </button>
              <ul className="grid gap-x-4 gap-y-1 px-3 pb-3 text-sm sm:grid-cols-2 xl:grid-cols-1 xl:text-xs">
                {d.tasks.map((t, i) => (
                  <li key={`${t.id}-${i}`} className={t.doneAt ? "text-mute line-through decoration-mute/60" : d.planned ? "text-mute" : ""}>
                    <span className={t.doneAt ? "text-chung" : d.planned ? "" : d.date < today ? "text-hong" : "text-mute"}>
                      {t.doneAt ? "✓" : "○"}
                    </span>{" "}
                    {t.content}
                    <span className="text-mute"> · {t.assignee}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : (
        <div className="border-t border-line">
          <div className="grid grid-cols-7 border-b border-line bg-mat text-center text-xs font-semibold text-mute">
            {[1, 2, 3, 4, 5, 6, 0].map((w) => (
              <div key={w} className="py-1.5">
                {WEEK[w]}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {grid.map((date, i) => {
              if (!date) return <div key={`blank-${i}`} className="min-h-16 border-b border-r border-line bg-mat/50" />;
              const d = dayOverview(board, date, today);
              return (
                <button
                  key={date}
                  onClick={() => onPickDay(date)}
                  className={`min-h-16 border-b border-r border-line p-1.5 text-left align-top hover:bg-chung-soft ${
                    date === today ? "bg-chung-soft/60" : "bg-paper"
                  }`}
                >
                  <span className={`font-display text-lg ${date === today ? "text-chung-deep" : ""}`}>{fromKey(date).getDate()}</span>
                  {d.tasks.length > 0 && (
                    <span className={`block text-[11px] leading-tight font-semibold ${tone(d, today)}`}>
                      {d.planned ? `예정 ${d.tasks.length}` : `${d.done}/${d.tasks.length}`}
                      {!d.planned && d.done === d.tasks.length && " ✓"}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
