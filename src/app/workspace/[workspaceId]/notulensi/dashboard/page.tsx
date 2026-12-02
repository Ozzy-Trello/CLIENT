"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";

export default function NotulensiDashboardPage() {
  const params = useParams();
  const router = useRouter();
  const workspaceId = Array.isArray(params.workspaceId)
    ? params.workspaceId[0]
    : String(params.workspaceId ?? "");

  useEffect(() => {
    if (workspaceId) router.replace(`/workspace/${workspaceId}/notulensi?view=dashboard`);
  }, [router, workspaceId]);

  return null;
}
