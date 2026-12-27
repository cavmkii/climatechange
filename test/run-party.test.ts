import { expect, test } from "vitest";
import raw from "../packages/content/game.json"; import { Content } from "../packages/content/schema.ts"; import { match } from "./run.ts";
test("a full run with a party finishes, and stays small enough to share", () => { const r = match(Content.parse(raw), ["warrior", "druid", "weathermage", "rogue"], 3); expect(r.phase).toBe("won"); expect(r.mins).toBeGreaterThan(12); expect(r.mins).toBeLessThan(75); expect(r.slain).toBeGreaterThan(2); expect(JSON.stringify(r.s).length).toBeLessThan(250000); }, 90000);
