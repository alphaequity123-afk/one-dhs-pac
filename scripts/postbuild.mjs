// The standalone server does not include static files. Copy them beside it so one start command serves everything.
import { cpSync, existsSync } from "node:fs";
import { stagePublic } from "./units/public.mjs";
cpSync(".next/static", ".next/standalone/.next/static", { recursive: true });
// Only the files this application serves (PAC_UNIT; scripts/units/public.mjs).
if (existsSync("public")) stagePublic(".next/standalone/public");
