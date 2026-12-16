// 핵심 규칙 테스트: npm test (node 내장 테스트 실행기)
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyTemplates, assigneeLabel, carryOver, catchUp, ensureDay, fixedTasksFor, openDay, type FixedTemplate, type Task } from "./tasks.ts";

let n = 0;
const id = () => `t${n++}`;

// 2026-12-14는 월요일, 2026-12-19는 토요일
const MON = "2026-12-14";
const TUE = "2026-12-15";
const WED = "2026-12-16";
const SAT = "2026-12-19";

const tpl = (over: Partial<FixedTemplate>): FixedTemplate => ({
  id: "a",
  section: "수업",
  slot: "선수단 7:00 - 8:00",
  content: "지정음원 반복 연습",
  assignee: "허코치",
  weekdays: [1, 2, 3, 4, 5],
  ...over,
});

test("고른 요일에만 고정 업무가 만들어진다", () => {
  const fixed = [tpl({ id: "a" }), tpl({ id: "b", weekdays: [6] })];
  assert.deepEqual(fixedTasksFor(fixed, MON, id).map((t) => t.templateId), ["a"]);
  assert.deepEqual(fixedTasksFor(fixed, SAT, id).map((t) => t.templateId), ["b"]);
});

test("한 번 만든 날은 고정 업무가 바뀌어도 다시 만들지 않는다", () => {
  const s = ensureDay({ tasks: [], generated: [], fixed: [tpl({})], startDate: MON }, MON, id);
  assert.equal(s.tasks.length, 1);
  const again = ensureDay({ ...s, fixed: [tpl({}), tpl({ id: "b" })] }, MON, id);
  assert.equal(again.tasks.length, 1);
});

test("앱을 열지 않은 날의 고정 업무도 만들어져 반복 체크에 남는다", () => {
  // 월요일에 시작하고 수요일에 처음 다시 열었다 (화요일은 열지 않음)
  const s = catchUp({ tasks: [] as Task[], generated: [MON], fixed: [tpl({})], startDate: MON }, WED, id);
  assert.deepEqual(s.tasks.map((t) => t.date), [TUE, WED]);
  assert.deepEqual(carryOver(s.tasks, WED).map((t) => t.date), [TUE]);
});

test("시작하기 전 지난 날짜를 열어도 업무가 새로 생기지 않는다", () => {
  const start = { tasks: [] as Task[], generated: [] as string[], fixed: [tpl({})], startDate: TUE };
  const s = openDay(start, MON, WED, id);
  assert.equal(s.tasks.filter((t) => t.date === MON).length, 0);
  assert.equal(carryOver(s.tasks, WED).length, 1); // 화요일 것 하나뿐
  // 이미 만든 지난 날짜를 다시 열어도 늘어나지 않는다
  assert.equal(openDay(s, TUE, WED, id).tasks.length, s.tasks.length);
});

test("고정 업무를 바꾸면 내일 이후 날짜에만 반영되고, 체크한 업무는 남는다", () => {
  const old = [tpl({ id: "a" })];
  const tasks: Task[] = [
    ...fixedTasksFor(old, TUE, id), // 오늘
    ...fixedTasksFor(old, WED, id), // 내일 (이미 열어 봄)
  ];
  const next = [tpl({ id: "a", content: "바뀐 내용" }), tpl({ id: "c", content: "새 업무" })];
  const out = applyTemplates(tasks, [TUE, WED], next, TUE, id);

  assert.deepEqual(out.filter((t) => t.date === TUE).map((t) => t.content), ["지정음원 반복 연습"]);
  assert.deepEqual(out.filter((t) => t.date === WED).map((t) => t.content).sort(), ["바뀐 내용", "새 업무"]);

  // 내일 업무에 이미 보고가 들어가 있으면 그 업무는 지우지 않는다
  const reported = tasks.map((t) => (t.date === WED ? { ...t, report: "미리 보고" } : t));
  const out2 = applyTemplates(reported, [TUE, WED], next, TUE, id);
  assert.deepEqual(out2.filter((t) => t.date === WED).map((t) => t.content).sort(), ["새 업무", "지정음원 반복 연습"]);
});

test("완료되지 않은 지난 업무는 반복 체크 목록에 남는다", () => {
  const [a, b] = fixedTasksFor([tpl({ id: "a" }), tpl({ id: "b" })], MON, id);
  const done = { ...a, doneAt: new Date(2026, 11, 14, 19).toISOString() };
  assert.deepEqual(carryOver([done, b], TUE).map((t) => t.templateId), ["b"]);
  // 다음 날 완료한 업무는 그날 화면에서는 반복 체크에 (완료 표시로) 보인다
  const lateDone = { ...b, doneAt: new Date(2026, 11, 15, 10).toISOString() };
  assert.equal(carryOver([lateDone], TUE).length, 1);
  assert.equal(carryOver([lateDone], WED).length, 0);
});

test("요일마다 담당자를 다르게 정하면 그 요일 업무에 그 담당자가 들어간다", () => {
  const f: FixedTemplate = {
    id: "s7", section: "수업", slot: "선수단 7:00 - 8:00", content: "지정음원 반복 연습",
    assignee: "이감독", byDay: { "2": "허코치", "4": "허코치" }, weekdays: [1, 2, 3, 4, 5],
  };
  // 2026-12-14 월, 2026-12-15 화
  assert.equal(fixedTasksFor([f], "2026-12-14", id)[0].assignee, "이감독");
  assert.equal(fixedTasksFor([f], "2026-12-15", id)[0].assignee, "허코치");
  assert.equal(assigneeLabel(f), "월·수·금 이감독 / 화·목 허코치");
  assert.equal(assigneeLabel({ ...f, byDay: undefined }), "이감독");
});

test("그날만 담당자를 바꾼 내일 업무는 고정 업무를 고쳐도 그대로 남는다", () => {
  const TUE = "2026-12-15", WED = "2026-12-16";
  const f: FixedTemplate = { id: "s1", section: "수업", slot: "선수단", content: "연습", assignee: "이감독", weekdays: [3] };
  const wed = { ...fixedTasksFor([f], WED, id)[0], assignee: "허코치", assigneeChanged: true };
  const out = applyTemplates([wed], [TUE, WED], [{ ...f, content: "바뀐 연습" }], TUE, id);
  assert.equal(out.length, 1);
  assert.equal(out[0].assignee, "허코치");
});

test("그날 업무 내용을 직접 고친 내일 업무는 고정 업무를 고쳐도 그대로 남는다", () => {
  const TUE = "2026-12-15", WED = "2026-12-16";
  const f: FixedTemplate = { id: "s2", section: "수업", slot: "선수단", content: "연습", assignee: "이감독", weekdays: [3] };
  const wed = { ...fixedTasksFor([f], WED, id)[0], content: "직접 고친 연습", edited: true };
  const out = applyTemplates([wed], [TUE, WED], [{ ...f, content: "바뀐 연습" }], TUE, id);
  assert.equal(out.length, 1);
  assert.equal(out[0].content, "직접 고친 연습");
});
