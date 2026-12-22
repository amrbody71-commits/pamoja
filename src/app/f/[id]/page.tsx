import type { Metadata } from "next";
import { Suspense } from "react";
import { FollowupClient } from "./followup-client";

export const metadata: Metadata = {
  title: "Pamoja",
  robots: { index: false },
};

// With Cache Components, reading `params` has to sit inside <Suspense> so the build can prerender the shell.
async function Followup({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <FollowupClient id={id} />;
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <Followup params={params} />
    </Suspense>
  );
}
