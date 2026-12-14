import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../../");

export const uploadsDirectory = resolve(projectRoot, "server/uploads");

mkdirSync(uploadsDirectory, { recursive: true });
