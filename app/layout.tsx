import type { Metadata } from "next";
import { Black_Han_Sans, IBM_Plex_Sans_KR } from "next/font/google";
import "./globals.css";

// 본문: 한글 획이 또렷한 IBM Plex Sans KR
const plexKr = IBM_Plex_Sans_KR({
  variable: "--font-plex-kr",
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  display: "swap",
});

// 날짜·제목: 로고 글자처럼 굵고 각진 검은고딕 계열
const hanSans = Black_Han_Sans({
  variable: "--font-han-sans",
  weight: "400",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "지도진 업무보드",
  description: "실장이 감독·코치의 하루 업무 완료를 체크하는 업무보드",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${plexKr.variable} ${hanSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
