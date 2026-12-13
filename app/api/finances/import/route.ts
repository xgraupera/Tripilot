import { NextResponse } from "next/server";
import { financeUser, PRIVATE_HEADERS, sameOrigin } from "@/lib/finance/access";
import { validYear } from "@/lib/finance/model";
import { importNumbersExcel } from "@/lib/finance/import";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: PRIVATE_HEADERS });
export async function POST(request: Request) {
  try {
    if (!await financeUser()) return json({ error: "Inicia sesión para importar tus finanzas." }, 401);
    if (!sameOrigin(request)) return json({ error: "Origen no permitido." }, 403);
    if (Number(request.headers.get("content-length")) > 4_000_000) return json({ error: "El límite de importación es 3 MB." }, 413);
    const form = await request.formData();
    const file = form.get("file"), year = Number(form.get("year"));
    if (!(file instanceof File) || !file.name.toLowerCase().endsWith(".xlsx") || file.size > 3_000_000 || !validYear(year)) return json({ error: "Selecciona un archivo .xlsx de hasta 3 MB y un año válido." }, 400);
    // Preview only: committing is a separate, version-checked save by this same user.
    return json(await importNumbersExcel(await file.arrayBuffer(), year));
  } catch (error) {
    return json({ error: error instanceof Error && !/prisma|database|password|connection/i.test(error.message) ? error.message.slice(0, 250) : "No se ha podido leer el Excel. Comprueba el formato del archivo." }, 400);
  }
}
