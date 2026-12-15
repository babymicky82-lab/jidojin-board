// 지도진 출근 기록 테스트: 출근 체크·시각·수업 내용이 남고, 한 달 출근 횟수가 맞게 세어진다
import { test } from "node:test";
import assert from "node:assert/strict";
import { editLog, monthStaff, toggleCheckIn } from "./staff-log.ts";

test("출근 체크를 하면 시각이 남고, 다시 누르면 지워진다", () => {
  let l = toggleCheckIn([], "2026-12-14", "p1", "이감독", "15:40");
  assert.deepEqual(l, [{ id: "2026-12-14:p1:이감독", date: "2026-12-14", classId: "p1", staff: "이감독", time: "15:40", content: "" }]);
  l = toggleCheckIn(l, "2026-12-14", "p1", "이감독", "15:45");
  assert.deepEqual(l, []);
});

test("출근 시각과 수업 내용을 고칠 수 있고, 출근 안 한 사람은 바뀌지 않는다", () => {
  let l = toggleCheckIn([], "2026-12-14", "p1", "허코치", "15:50");
  l = editLog(l, "2026-12-14", "p1", "허코치", { time: "15:30", content: "균형 감각 놀이, 앞차기 기본" });
  l = editLog(l, "2026-12-14", "p1", "이감독", { content: "없는 기록" });
  assert.equal(l.length, 1);
  assert.equal(l[0].time, "15:30");
  assert.equal(l[0].content, "균형 감각 놀이, 앞차기 기본");
});

test("한 달 출근 횟수는 지도진별로, 이 수업과 이 달 것만 센다", () => {
  let l = toggleCheckIn([], "2026-12-14", "p1", "이감독", "15:40");
  l = toggleCheckIn(l, "2026-12-16", "p1", "이감독", "15:40");
  l = toggleCheckIn(l, "2026-12-16", "p1", "허코치", "15:50");
  l = toggleCheckIn(l, "2026-12-16", "p2", "허코치", "16:50"); // 다른 수업
  l = toggleCheckIn(l, "2027-01-04", "p1", "이감독", "15:40"); // 다른 달
  const m = monthStaff(l, "p1", "2026-12", ["이감독", "허코치"]);
  assert.deepEqual(
    m.map((x) => [x.staff, x.count, x.days.map((d) => d.date)]),
    [
      ["이감독", 2, ["2026-12-14", "2026-12-16"]],
      ["허코치", 1, ["2026-12-16"]],
    ],
  );
});
