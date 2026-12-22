"use client";

import { StoreProvider, useStore } from "@/lib/store";
import { PamojaApp } from "@/components/pamoja/app";
import { PhoneFrame } from "./phone-frame";

// Amina's own phone, five days later. It appears beside the app at discharge, so anyone watching the
// screen sees Dr Okello's message and her answer without a real phone being held up. Shown in English
// on the stage so the audience can read it; her voice message is in Swahili.
function PatientPhone() {
  const { patientPhone } = useStore();
  if (!patientPhone) return null;
  return (
    <div id="patient-phone" className="relative hidden animate-rise lg:block">
      <p className="absolute inset-x-0 -top-9 text-center text-[15px] font-semibold text-ink-2">Five days later, on Amina&apos;s phone</p>
      <PhoneFrame>
        <div className="flex flex-1 flex-col pt-[50px]">
          <iframe src={`${patientPhone}?lang=en&call=1`} title="Amina's phone on day 5" allow="autoplay" className="w-full flex-1 border-0" />
        </div>
      </PhoneFrame>
    </div>
  );
}

// The stage is phones only. Live AI switches itself on when the keys are set; reload to reset the demo.
export function Stage() {
  return (
    <StoreProvider>
      <main className="min-h-[100dvh] bg-[radial-gradient(120%_80%_at_50%_40%,#f7f8f6_0%,#e4e9e5_55%,#d6ddd8_100%)] sm:grid sm:place-items-center sm:p-8 lg:pt-14">
        <div className="mx-auto flex w-full items-center justify-center gap-16">
          <div className="w-full sm:w-auto">
            <PhoneFrame>
              <PamojaApp />
            </PhoneFrame>
          </div>
          <PatientPhone />
        </div>
      </main>
    </StoreProvider>
  );
}
