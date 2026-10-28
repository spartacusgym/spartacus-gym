/** Result shape shared by form Server Actions used with `useActionState`. */
export interface ActionState {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  /**
   * What the user typed, echoed back on errors: React resets uncontrolled forms after an action, so inputs read
   * their defaultValue from here to keep the user's input.
   */
  values?: Record<string, string>;
}

export const idleState: ActionState = { status: "idle" };

/** Text fields of a submitted form, minus secrets. Checkboxes come back as "on". */
export function echoValues(formData: FormData, omit: string[] = ["password"]): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string" && !omit.includes(key) && !key.startsWith("$")) values[key] = value;
  }
  return values;
}
