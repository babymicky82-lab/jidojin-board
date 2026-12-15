import type { Metadata, Viewport } from "next";
// 프리텐다드: 오래 읽어도 편한 무료 한글 글씨체.
// 글자 묶음별로 나뉜 파일이라 휴대폰은 화면에 나온 글자 묶음만 내려받는다.
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import { Gowun_Dodum, Jua } from "next/font/google";
import "./globals.css";

// 귀여운 글씨체: 제목·탭·큰 숫자는 주아, 본문은 둥근 고운돋움.
// 만들 때(build) 글씨 파일을 받아 앱과 함께 올리므로, 사용하는 휴대폰은 구글에 따로 요청하지 않는다.
// 프리텐다드는 두 글씨체가 아직 안 받아졌을 때 대신 보여 주는 글씨로 남겨 둔다.
const jua = Jua({ weight: "400", subsets: ["latin"], variable: "--font-jua", display: "swap", preload: false });
const gowun = Gowun_Dodum({ weight: "400", subsets: ["latin"], variable: "--font-gowun", display: "swap", preload: false });

export const metadata: Metadata = {
  title: "지도진 업무보드",
  description: "실장이 감독·코치의 하루 업무 완료를 체크하는 업무보드",
  appleWebApp: { title: "업무보드" }, // 휴대폰 홈 화면에 추가할 때 아이콘 아래 이름
};

// 휴대폰 위쪽 상태줄 색을 화면 바탕과 맞춘다
export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`h-full antialiased ${jua.variable} ${gowun.variable}`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
