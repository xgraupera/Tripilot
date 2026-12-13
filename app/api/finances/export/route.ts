import { financeUser, PRIVATE_HEADERS } from "@/lib/finance/access";
import { validYear } from "@/lib/finance/model";
import { readFinance } from "@/lib/finance/store";
import { exportFinanceWorkbook } from "@/lib/finance/export";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;
export async function GET(request: Request) {
  const json = (error: string, status: number) => Response.json({ error }, { status, headers: PRIVATE_HEADERS });
  try {
    const user = await financeUser();
    if (!user) return json("Inicia sesión para exportar tus finanzas.", 401);
    if (request.headers.get("x-finance-owner") !== String(user.id)) return json("La sesión ha cambiado. Recarga la página.", 409);
    const year = Number(new URL(request.url).searchParams.get("year"));
    if (!validYear(year)) return json("Año no válido.", 400);
    const { data } = await readFinance(user.id, year);
    const workbook = await exportFinanceWorkbook(data);
    const bytes = await workbook.xlsx.writeBuffer();
    return new Response(new Uint8Array(bytes), { headers: { ...PRIVATE_HEADERS, "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="Finanzas ${year}.xlsx"` } });
  } catch { return json("No se ha podido generar el Excel. Inténtalo de nuevo.", 503); }
}
