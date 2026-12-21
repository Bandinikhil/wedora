import "server-only";
import { ObjectId } from "mongodb";
import { z } from "zod";

export class Problem extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public invitationId?: string,
  ) {
    super(message);
  }
}
export const missing = () => new Problem(404, "NOT_FOUND", "This item is no longer available.");
export const conflict = () =>
  new Problem(409, "MEMBERSHIP_EXISTS", "This account already belongs to a wedding.");
export const objectId = (value: string) =>
  new ObjectId(
    z
      .string()
      .regex(/^[a-f0-9]{24}$/, "Invalid identifier.")
      .parse(value),
  );
