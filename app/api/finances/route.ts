import { NextResponse } from "next/server";
import { financeUser, PRIVATE_HEADERS, sameOrigin } from "@/lib/finance/access";
import { validYear, validateFinance } from "@/lib/finance/model";
import { FinanceConflict, localFinance, readFinance, saveFinance } from "@/lib/finance/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: PRIVATE_HEADERS });

export async function GET(request: Request) {
  try {
    const user = await financeUser();
    if (!user) return json({ error: "Inicia sesión para ver tus finanzas." }, 401);
    const year = Number(new URL(request.url).searchParams.get("year"));
    if (!validYear(year)) return json({ error: "Año no válido." }, 400);
    return json({ ...await readFinance(user.id, year), ownerId: user.id, storage: localFinance ? "local" : "database" });
  } catch { return json({ error: "No se han podido cargar tus finanzas. Comprueba la conexión y la configuración de almacenamiento." }, 503); }
}

export async function PUT(request: Request) {
  try {
    const user = await financeUser();
    if (!user) return json({ error: "Tu sesión ha caducado. Vuelve a iniciar sesión." }, 401);
    if (!sameOrigin(request)) return json({ error: "Origen no permitido." }, 403);
    if (request.headers.get("x-finance-owner") !== String(user.id)) return json({ error: "La sesión ha cambiado. Vuelve a abrir la página para usar la cuenta actual." }, 409);
    if (Number(request.headers.get("content-length")) > 4_000_000) return json({ error: "El archivo es demasiado grande." }, 413);
    const raw = await request.text();
    if (raw.length > 4_000_000) return json({ error: "El archivo es demasiado grande." }, 413);
    let payload;
    try { payload = JSON.parse(raw); } catch { return json({ error: "El formato de los datos no es válido." }, 400); }
    if (!payload || !Number.isInteger(payload.revision) || payload.revision < 0) return json({ error: "Versión no válida." }, 400);
    try { validateFinance(payload.data, payload.data?.year); } catch (error) { return json({ error: (error as Error).message }, 400); }
    return json(await saveFinance(user.id, payload.data, payload.revision));
  } catch (error) {
    if (error instanceof FinanceConflict) return json({ error: "Hay cambios guardados desde otra pestaña. Recarga los datos antes de continuar." }, 409);
    return json({ error: "No se han guardado los cambios. Inténtalo de nuevo." }, 503);
  }
}
