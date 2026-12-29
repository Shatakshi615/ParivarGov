/** Calls one of our own routes and turns any failure into a message people can read. */
export async function callApi<T>(path: string, body: FormData | object): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: "POST",
      ...(body instanceof FormData
        ? { body }
        : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    });
  } catch {
    throw new Error("You seem to be offline. Check your internet and try again.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error || "Something went wrong. Please try again.");
  return data as T;
}

export const errorText = (err: unknown) =>
  err instanceof Error ? err.message : "Something went wrong. Please try again.";
