This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

## Finanzas personales (ruta privada)

Abre `http://localhost:3000/es/finanzas` e inicia sesión con tu cuenta de Tripilot.
También existe `/en/finanzas` (la interfaz financiera está en español). No hay
enlaces a esta sección en la navegación pública y está excluida del sitemap.
La página y las API verifican la sesión en el servidor; cada lectura y escritura
usa exclusivamente el ID de la sesión. Las respuestas son privadas y no se
almacenan en caché. Los eventos analíticos propios se omiten en esta ruta.

- Resumen mensual/anual, gastos por categoría, ahorro y patrimonio.
- Ingresos, gastos fijos y extras; movimientos únicos, para todo el año o para
  un rango de meses. Se puede editar o eliminar un mes o una serie completa.
- Cuentas, saldos iniciales, cierres mensuales, aportaciones, retiradas y
  rendimiento de inversiones. Los gastos negativos representan devoluciones.
- Importación de la plantilla `Finanzas 2026.xlsx` exportada desde Numbers,
  con vista previa y confirmación; también admite la misma estructura para
  otros años. No ejecuta las fórmulas del archivo. `.numbers` debe exportarse
  a `.xlsx` primero. «Exportar Excel» genera Resumen, Inversiones y las doce
  hojas mensuales (una hoja por tabla, como Numbers), con fórmulas, formato
  monetario y datos editables. Puede reimportarse; también se admite JSON.
- Resumen de gastos fijos y cambio de importe desde un mes, preservando el
  historial anterior. Permite completar los meses restantes sin duplicar cargos.
- Ganancias mensuales separadas por inversión, pendientes cuando falta valoración
  y marcadas como acumuladas si falta el cierre anterior. Los meses sin datos
  no se representan como meses con gasto cero en los gráficos.
- Objetivo de ahorro e hipótesis editables para los indicadores del Excel.
  El rendimiento estimado no se presenta como renta cobrada ni cálculo fiscal.

### Desarrollo y persistencia

En `next dev` las finanzas se guardan en `.local/finances/<userId>-<year>.json`,
excluido de Git. El inicio de sesión usa la base de datos configurada de Tripilot,
pero las finanzas locales no modifican esa base de datos. No hay un modo de
autenticación de prueba ni un usuario compartido. Al reiniciar el servidor local,
los archivos se conservan. Abre el navegador con el mismo host configurado en
`NEXTAUTH_URL`; por ejemplo, en PowerShell:

```powershell
$env:NEXTAUTH_URL = 'http://localhost:3000'
$env:NEXTAUTH_URL_INTERNAL = 'http://localhost:3000'
npm run dev -- --hostname 127.0.0.1 --port 3000
```

Cerrar sesión no elimina los datos guardados. Se vinculan al ID estable del
usuario y al año, no a la cookie de sesión ni al navegador. Al volver a entrar
con la misma cuenta se recuperan. Un cambio de cuenta desmonta la vista anterior;
las escrituras y descargas rechazan una pestaña abierta con otra sesión. Los
formularios se confirman con «Guardar» y muestran el resultado también en móvil.

### Antes de desplegar esta sección en Vercel

1. Vercel ejecuta `npm run build:vercel` mediante `vercel.json`: genera Prisma,
   aplica las migraciones pendientes y compila la aplicación. La nueva migración
   `20261213000000_add_personal_finances` es aditiva. No se ha aplicado a producción
   durante la preparación local. La conexión de despliegue necesita permisos DDL.
2. Para validar sin modificar la base de datos, usa `npm run build`.
3. En producción, configura `DATABASE_URL`, `NEXTAUTH_SECRET` y `NEXTAUTH_URL`
   con los valores del despliegue. Los datos se guardan en PostgreSQL en
   `PersonalFinanceYear`, con clave única usuario/año y control de revisiones.
   No se usa el disco efímero de Vercel como almacenamiento.
4. Para llevar datos de localhost, exporta el Excel desde tu sesión local
   e impórtala desde tu sesión del despliegue. No se transfieren automáticamente.

Los cierres mensuales prevalecen sobre los saldos calculados. En inversiones,
ganancia = cierre − saldo anterior − aportaciones + retiradas. Si no hay cierre,
se usa el rendimiento manual. Las transferencias se compensan en la primera
cuenta de efectivo. El gasto conciliado requiere cierres de todas las cuentas;
puede diferir del gasto registrado cuando faltan movimientos. Se usa el mes de
contabilización, que puede diferir de la fecha bancaria. Al importar, se ignoran
las etiquetas de 2025 que quedaron en algunos resúmenes de la plantilla de 2026.

### Verificación

`npm run test:finances` verifica cálculos, saldos cero, validación, permisos,
aislamiento de usuarios, conflictos de escritura e importación con un libro
sintético. Para comprobar un archivo real sin conservarlo en el repositorio:

```powershell
$env:FINANCE_SOURCE_XLSX = 'C:/ruta/Finanzas 2026.xlsx'
npm run test:finances
```

## Información general de Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
