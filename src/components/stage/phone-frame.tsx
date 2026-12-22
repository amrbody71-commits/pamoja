"use client";

import { useEffect, useState } from "react";
import { BatteryFull, Signal, Wifi } from "lucide-react";

function useClock() {
  const [t, setT] = useState("10:41");
  useEffect(() => {
    const tick = () => {
      const d = new Date();
      setT(`${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`);
    };
    tick();
    const id = setInterval(tick, 20_000);
    return () => clearInterval(id);
  }, []);
  return t;
}

/** A modern phone body. On small screens the frame disappears and the app fills the viewport. */
export function PhoneFrame({ children }: { children: React.ReactNode }) {
  const time = useClock();
  return (
    <div className="relative mx-auto w-full sm:w-auto sm:shrink-0 sm:rounded-[58px] sm:bg-[#0c1311] sm:p-[11px] sm:shadow-[0_50px_100px_-30px_rgba(15,30,26,0.55),0_0_0_1.5px_#2a3532_inset]">
      <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-canvas sm:h-[844px] sm:w-[390px] sm:rounded-[47px]">
        {/* status bar */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-50 hidden h-[54px] items-center justify-between px-8 pt-1 text-[15px] font-semibold text-ink sm:flex">
          <span className="tabular w-14">{time}</span>
          <span className="absolute left-1/2 top-[11px] h-[35px] w-[122px] -translate-x-1/2 rounded-full bg-black" />
          <span className="flex w-14 items-center justify-end gap-1.5">
            <Signal className="size-4" strokeWidth={2.5} />
            <Wifi className="size-4" strokeWidth={2.5} />
            <BatteryFull className="size-5" strokeWidth={2} />
          </span>
        </div>
        {children}
        <div className="pointer-events-none absolute bottom-2 left-1/2 z-50 hidden h-[5px] w-[134px] -translate-x-1/2 rounded-full bg-ink/80 sm:block" />
      </div>
    </div>
  );
}
