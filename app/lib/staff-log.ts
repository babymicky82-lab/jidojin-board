// 지도진 출근 기록 규칙: 위버지니어스처럼 지도진 출근을 따로 챙기는 수업에서
// 날짜별로 누가 몇 시에 출근해 어떤 수업을 했는지 남기고, 한 달 출근 횟수를 센다.
// (node 내장 테스트가 그대로 읽을 수 있도록 enum 같은 TS 전용 문법은 쓰지 않는다)

export type StaffLog = {
  id: string; // `${date}:${classId}:${staff}`
  date: string;
  classId: string;
  staff: string; // 이감독, 허코치
  time: string; // 출근 시각 (예: 15:40)
  content: string; // 수업 내용
};

export const staffLogId = (date: string, classId: string, staff: string) => `${date}:${classId}:${staff}`;

// 출근 체크: 없으면 새로 남기고, 이미 있으면 지운다(잘못 누른 경우)
export function toggleCheckIn(logs: StaffLog[], date: string, classId: string, staff: string, time: string): StaffLog[] {
  const id = staffLogId(date, classId, staff);
  if (logs.some((l) => l.id === id)) return logs.filter((l) => l.id !== id);
  return [...logs, { id, date, classId, staff, time, content: "" }];
}

// 출근 시각이나 수업 내용을 고친다 (출근 체크한 기록만)
export function editLog(
  logs: StaffLog[],
  date: string,
  classId: string,
  staff: string,
  patch: Partial<Pick<StaffLog, "time" | "content">>,
): StaffLog[] {
  const id = staffLogId(date, classId, staff);
  return logs.map((l) => (l.id === id ? { ...l, ...patch } : l));
}

// 한 달 동안 지도진별 출근 횟수와 기록 (날짜 순)
export function monthStaff(logs: StaffLog[], classId: string, month: string, staffList: string[]) {
  const mine = logs.filter((l) => l.classId === classId && l.date.startsWith(month)).sort((a, b) => a.date.localeCompare(b.date));
  const names = [...new Set([...staffList, ...mine.map((l) => l.staff)])];
  return names.map((staff) => {
    const days = mine.filter((l) => l.staff === staff);
    return { staff, count: days.length, days };
  });
}
