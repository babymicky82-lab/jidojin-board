// 주간·월간 보기 계산 테스트
import { test } from "node:test";
import assert from "node:assert/strict";
import { addMonths, dayOverview, monthGrid, rangeTotals, weekOf } from "./task-views.ts";
import type { FixedTemplate, Task } from "./tasks.ts";

const fixed: FixedTemplate[] = [{ id: "f1", section: "수업", slot: "선수단", content: "연습", assignee: "이감독", weekdays: [1, 2, 3, 4, 5] }];
const task = (date: string, done: boolean): Task => ({
  id: date + done, date, section: "수업", slot: "선수단", content: "연습", assignee: "이감독", kind: "고정",
  doneAt: done ? `${date}T12:00:00` : undefined,
});

test("주간은 월요일부터 일요일까지 7일", () => {
  // 2026-12-16은 수요일
  assert.deepEqual(weekOf("2026-12-16"), [
    "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20",
  ]);
  assert.equal(weekOf("2026-12-20")[0], "2026-12-14"); // 일요일도 같은 주
});

test("월간 달력은 월요일부터 시작하고 그 달 날짜가 모두 들어간다", () => {
  const g = monthGrid("2026-12-16");
  assert.equal(g.length % 7, 0);
  assert.equal(g[0], null); // 2026-12-01은 화요일 → 첫 칸(월)은 빈칸
  assert.equal(g[1], "2026-12-01");
  assert.equal(g.filter(Boolean).length, 31);
});

test("달 옮기기는 없는 날짜를 그 달 마지막 날로 맞춘다", () => {
  assert.equal(addMonths("2026-01-31", 1), "2026-02-28");
  assert.equal(addMonths("2026-12-16", 1), "2027-01-16");
});

test("지난 날은 실제 업무, 앞날은 고정 업무로 미리 보이고 합계에서는 빠진다", () => {
  const b = { tasks: [task("2026-12-15", true), task("2026-12-16", false)], generated: ["2026-12-15", "2026-12-16"], fixed, startDate: "2026-12-15" };
  const today = "2026-12-16";
  const days = weekOf(today).map((d) => dayOverview(b, d, today));
  assert.equal(days[0].tasks.length, 0); // 12/14: 시작 전
  assert.equal(days[1].done, 1);
  assert.equal(days[3].planned, true); // 12/17 목: 예정
  assert.equal(days[3].tasks.length, 1);
  assert.deepEqual(rangeTotals(days), { total: 2, done: 1, left: 1 });
});

test("미리 만들어 둔 내일 업무도 예정으로 보이고 합계에서 빠진다", () => {
  const b = { tasks: [task("2026-12-17", false)], generated: ["2026-12-16", "2026-12-17"], fixed, startDate: "2026-12-16" };
  const d = dayOverview(b, "2026-12-17", "2026-12-16");
  assert.equal(d.planned, true);
  assert.equal(d.tasks.length, 1);
  assert.deepEqual(rangeTotals([d]), { total: 0, done: 0, left: 0 });
});
