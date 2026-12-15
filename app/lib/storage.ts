// 브라우저에 저장된 기록을 읽는 규칙.
// 기록이 망가져 읽지 못해도 원래 기록을 지우지 않는다: 다른 이름으로 그대로 보관해 두고,
// 화면에는 그 사실을 알린다. 보관조차 못 하면 덮어쓰지 않도록 저장을 막는다.
// (node 내장 테스트가 그대로 읽을 수 있도록 enum 같은 TS 전용 문법은 쓰지 않는다)

type Store = Pick<Storage, "getItem" | "setItem">;

export type Loaded<T> = {
  data: T;
  failed: boolean; // 저장된 기록을 읽지 못했는지
  backupKey?: string; // 읽지 못한 원래 기록을 보관한 이름
  canSave: boolean; // 이 자리에 새로 저장해도 되는지 (원래 기록을 보관하지 못했으면 false)
};

const pad = (n: number) => String(n).padStart(2, "0");
const stampForKey = (d: Date) =>
  `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;

// key 자리의 기록을 읽는다.
// - 기록이 없으면(처음 쓰는 사람) fallback을 쓴다.
// - 기록을 읽거나 해석하다 문제가 생기면, 원래 글자 그대로 "key-backup-날짜시각"에 보관하고 fallback을 쓴다.
export function loadSaved<T>(
  key: string,
  read: (parsed: unknown) => T,
  fallback: () => T,
  store: Store = localStorage,
  now: Date = new Date(),
): Loaded<T> {
  let raw: string | null;
  try {
    raw = store.getItem(key);
  } catch {
    // 브라우저가 저장 공간을 막아 둔 경우: 읽지도 못하니 덮어쓰지도 않는다
    return { data: fallback(), failed: true, canSave: false };
  }
  if (raw === null) return { data: fallback(), failed: false, canSave: true };

  try {
    return { data: read(JSON.parse(raw)), failed: false, canSave: true };
  } catch {
    const backupKey = `${key}-backup-${stampForKey(now)}`;
    try {
      store.setItem(backupKey, raw);
      return { data: fallback(), failed: true, backupKey, canSave: true };
    } catch {
      return { data: fallback(), failed: true, canSave: false };
    }
  }
}

// 기록이 { ... } 모양인지 확인한다. 아니면 읽기 실패로 본다.
export function asRecord(v: unknown): Record<string, unknown> {
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error("저장된 기록의 모양이 예상과 다릅니다");
  return v as Record<string, unknown>;
}

// 목록이어야 할 칸이 비어 있거나 모양이 다르면 빈 목록(또는 기본값)으로 채운다.
// 일부 칸이 빠졌다고 화면 전체가 안 열리지 않게 하기 위해서다.
export function listOr<T>(v: unknown, fallback: T[] = []): T[] {
  return Array.isArray(v) ? (v as T[]) : fallback;
}

export function objectOr<T extends object>(v: unknown, fallback: T): T {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as T) : fallback;
}
