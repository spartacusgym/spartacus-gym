"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import type { ActionState } from "./action-state";

/** Shows a toast once per new action result (success or error with a message). */
export function useActionToast(state: ActionState) {
  const last = useRef<ActionState | null>(null);
  useEffect(() => {
    if (state === last.current) return;
    last.current = state;
    if (!state.message) return;
    if (state.status === "success") toast.success(state.message);
    if (state.status === "error") toast.error(state.message);
  }, [state]);
}
