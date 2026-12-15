"use client";

import dynamic from "next/dynamic";

// 업무 데이터는 브라우저(localStorage)에 저장되므로 화면은 브라우저에서만 그린다
const Board = dynamic(() => import("./board"), {
  ssr: false,
  loading: () => <p className="p-8 text-center text-slate-500">업무보드를 불러오는 중…</p>,
});

export default function Home() {
  return <Board />;
}
