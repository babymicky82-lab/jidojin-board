// 담당자 명단 규칙.
// (node 내장 테스트가 그대로 읽을 수 있도록 enum 같은 TS 전용 문법은 쓰지 않는다)

export const OWNER = "실장님"; // 화면에 쓰는 실장 호칭
export const DEFAULT_STAFF = ["이감독", "허코치"]; // 처음 담당자 명단

// 업무 담당자로 고를 수 있는 값: 한 사람씩 + 두 사람 이상이면 "모두 함께"
export function assigneeOptions(staff: string[]): string[] {
  return staff.length > 1 ? [...staff, staff.join(", ")] : [...staff];
}

// 담당자 이름을 더할 수 없으면 그 이유, 더할 수 있으면 null
export function staffProblem(staff: string[], name: string): string | null {
  const n = name.trim();
  if (!n) return "이름을 적어 주세요.";
  if (n.includes(",")) return "이름에는 쉼표(,)를 쓸 수 없습니다.";
  if (n === OWNER || n === "실장") return "실장님은 담당자 명단에 넣지 않습니다.";
  if (staff.includes(n)) return `"${n}"은(는) 이미 명단에 있습니다.`;
  return null;
}

// 예전에 "실장"으로 저장된 이름을 "실장님"으로 바꾼다
export const ownerName = (name: string) => (name === "실장" ? OWNER : name);
