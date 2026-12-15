// 단원 정보 저장 규칙. 단원은 이름으로 상담 기록·운동일지와 연결되므로,
// 이름이 겹치면 다른 단원의 정보를 덮어쓰거나 기록이 섞인다. 그래서 겹치는 이름은 저장하지 않는다.
import type { Student } from "../students";

type Named = { name: string };
type Data<C extends Named, L extends Named> = { students: Student[]; consults: C[]; logs: L[] };

// 졸업하지 않은 단원 이름 (출석부·수업·대회에서 고를 이름)
export function activeNames(students: Student[]): string[] {
  return students.filter((s) => !s.graduated).map((s) => s.name);
}

// 이 이름을 쓸 수 없으면 그 이유를, 쓸 수 있으면 null
export function nameProblem(students: Student[], name: string, oldName?: string): string | null {
  const n = name.trim();
  if (!n) return "단원 이름을 적어 주세요.";
  if (n !== oldName && students.some((s) => s.name === n)) {
    return `"${n}" 단원이 이미 있습니다. 학년이나 반을 붙여 구분해 주세요. (예: ${n} 중2)`;
  }
  return null;
}

// 단원을 새로 등록하거나 고친다. 이름을 바꾸면 그 단원의 상담 기록·운동일지 이름도 함께 바꾼다.
// 이름이 겹치면 아무것도 바꾸지 않고 그대로 돌려준다.
export function saveStudent<C extends Named, L extends Named, D extends Data<C, L>>(d: D, st: Student, oldName?: string): D {
  if (nameProblem(d.students, st.name, oldName)) return d;
  const renamed = oldName !== undefined && oldName !== st.name;
  const rename = <T extends Named>(arr: T[]) => (renamed ? arr.map((x) => (x.name === oldName ? { ...x, name: st.name } : x)) : arr);
  const students =
    oldName !== undefined && d.students.some((s) => s.name === oldName)
      ? d.students.map((s) => (s.name === oldName ? st : s))
      : [...d.students, st];
  return { ...d, students, consults: rename(d.consults), logs: rename(d.logs) };
}
