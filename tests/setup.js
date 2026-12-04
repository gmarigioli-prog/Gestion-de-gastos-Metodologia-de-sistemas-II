import path from "node:path";

process.env.DATABASE_PATH = path.resolve(process.cwd(), "tests", "finanzapp-test.db");
