"use client";

import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Activity } from "lucide-react";
import { useState } from "react";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

function BackendStatus() {
  const { isPending, isSuccess } = useQuery({
    queryKey: ["backend-health"],
    retry: false,
    queryFn: async ({ signal }) => {
      const response = await fetch(new URL("/api/health", apiUrl), {
        signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Health request failed");
      const data = await response.json();
      if (data.status !== "ok" || data.service !== "aporia-backend") {
        throw new Error("Unexpected health response");
      }
      return data;
    },
  });

  return (
    <p role="status" className="mt-8 flex items-center gap-2 text-sm">
      <Activity aria-hidden="true" size={16} />
      {isPending ? "Checking backend…" : isSuccess ? "Backend connected" : "Backend unavailable"}
    </p>
  );
}

export default function Home() {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <main className="mx-auto max-w-3xl px-6 py-20">
        <h1 className="text-4xl font-semibold tracking-tight">Aporia AI</h1>
        <p className="mt-3 text-lg">Socratic Learning Workspace</p>
        <BackendStatus />
      </main>
    </QueryClientProvider>
  );
}
