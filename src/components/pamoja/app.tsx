"use client";

import { useStore } from "@/lib/store";
import { PatientChat } from "./chat";
import { PatientsScreen } from "./patients";
import { TabBar } from "./tab-bar";
import { TheatreScreen } from "./theatre";
import { NetworkScreen } from "./network";
import { ReportScreen } from "./report";
import { AppsScreen } from "./apps";
import { Intro } from "./intro";
import { useCallback, useState } from "react";

export function PamojaApp() {
  const { tab, openPatient, demoKey } = useStore();
  const [introFor, setIntroFor] = useState<number | null>(-1);
  const done = useCallback(() => setIntroFor(demoKey), [demoKey]);
  const showIntro = introFor !== demoKey;
  return (
    // overflow-clip: a hidden-overflow box can still be scrolled by the browser when a sheet button gets
    // focus, which pushed the whole app up after the photo step. A clipped box cannot scroll.
    <div className="relative flex-1 overflow-clip" key={demoKey}>
      {showIntro ? <Intro onDone={done} /> : null}
      {openPatient ? (
        <PatientChat id={openPatient} />
      ) : (
        <div key={tab} className="no-scrollbar absolute inset-0 overflow-y-auto">
          {tab === "patients" && <PatientsScreen />}
          {tab === "theatre" && <TheatreScreen />}
          {tab === "network" && <NetworkScreen />}
          {tab === "report" && <ReportScreen />}
          {tab === "apps" && <AppsScreen />}
        </div>
      )}
      <TabBar />
    </div>
  );
}
