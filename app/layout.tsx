import type { Metadata, Viewport } from "next";
// 프리텐다드: 오래 읽어도 편한 무료 한글 글씨체.
// 글자 묶음별로 나뉜 파일이라 휴대폰은 화면에 나온 글자 묶음만 내려받는다.
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "지도진 업무보드",
  description: "실장이 감독·코치의 하루 업무 완료를 체크하는 업무보드",
  appleWebApp: { title: "업무보드" }, // 휴대폰 홈 화면에 추가할 때 아이콘 아래 이름
};

// 휴대폰 위쪽 상태줄 색을 화면 바탕과 맞춘다
export const viewport: Viewport = {
  themeColor: "#f6f3ee",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
