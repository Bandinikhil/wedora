"use client";
import { useRef, useState } from "react";
import { z } from "zod";
import { joinPath, returnPath } from "@/lib/wedding";

const responseSchema = z.object({
  message: z.string().optional(),
  phone: z
    .string()
    .regex(/^[1-9]\d{7,14}$/)
    .optional(),
  proof: z.string().optional(),
  saved: z.int().nonnegative().optional(),
  url: z.url().optional(),
  version: z.int().nonnegative().optional(),
  verified: z.boolean().optional(),
  retryAt: z.number().optional(),
  asOf: z.number().optional(),
  id: z
    .string()
    .regex(/^[a-f0-9]{24}$/)
    .optional(),
  path: z.string().regex(joinPath).optional(),
});
const problemSchema = z.object({
  code: z.string(),
  message: z.string(),
  invitationId: z
    .string()
    .regex(/^[a-f0-9]{24}$/)
    .optional(),
});
export function useRequest(onProblem?: (problem: z.infer<typeof problemSchema>) => string | void) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function run(path: string, body: unknown = {}, method = "POST", key?: string) {
    setError("");
    setPending(true);
    try {
      const response = await fetch("/api/v1/" + path, {
        method,
        headers: { "Content-Type": "application/json", ...(key && { "Idempotency-Key": key }) },
        body: method === "DELETE" ? undefined : JSON.stringify(body),
      });
      if (response.status === 401) {
        location.replace("/sign-in?next=" + encodeURIComponent(returnPath(location.pathname)));
        return;
      }
      const data = await response.json();
      if (!response.ok) {
        const problem = problemSchema.parse(data.error);
        setError(onProblem?.(problem) ?? problem.message);
        return;
      }
      return responseSchema.parse(data);
    } catch {
      setError("Couldn’t connect. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }
  // Retain the key for the unfinished request while this form is open.
  const attempt = useRef<{ payload: string; key: string } | null>(null);
  async function saveOnce(path: string, body: unknown) {
    const payload = JSON.stringify([path, body]);
    if (attempt.current?.payload !== payload) attempt.current = { payload, key: crypto.randomUUID() };
    const result = await run(path, body, "POST", attempt.current.key);
    if (result) attempt.current = null;
    return result;
  }
  return { run, saveOnce, pending, error, setError };
}
