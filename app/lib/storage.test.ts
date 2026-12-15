// 기록 읽기 규칙 테스트: 저장된 기록이 망가져도 원래 기록을 지우지 않고 따로 보관한다
import { test } from "node:test";
import assert from "node:assert/strict";
import { asRecord, listOr, loadSaved } from "./storage.ts";

// 브라우저 저장 공간을 흉내 내는 가짜 저장소
function fakeStore(initial: Record<string, string> = {}, opts: { failWrite?: boolean; failRead?: boolean } = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (k: string) => {
      if (opts.failRead) throw new Error("읽기 막힘");
      return map.get(k) ?? null;
    },
    setItem: (k: string, v: string) => {
      if (opts.failWrite) throw new Error("저장 공간 부족");
      map.set(k, v);
    },
  };
}

const read = (p: unknown) => {
  const r = asRecord(p);
  return { names: listOr<string>(r.names) };
};
const fallback = () => ({ names: ["예시 단원"] });
const now = new Date(2026, 11, 15, 9, 5, 7);

test("기록이 없으면(처음 쓰는 사람) 예시 데이터를 쓰고 저장해도 된다", () => {
  const store = fakeStore();
  const r = loadSaved("k", read, fallback, store, now);
  assert.deepEqual(r, { data: { names: ["예시 단원"] }, failed: false, canSave: true });
});

test("정상 기록은 그대로 읽는다", () => {
  const store = fakeStore({ k: JSON.stringify({ names: ["재현용 단원"] }) });
  const r = loadSaved("k", read, fallback, store, now);
  assert.deepEqual(r.data, { names: ["재현용 단원"] });
  assert.equal(r.failed, false);
});

test("끝이 잘린 기록은 원래 글자 그대로 따로 보관하고 원래 자리는 건드리지 않는다", () => {
  const broken = JSON.stringify({ names: ["재현용 단원"] }).slice(0, -5);
  const store = fakeStore({ k: broken });
  const r = loadSaved("k", read, fallback, store, now);
  assert.equal(r.failed, true);
  assert.equal(r.canSave, true);
  assert.equal(r.backupKey, "k-backup-20261215-090507");
  assert.equal(store.map.get("k-backup-20261215-090507"), broken);
  assert.equal(store.map.get("k"), broken); // 읽는 단계에서는 원래 자리를 바꾸지 않는다
  assert.deepEqual(r.data, { names: ["예시 단원"] });
});

test("모양이 다른 기록(목록 대신 숫자 등)도 읽기 실패로 보고 보관한다", () => {
  const store = fakeStore({ k: "123" });
  const r = loadSaved("k", read, fallback, store, now);
  assert.equal(r.failed, true);
  assert.equal(store.map.get(r.backupKey!), "123");
});

test("일부 칸이 빠진 기록은 빈 목록으로 채워 화면이 열리게 한다", () => {
  const store = fakeStore({ k: JSON.stringify({}) });
  const r = loadSaved("k", read, fallback, store, now);
  assert.equal(r.failed, false);
  assert.deepEqual(r.data, { names: [] });
});

test("원래 기록을 보관하지 못하면 덮어쓰지 않도록 저장을 막는다", () => {
  const store = fakeStore({ k: "{망가짐" }, { failWrite: true });
  const r = loadSaved("k", read, fallback, store, now);
  assert.equal(r.failed, true);
  assert.equal(r.canSave, false);
  assert.equal(store.map.get("k"), "{망가짐");
});

test("저장 공간 자체를 읽을 수 없으면 저장을 막는다", () => {
  const store = fakeStore({}, { failRead: true });
  const r = loadSaved("k", read, fallback, store, now);
  assert.equal(r.failed, true);
  assert.equal(r.canSave, false);
});
