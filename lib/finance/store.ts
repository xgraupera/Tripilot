import { promises as fs } from "node:fs";
import path from "node:path";
import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { emptyFinance, type FinanceData } from "./model";

export class FinanceConflict extends Error {}
export type SavedFinance = { data: FinanceData; revision: number };
// Development data never touches the production database. Production has no file fallback.
export const localFinance = process.env.NODE_ENV !== "production";
const directory = path.join(process.cwd(), ".local", "finances");
const locks = new Map<string, Promise<unknown>>();
function filePath(userId: number, year: number) {
  if (!Number.isSafeInteger(userId) || userId <= 0 || !Number.isInteger(year) || year < 2000 || year > 2100) throw new Error("Invalid finance owner or year");
  return path.join(directory, `${userId}-${year}.json`);
}
export async function readFinance(userId: number, year: number): Promise<SavedFinance> {
  const file = filePath(userId, year);
  if (localFinance) {
    try { return JSON.parse(await fs.readFile(file, "utf8")); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
  } else {
    const row = await prisma.personalFinanceYear.findUnique({ where: { userId_year: { userId, year } } });
    if (row) return { data: row.data as unknown as FinanceData, revision: row.revision };
  }
  return { data: emptyFinance(year), revision: 0 };
}
export async function saveFinance(userId: number, data: FinanceData, revision: number): Promise<SavedFinance> {
  const file = filePath(userId, data.year);
  const saved = { data, revision: revision + 1 };
  if (localFinance) {
    const previous = locks.get(file) ?? Promise.resolve();
    const pending = previous.catch(() => {}).then(async () => {
      const current = await readFinance(userId, data.year);
      if (current.revision !== revision) throw new FinanceConflict();
      await fs.mkdir(directory, { recursive: true });
      const temporary = `${file}.${crypto.randomUUID()}.tmp`;
      await fs.writeFile(temporary, JSON.stringify(saved), { mode: 0o600 });
      await fs.rename(temporary, file);
      return saved;
    });
    locks.set(file, pending);
    try { return await pending; } finally { if (locks.get(file) === pending) locks.delete(file); }
  }
  const json = data as unknown as Prisma.InputJsonValue;
  if (revision === 0) {
    try { await prisma.personalFinanceYear.create({ data: { userId, year: data.year, data: json, revision: 1 } }); }
    catch (error) { if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw new FinanceConflict(); throw error; }
  } else {
    const result = await prisma.personalFinanceYear.updateMany({ where: { userId, year: data.year, revision }, data: { data: json, revision: { increment: 1 } } });
    if (!result.count) throw new FinanceConflict();
  }
  return saved;
}
