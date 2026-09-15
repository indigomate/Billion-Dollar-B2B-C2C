/**
 * First tailored CV for a job costs tokens. Reopening or generating with the
 * same source text must not charge or re-call the model.
 */
export function shouldReuseSavedCv(existingSource: string | undefined, incomingSource?: string): boolean {
  if (!existingSource?.trim()) return false;
  const incoming = incomingSource?.trim() ?? "";
  if (!incoming) return true;
  return incoming === existingSource.trim();
}
