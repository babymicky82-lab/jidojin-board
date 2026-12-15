// 수업 체크 규칙 테스트: 요일에 맞는 수업만 보이고, 출석·지각·결석이 날짜별로 남는다
import { test } from "node:test";
import assert from "node:assert/strict";
import { classesOn, countMarks, issuesOn, monthSummary, setMark, setReason, setStaff, toggleFollowed, type ClassProgram } from "./classes.ts";

const skill: ClassProgram = {
  id: "c2",
  name: "스킬업",
  weekdays: [2, 4], // 화·목
  time: "17:00 - 17:50",
  staff: "허코치",
  students: ["예시 단원", "예시 단원2"],
};
const weaver: ClassProgram = { ...skill, id: "c1", name: "위버지니어스", weekdays: [2], time: "16:00 - 16:50", staff: "이감독" };

test("그날 요일에 열리는 수업만 시간 순서로 보인다", () => {
  assert.deepEqual(classesOn([skill, weaver], "2026-12-15").map((p) => p.name), ["위버지니어스", "스킬업"]); // 화요일
  assert.deepEqual(classesOn([skill, weaver], "2026-12-17").map((p) => p.name), ["스킬업"]); // 목요일
  assert.deepEqual(classesOn([skill, weaver], "2026-12-16"), []); // 수요일
});

test("출석·지각·결석을 체크하고, 같은 표시를 다시 누르면 지워진다", () => {
  let r = setMark([], skill, "2026-12-15", "예시 단원", "지각", "t1");
  r = setMark(r, skill, "2026-12-15", "예시 단원2", "결석", "t2");
  assert.equal(r.length, 1);
  assert.deepEqual(r[0].marks, { "예시 단원": "지각", "예시 단원2": "결석" });
  assert.equal(r[0].staff, "허코치");
  assert.deepEqual(countMarks(r[0], skill.students), { 출석: 0, 지각: 1, 결석: 1, 미체크: 0 });

  r = setMark(r, skill, "2026-12-15", "예시 단원", "지각", "t3");
  assert.deepEqual(countMarks(r[0], skill.students), { 출석: 0, 지각: 0, 결석: 1, 미체크: 1 });
});

test("대신 들어간 담당 지도진은 그날 기록에만 남는다", () => {
  let r = setStaff([], skill, "2026-12-15", "이감독");
  r = setMark(r, skill, "2026-12-15", "예시 단원", "출석", "t1");
  r = setMark(r, skill, "2026-12-17", "예시 단원", "출석", "t2");
  assert.equal(r.find((x) => x.date === "2026-12-15")!.staff, "이감독");
  assert.equal(r.find((x) => x.date === "2026-12-17")!.staff, "허코치");
});

test("한 달 기록에서 단원별 출석·지각·결석 날짜와 날짜별 담당이 보인다", () => {
  let r = setMark([], skill, "2026-12-15", "예시 단원", "출석", "t");
  r = setMark(r, skill, "2026-12-17", "예시 단원", "지각", "t");
  r = setMark(r, skill, "2026-12-17", "예시 단원2", "결석", "t");
  r = setMark(r, skill, "2027-01-05", "예시 단원", "결석", "t"); // 다른 달은 빠진다
  const m = monthSummary(r, skill, "2026-12");
  assert.deepEqual(m.lines[0], { student: "예시 단원", 출석: ["2026-12-15"], 지각: ["2026-12-17"], 결석: [], 이유: {} });
  assert.deepEqual(m.lines[1], { student: "예시 단원2", 출석: [], 지각: [], 결석: ["2026-12-17"], 이유: {} });
  assert.deepEqual(m.staffByDay, [
    { date: "2026-12-15", staff: "허코치" },
    { date: "2026-12-17", staff: "허코치" },
  ]);
});

test("지각·결석자 체크란: 이유와 확인 표시가 남고, 출석으로 바꾸면 함께 지워진다", () => {
  let r = setMark([], skill, "2026-12-15", "예시 단원", "결석", "t");
  r = setMark(r, skill, "2026-12-15", "예시 단원2", "지각", "t");
  r = setReason(r, "2026-12-15", skill.id, "예시 단원", "감기 (어머니 전화)");
  r = toggleFollowed(r, "2026-12-15", skill.id, "예시 단원");

  const list = issuesOn([skill], r, "2026-12-15");
  assert.deepEqual(
    list.map((i) => [i.student, i.mark, i.reason, i.followed]),
    [
      ["예시 단원", "결석", "감기 (어머니 전화)", true],
      ["예시 단원2", "지각", "", false],
    ],
  );
  assert.deepEqual(monthSummary(r, skill, "2026-12").lines[0].이유, { "2026-12-15": "감기 (어머니 전화)" });

  r = setMark(r, skill, "2026-12-15", "예시 단원", "출석", "t");
  assert.equal(r[0].reasons?.["예시 단원"], undefined);
  assert.equal(r[0].followed?.["예시 단원"], undefined);
  assert.deepEqual(issuesOn([skill], r, "2026-12-15").map((i) => i.student), ["예시 단원2"]);
});

test("출석부처럼 목록 순서를 고르면 시간이 일러도 목록 끝의 반이 끝에 보인다", () => {
  const groups: ClassProgram[] = [
    { id: "a", name: "초등부", weekdays: [2], time: "15:00", staff: "허코치", students: [] },
    { id: "b", name: "성인부", weekdays: [2], time: "09:00", staff: "허코치", students: [] },
  ];
  // 2026-12-15는 화요일
  assert.deepEqual(classesOn(groups, "2026-12-15").map((p) => p.name), ["성인부", "초등부"]);
  assert.deepEqual(classesOn(groups, "2026-12-15", false).map((p) => p.name), ["초등부", "성인부"]);
});
