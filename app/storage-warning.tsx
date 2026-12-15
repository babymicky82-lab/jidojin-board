"use client";

import { useState } from "react";
import type { Loaded } from "./lib/storage";

// 저장된 기록을 읽지 못했을 때 화면 위에 띄우는 안내
export default function StorageWarning({ loaded, label }: { loaded: Loaded<unknown>; label: string }) {
  const [hidden, setHidden] = useState(false);
  if (!loaded.failed || hidden) return null;

  return (
    <div role="alert" className="mx-auto mt-4 w-full max-w-5xl px-4">
      <div className="rounded-xl border-2 border-hong bg-hong-soft px-4 py-3 text-sm text-hong-deep">
        <p className="font-bold">저장된 {label} 기록을 읽지 못했습니다.</p>
        {loaded.canSave ? (
          <p className="mt-1">
            원래 기록은 지우지 않고 <b>{loaded.backupKey}</b> 이름으로 이 브라우저에 따로 보관해 두었습니다. 지금 화면은
            예시 데이터입니다. 보관한 기록을 되살려야 하면 이 안내를 닫지 말고 관리자에게 알려 주세요.
          </p>
        ) : (
          <p className="mt-1">
            원래 기록을 따로 보관하지 못해서, 원래 기록을 지키려고 이 화면에서 바꾸는 내용은 저장하지 않습니다.
            관리자에게 알려 주세요.
          </p>
        )}
        {loaded.canSave && (
          <button onClick={() => setHidden(true)} className="mt-2 text-xs font-semibold underline underline-offset-2">
            안내 닫기
          </button>
        )}
      </div>
    </div>
  );
}
