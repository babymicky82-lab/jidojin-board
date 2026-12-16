// 담당자 명단·실장님 비밀번호 규칙 테스트
import { test } from "node:test";
import assert from "node:assert/strict";
import { assigneeOptions, hashPin, ownerName, pinProblem, staffProblem } from "./staff.ts";

test("담당자가 둘 이상이면 모두 함께 맡는 선택지가 생긴다", () => {
  assert.deepEqual(assigneeOptions(["이감독", "허코치"]), ["이감독", "허코치", "이감독, 허코치"]);
  assert.deepEqual(assigneeOptions(["이감독"]), ["이감독"]);
});

test("빈 이름, 쉼표, 겹치는 이름, 실장님은 담당자로 더하지 않는다", () => {
  const staff = ["이감독", "허코치"];
  assert.ok(staffProblem(staff, " "));
  assert.ok(staffProblem(staff, "김,코치"));
  assert.ok(staffProblem(staff, "허코치"));
  assert.ok(staffProblem(staff, "실장님"));
  assert.equal(staffProblem(staff, "예시 코치"), null);
});

test("실장님 비밀번호는 숫자 4~6자리이고, 그대로 저장되지 않는다", async () => {
  assert.ok(pinProblem("12a4"));
  assert.ok(pinProblem("123"));
  assert.equal(pinProblem("0000"), null);
  const h = await hashPin("0000");
  assert.notEqual(h, "0000");
  assert.equal(h, await hashPin("0000"));
  assert.notEqual(h, await hashPin("0001"));
});

test("예전에 저장된 실장 이름은 실장님으로 바뀐다", () => {
  assert.equal(ownerName("실장"), "실장님");
  assert.equal(ownerName("이감독"), "이감독");
});
