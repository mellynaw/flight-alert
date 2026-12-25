// Sobe um PostgreSQL embutido e aplica as migrações reais do projeto.
// Roda num processo separado porque o PGlite usa import dinâmico de ESM.
import { spawn, type ChildProcess } from "child_process";
import { execFileSync } from "child_process";

const PORT = 54329;
export const TEST_DATABASE_URL =
  `postgresql://postgres:postgres@127.0.0.1:${PORT}/postgres?connection_limit=1&pgbouncer=true&sslmode=disable`;

export async function startDatabase(): Promise<ChildProcess> {
  const script = `
    const { PGlite } = await import("@electric-sql/pglite");
    const { PGLiteSocketServer } = await import("@electric-sql/pglite-socket");
    const db = await PGlite.create();
    await new PGLiteSocketServer({ db, port: ${PORT}, host: "127.0.0.1" }).start();
    console.log("pronto");
  `;
  const child = spawn(process.execPath, ["--input-type=module", "-e", script], {
    stdio: ["ignore", "pipe", "pipe"],
  });
  await new Promise<void>((resolve, reject) => {
    let errors = "";
    child.stderr!.on("data", (d) => (errors += d));
    child.stdout!.on("data", (d) => String(d).includes("pronto") && resolve());
    child.on("exit", () => reject(new Error(`Banco de teste não subiu: ${errors}`)));
  });
  execFileSync("npx", ["prisma", "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL, PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK: "1" },
    stdio: "pipe",
  });
  return child;
}
