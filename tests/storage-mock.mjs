import { appendFileSync } from "node:fs";
import { File } from "@google-cloud/storage";
import { ClientSession } from "mongodb";

const record = (line) => appendFileSync(process.env.MOCK_STORAGE_FILE, line + "\n");
let deletions = 0;
File.prototype.save = async function () {
  record("save " + this.name);
};
File.prototype.delete = async function () {
  record("delete " + this.name);
  if (++deletions === 1) throw new Error("Simulated storage outage");
};

// Simulate losing the database response after the first planning insert commits.
const original = ClientSession.prototype.withTransaction;
let lost = false;
ClientSession.prototype.withTransaction = async function (...args) {
  const result = await original.apply(this, args);
  if (!lost && result?.id && result.version === 0) {
    lost = true;
    record("lost " + result.id);
    throw new Error("Simulated lost commit acknowledgement");
  }
  return result;
};
