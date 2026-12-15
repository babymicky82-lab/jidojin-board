// 단원 저장 규칙 테스트: 이름이 겹치면 다른 단원의 정보를 덮어쓰지 않는다
import { test } from "node:test";
import assert from "node:assert/strict";
import { activeNames, nameProblem, saveStudent } from "./students.ts";
import type { Student } from "../students";

const data = () => ({
  students: [
    { name: "예시 단원", parentPhone: "010-0000-0000" },
    { name: "예시 단원2", medical: "발목 염좌" },
  ] as Student[],
  consults: [{ name: "예시 단원" }, { name: "예시 단원2" }],
  logs: [{ name: "예시 단원2" }],
});

test("같은 이름으로 새로 등록하면 기존 단원 정보가 그대로 남는다", () => {
  const d = data();
  assert.ok(nameProblem(d.students, "예시 단원"));
  const out = saveStudent(d, { name: "예시 단원" });
  assert.equal(out, d);
});

test("다른 단원의 이름으로 바꾸면 저장되지 않고, 기록도 합쳐지지 않는다", () => {
  const d = data();
  const out = saveStudent(d, { name: "예시 단원2" }, "예시 단원");
  assert.equal(out, d);
});

test("겹치지 않는 이름으로 바꾸면 그 단원의 기록 이름만 함께 바뀐다", () => {
  const out = saveStudent(data(), { name: "예시 단원 중2", parentPhone: "010-0000-0000" }, "예시 단원");
  assert.deepEqual(out.students.map((s) => s.name), ["예시 단원 중2", "예시 단원2"]);
  assert.deepEqual(out.consults.map((c) => c.name), ["예시 단원 중2", "예시 단원2"]);
  assert.deepEqual(out.logs.map((l) => l.name), ["예시 단원2"]);
});

test("자기 이름 그대로 저장하면 정보만 바뀐다", () => {
  const out = saveStudent(data(), { name: "예시 단원", school: "OO중학교" }, "예시 단원");
  assert.equal(out.students.length, 2);
  assert.equal(out.students[0].school, "OO중학교");
});

test("졸업생은 출석부·수업·대회에서 고를 이름에서 빠진다", () => {
  const students: Student[] = [{ name: "예시 단원" }, { name: "예시 졸업생", graduated: "2026-02-14" }];
  assert.deepEqual(activeNames(students), ["예시 단원"]);
});
