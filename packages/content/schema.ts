import { z } from "zod";
const pair = z.tuple([z.number(), z.number()]);
const pos = z.number().positive();
export const Buff = z.strictObject({ name: z.string(), dur: pos, taken: z.number().optional(), hot: z.number().optional(), speed: z.number().optional(), /** Damage dealt, as a multiple. */ dmg: z.number().optional(), /** Damage to whatever hits you, in seconds of your own. */ thorns: z.number().optional() });
export const Ability = z.strictObject({
  id: z.string(), cls: z.string(), /** Only this subclass has it, named by its first talent. */ sub: z.string().optional(), name: z.string(), text: z.string(), on: z.enum(["enemy", "ally", "self"]),
  /** The level it unlocks at. `swing` marks the basic attack, which repeats by itself every that many seconds. */
  level: z.number().int().min(1), swing: pos.optional(),
  /** For a pair on a balance meter: whose ability it is, how far it tips the meter (up is rage), and whether it resets it. */
  by: z.enum(["rage", "rest"]).optional(), tilt: z.number().optional(), center: z.boolean().optional(),
  range: pos.optional(), cast: pos.optional(), cd: pos.optional(), cost: pos.optional(), gain: pos.optional(),
  /** Damage and payDmg are in seconds of baseline player DPS. Heals are fractions of max health. */
  dmg: pos.optional(), heal: pos.optional(), healParty: pos.optional(), threat: pos.optional(), radius: pos.optional(),
  offGcd: z.boolean().optional(), interrupt: pos.optional(), taunt: pos.optional(), blink: pos.optional(),
  sets: z.string().optional(), consumes: z.array(z.string()).min(1).optional(),
  payDmg: pos.optional(), payStun: pos.optional(), payHeal: pos.optional(), payRefund: pos.optional(), payParty: pos.optional(), paySelf: pos.optional(), leap: z.boolean().optional(), partyBuff: z.boolean().optional(),
  mobile: z.boolean().optional(), selfHeal: pos.optional(), lowHeal: pos.optional(), payReset: z.boolean().optional(), spread: z.boolean().optional(), tauntRadius: pos.optional(),
  /** stun: seconds, though bosses only lose a cast. execute: times the damage below 35% health. pull: drags what it hits to you or to the target. */
  stun: pos.optional(), execute: pos.optional(), pull: z.enum(["me", "target"]).optional(),
  /** For a class that makes pacts. pact: the boss whose pact grants it. settle: clears Unrest. stir: adds that much. vent: seconds of damage per point, spending it. recall: pact abilities are ready again. */
  pact: z.string().optional(), settle: z.literal(true).optional(), stir: pos.optional(), vent: pos.optional(), recall: z.literal(true).optional(),
  /** Mostly for tricks. jump: hits up to n other enemies within 10m of the target for a share of the damage, taking the setup along if `sets`. again: strikes n more times, `every` seconds apart, for a share. pool: ground that keeps hurting what stands in it, and keeps the ability's setup on it.
   * onKick: when this stops a cast, make an ability ready, give resource, or use an ability on the target for free. payRadius: a combo hits everything this close too. leaves: a setup the combo puts on the target. readies: abilities made ready by using this. killReady: any kill makes this ready. */
  jump: z.strictObject({ n: z.number().int(), share: pos, sets: z.literal(true).optional() }).optional(), again: z.strictObject({ n: z.number().int(), every: pos, share: pos }).optional(), pool: z.strictObject({ name: z.string(), r: pos, dur: pos, dps: pos }).optional(),
  onKick: z.strictObject({ ready: z.string().optional(), gain: pos.optional(), use: z.string().optional() }).optional(), payRadius: pos.optional(), leaves: z.string().optional(), readies: z.array(z.string()).optional(), killReady: z.literal(true).optional(), /** An interrupt that stops every cast in its radius, not just the target's. */ stopAll: z.literal(true).optional(),
  /** For abilities a trainer teaches. was: the level it opened at before the table went to 20; characters from then keep it.
   * push: knocks back this far. slow: moves and swings at this share of the speed, `boss` if only bosses are slowed. weak: deals this share of its damage. clear: removes circles marked on the ground nearby. flip: mirrors the meter. line: half the width of a line towards the target. fruit: heals the first n friends to walk over it. */
  trainer: z.literal(true).optional(), was: z.number().int().optional(), push: pos.optional(), slow: z.strictObject({ dur: pos, to: pos, boss: z.literal(true).optional() }).optional(), weak: z.strictObject({ dur: pos, to: pos }).optional(), clear: z.literal(true).optional(), flip: z.literal(true).optional(), line: pos.optional(), fruit: z.strictObject({ n: z.number().int(), heal: pos, dur: pos }).optional(),
  buff: Buff.optional(), dot: z.strictObject({ name: z.string(), dur: pos, dps: pos }).optional(),
});
export const Mods = z.strictObject({ dmg: z.number(), hp: z.number(), haste: z.number(), /** Cooldowns run this much faster. */ cool: z.number(), taken: z.number(), speed: z.number(), regen: z.number(), setup: z.number(),
  /** combo: payoff bonus. own: can consume own setups. leech: share of damage healed. desperate: extra damage as health drops. blood: pay costs in health. */
  combo: z.number(), own: z.number(), leech: z.number(), desperate: z.number(), blood: z.number(), heal: z.number(), healed: z.number(),
  /** calm: share of Unrest's harm that is gone. unrest: damage gained per point of it, instead of lost. seats: more pacts at once. */
  calm: z.number(), unrest: z.number(), seats: z.number(),
  /** dry: water does not slow you. rise: faster rescue. */
  dry: z.number(), rise: z.number(),
  /** For relics. */

  /** swing: basic attack interval. auto, abil: damage of basic attacks and abilities. echo: chance to strike twice. opening: seconds off cooldowns per basic attack. */
  stay: z.number(), keel: z.number(), swing: z.number(), auto: z.number(), abil: z.number(), echo: z.number(), opening: z.number(), /** close: damage of a ranged class's melee weapon. */ close: z.number() }).partial();
export const Node = z.strictObject({ id: z.string(), name: z.string(), text: z.string(), mods: Mods.optional(), ability: z.string().optional(), set: z.record(z.string(), z.any()).optional() });
/** A change to one of a class's abilities, offered by the bosses in `from` and kept for the run, or for good after beating the last boss. */
export const Trick = Node.extend({ cls: z.string(), from: z.array(z.string()).min(1) });
export const ITEM_SLOTS = ["weapon", "head", "shoulders", "chest", "cloak", "hands", "legs", "feet", "ring", "trinket", "offhand"] as const;
export const Effect = Node.extend({ slot: z.enum(ITEM_SLOTS), cls: z.string().optional(), /** Any character's item can have it. */ any: z.literal(true).optional(), /** The boss that drops a storied piece. */ from: z.string().optional() });
const two = z.tuple([z.string(), z.string()]);
export const Boon = z.strictObject({ id: z.string(), name: z.string(), text: z.string(), cls: z.string().optional(), mods: Mods.optional(), ability: z.string().optional(), set: z.record(z.string(), z.any()).optional() });
/** What a relic does. setup: the one it is about.
 * spread: that setup jumps n metres, and combos using it gain n2. twice: it takes two combos to use up, and they gain n2. burst: combos using it hit everything within n metres too, and gain n2. refund: whoever set it gets n seconds off their cooldowns, and the combo gains n2.
 * hush: stopping a cast heals the party by n and adds n2 damage for a while. thorns: hitting a tank costs n seconds of the tank's damage to everything within n2 metres. spill: a healer's wasted healing hurts, n seconds of damage per full bar. leech: n of all damage heals, healing abilities lose n2.
 * dice: chance that a ranged basic attack lands twice. slow: abilities with a cast time gain n. stride: n faster outside fights. later: n seconds more warning. magpie: n more chance for pinned pieces. */
export const Rule = z.strictObject({ kind: z.enum(["spread", "twice", "burst", "refund", "hush", "thorns", "spill", "leech", "slow", "dice", "stride", "later", "magpie"]), setup: z.string().optional(), n: z.number(), n2: z.number().optional() });
export const RULES = ["dive", "drink", "quiet", "caught", "still", "switch", "far", "full"] as const;
/** What a dead boss offers: an ability (which names it), a small bonus, a sign on the body, and one rule. */
export const Pact = z.strictObject({ name: z.string(), sign: z.string(), gift: z.string(), mods: Mods, rule: z.strictObject({ kind: z.enum(RULES), text: z.string(), /** Shown beside the action while it matters. */ short: z.string(), /** For rules about time. */ secs: pos.optional() }) });
export const EnemyAbility = z.strictObject({
  name: z.string(), /** ring: hits everyone further than `radius` from it, so the safe place is close. share: one blow, split between everyone inside the circle. If nobody is, everyone takes half of it. */ kind: z.enum(["bolt", "party", "circle", "cone", "grab", "heal", "ring", "share"]), cast: pos, cd: pos, first: pos, dmg: pos,
  range: pos, radius: pos.optional(), interruptible: z.boolean(),
});
export const Enemy = z.strictObject({
  name: z.string(), hp: pos, dps: pos, size: pos, rank: z.enum(["elite", "rare", "boss"]).optional(), /** Which slots a boss drops ordinary items for. */ loot: z.array(z.enum(ITEM_SLOTS)).min(2).optional(),
  abilities: z.array(EnemyAbility), addsAt: z.array(z.number()).optional(), adds: z.string().optional(),
});
export const Area = z.strictObject({ id: z.string(), name: z.string(), text: z.string(), at: pair, radius: pos, boss: z.string().optional(), bossAt: pair.optional(), /** Bosses that must be dead before this area opens. */ needs: z.number().int().optional(), camps: z.array(z.strictObject({ mobs: z.array(z.string()), at: pair, rare: z.literal(true).optional() })).max(19) });
export const Content = z.strictObject({
  level: z.number().int().min(1).max(10),
  curves: z.strictObject({ playerHp: pair, playerDps: pair, enemyHp: pair, enemyDps: pair }),
  rules: z.strictObject({ gcd: pos, setupLasts: pos, setupLock: pos, pullOver: pos, healThreat: pos, sitSeconds: pos, moveSpeed: pos, /** Times faster on a mount. */ mount: pos, swing: pos, queueWindow: pos, leash: pos, regenSeconds: pos, rescueSeconds: pos, rescueExtra: pos, floodPerSecond: pos, wade: pos, deep: pos, wadeSpeed: pos, swimSpeed: pos, climb: z.number(), heldSeconds: pos, heldAlone: pos, aggro: pos, /** Pacts: how many at once, the level that adds one, the most Unrest, what each point does to damage dealt and taken, seconds for one to fade, seconds before another can come. */ pact: z.strictObject({ hold: z.number().int(), more: z.number().int(), max: z.number().int(), each: pos, fade: pos, grace: pos }), /** Seconds of standing still to go home. */ home: pos, dive: z.strictObject({ secs: pos, speed: pos, cd: pos }) }),
  match: z.strictObject({ /** Past `from` people, enemies gain health in proportion, times `hp`. */ crowd: z.strictObject({ from: z.number().int(), max: z.number().int(), hp: pos }), /** The last boss's plateau starts to flood after this many seconds of fighting, over this many more. */ drown: pair, drownLevel: pos, alone: z.strictObject({ hp: pos, dps: pos, /** On top of those, for bosses. */ boss: pos }),
    /** Added to bosses' health and everyone's damage per boss already killed. */ grow: z.strictObject({ hp: z.number(), dmg: z.number() }), /** Bosses lose this much health and damage each time the whole party falls, down to `least`. */ worn: z.strictObject({ each: pos, least: pos }), /** An area fills with enemies when someone is this close to its edge. */ wake: pos, /** Chance that a rare enemy is there this run. */ rare: pos,
    /** What can take the valley this run. One is drawn at the start. water: the river rises over whatever is low. high: the highest areas go first. drawn: picked at random. takes: how many areas each wave shuts, for the ones that aren't water. */ forecasts: z.array(z.strictObject({ id: z.string(), name: z.string(), text: z.string(), kind: z.enum(["water", "high", "drawn"]), takes: z.array(z.number().int()), /** What the log says killed you. */ killer: z.string(), warn: z.string(), start: z.string(), lost: z.string(), safe: z.string() })).min(1), /** Seconds from the end of a warning until rock or fire has shut an area. */ shut: pos,
    /** What each boss killed adds to the purse, in order. storied: the chance of a storied piece from a boss killed this run. */ purse: z.array(z.strictObject({ name: z.string(), text: z.string(), items: z.number().int(), q: z.number().int(), scrap: z.number().int(), storied: z.number() })).min(1), /** On strict stages, this many falls of the whole party end the run. */ falls: z.number().int(),
    /** When each wave comes, whatever it is made of. The heights are for water. */ tides: z.array(z.strictObject({ after: z.number().int(), warn: pos, rise: pos, water: z.number() })) }),
  /** Each boss guards one, dealt out when a run starts. strong: never given to a boss the forecast spares, so the safe boss isn't also the best one. */ relics: z.array(Boon.extend({ strong: z.literal(true).optional(), rule: Rule.optional() })), tricks: z.array(Trick), /** By boss. */ pacts: z.record(z.string(), Pact), nodes: z.array(Node),
  trees: z.record(z.string(), z.strictObject({ branches: z.array(z.strictObject({ root: z.string(), mid: two, keystones: two })).length(3), six: two, eight: two })),
  progress: z.strictObject({ /** Friends' characters play at their own level, held within this range of yours. */ companion: z.strictObject({ behind: z.number().int(), ahead: z.number().int() }), /** Extra share of XP per level below the group. */ catchUp: pos, /** Share of a match's XP that goes to a friend's character brought along without them. */ carry: pos, maxLevel: z.number().int(), xp: z.array(pos), ease: z.array(pos), forks: z.array(z.number().int()).length(5), /** Where the forks were before the table went to 20. */ wasForks: z.array(z.number().int()).length(5), /** The level each item slot opens at. */ open: z.record(z.enum([...ITEM_SLOTS, "trinket2"]), z.number().int()),
    /** The curve past the levels in `xp`. hours: to level 60 for a person. minutes: per run, for a person. early: hours the levels in `xp` take. run: XP a late run pays. */ pace: z.strictObject({ hours: pos, minutes: pos, early: pos, run: pos }), /** What opens at camp, and what it costs once. */ camp: z.record(z.enum(["trainer", "bench", "mount"]), z.strictObject({ level: z.number().int(), scrap: z.number().int() })), /** Levels that open a place for a trick you have kept. */ slots: z.array(z.number().int()).min(1), kill: z.strictObject({ normal: pos, elite: pos, rare: pos, boss: pos }), win: pos, /** Boss kills on your highest stage that open the next one, without having to finish a run. */ marks: z.number().int(), stages: z.array(z.strictObject({ name: z.string(), text: z.string(), hp: pos, dmg: pos, xp: pos, chest: z.number(), /** Bosses never weaken, and falling too often ends the run. */ strict: z.literal(true).optional(), /** Bosses' damage, on top of `dmg`. */ boss: pos.optional() })) }),
  gear: z.strictObject({ budget: z.number().int(), /** Chance of a boss's storied piece. */ chase: z.strictObject({ base: pos, luck: pos, stage: pos, /** Added to a pinned piece each time its boss dies without dropping it, in a run that beats the last boss. */ dry: pos, /** The last boss is this many times likelier to drop each of its own. */ last: pos }), stats: z.record(z.string(), z.strictObject({ /** What one point does, and the words for it. */ mod: z.string(), per: pos, text: z.string(), /** How often damage classes roll it, against 1 for the others. */ less: pos.optional(), /** What else a point does. */ also: z.array(z.strictObject({ mod: z.string(), per: pos, text: z.string() })).optional() })), qualities: z.array(z.strictObject({ name: z.string(), stats: z.number().int(), scrap: z.number().int() })).length(4), reforge: pos, rework: pos, bag: z.number().int(), kinds: z.array(z.strictObject({ id: z.string(), text: z.string(), mods: Mods })).length(3), flask: z.strictObject({ max: z.number().int(), start: z.number().int(), heal: pos, cd: pos }),
    drops: z.record(z.string(), z.strictObject({ items: pos, scrap: pos, flask: pos, luck: z.number() })),
    names: z.record(z.enum(ITEM_SLOTS), z.record(z.string(), z.array(z.string()))), /** Effects with neither a class nor `any` are from before each character had their own. They no longer drop, but still work. */ effects: z.array(Effect), storied: z.array(Effect) }),
  lines: z.record(z.string(), z.record(z.string(), z.array(z.string()).min(1))),
  roles: z.record(z.string(), z.strictObject({ dps: pos, taken: pos })),
  classes: z.record(z.string(), z.strictObject({ name: z.string(), role: z.enum(["tank", "healer", "damage"]), builds: z.boolean(), melee: z.boolean(), resource: z.string(), start: z.number(), regen: pos, blurb: z.string(), /** Can make pacts with dead bosses. */ pacts: z.literal(true).optional(), /** What this class calls its second weapon. */ off: z.string(),
    /** A ranged class's basic attack when the target is right in front of it. */ side: z.strictObject({ name: z.string(), swing: pos, dmg: pos, gain: pos, text: z.string() }).optional(),
    /** Two characters played as one. band: half-width of the middle. step: bonus to both there. lean: bonus or penalty at the ends. sulk: seconds the one who overdid it is gone. */
    balance: z.strictObject({ rage: z.string(), rest: z.string(), band: pos, step: pos, lean: pos, sulk: pos, back: pos, /** From this level the one who walked off is back sooner. */ quick: z.strictObject({ level: z.number().int(), name: z.string(), text: z.string(), to: pos }) }).optional() })),
  abilities: z.array(Ability),
  enemies: z.record(z.string(), Enemy),
  world: z.strictObject({
    center: pair, radius: pos, spawn: pair,
    places: z.array(z.strictObject({ name: z.string(), at: pair })),
    npc: z.strictObject({ name: z.string(), at: pair }),
    /** x, z, radius of the flat top, radius where it meets the valley floor, height */
    hills: z.array(z.tuple([z.number(), z.number(), pos, pos, pos])), water: z.number(),
    river: z.strictObject({ z: z.number(), bend: z.number(), half: pos, depth: pos, bridge: pos }),
    solids: z.array(z.tuple([z.number(), z.number(), pos])),
    arena: z.strictObject({ at: pair, radius: pos, pillars: z.number().int() }),
    fires: z.array(z.strictObject({ name: z.string(), at: pair })).min(1),
    areas: z.array(Area), /** Lines between places, for the ground and the map. */ roads: z.array(z.array(pair)).optional(), /** Which numbered valley this is. */ land: z.number().int().optional(),
  }),
  /** What each run's valley is made from. `world` is the original one: its arenas are used too, moved to wherever they land. */
  region: z.strictObject({ /** How many numbered valleys there are. Every one is checked. */ lands: z.number().int(), /** How many of the regular bosses are there at once. */ bosses: z.number().int(), /** The arenas that aren't in `world`, placed around 0, 0. */ arenas: z.array(Area), /** Solid scenery that belongs to an arena, from its middle. */ marks: z.record(z.string(), z.tuple([z.number(), z.number(), pos])), /** Names for ground no boss holds, and for the two fires. */ wilds: z.array(z.string()).min(2), fires: z.tuple([z.string(), z.string()]), /** Who camps between the arenas. */ packs: z.array(z.array(z.string())).min(8), rares: z.array(z.array(z.string())) }),
  bots: z.strictObject({ react: pos, miss: z.number().min(0).max(1), /** For tests that stand in for people: how often a reaction comes late, and by about how much. */ late: z.strictObject({ odds: z.number(), secs: pos }).optional() }),
}).superRefine((c, ctx) => {
  const bad = (message: string) => ctx.addIssue({ code: "custom", message });
  for (const a of c.abilities) if (!c.classes[a.cls]) bad(`ability ${a.id}: unknown class ${a.cls}`);
  for (const k of Object.keys(c.classes)) if (c.abilities.filter(a => a.cls === k && !a.sub && !a.pact && !a.trainer).length !== 6) bad(`class ${k} needs exactly 6 abilities`);
  for (const k of Object.keys(c.classes)) { const [first, ...rest] = c.abilities.filter(a => a.cls === k); if (!first.swing || first.level !== 1 || rest.some(a => a.swing || a.level < 2)) bad(`class ${k}: the first ability is the basic attack, and only that is known at level 1`); }
  for (const k in c.pacts) if (c.enemies[k]?.rank !== "boss" || c.abilities.filter(a => a.pact === k).length !== 1) bad(`pact ${k} needs a boss and one ability`);
  for (const a of c.abilities) if (a.pact && (!c.pacts[a.pact] || !c.classes[a.cls]?.pacts || a.sub || a.cast || a.level < 2)) bad(`ability ${a.id}: not a valid pact ability`);
  for (const r of ["still", "quiet", "far", "full"]) for (const p of Object.values(c.pacts)) if (p.rule.kind === r && !p.rule.secs) bad(`${p.name}: how long?`);
  for (const k of Object.keys(c.classes)) if (c.abilities.filter(a => a.cls === k && a.trainer).length !== 1) bad(`class ${k} needs one lesson`);
  if (c.progress.xp.length > c.progress.maxLevel - 1 || c.progress.ease.length !== c.progress.maxLevel) bad("progress: xp and ease need one number per level");
  const sets = new Set(c.abilities.map(a => a.sets));
  for (const a of c.abilities) for (const n of a.consumes ?? []) if (!sets.has(n)) bad(`ability ${a.id}: nothing sets ${n}`);
  const every = [...c.world.areas, ...c.region.arenas], regular = every.filter(a => a.boss && !a.needs); if (regular.length < c.region.bosses) bad("too few bosses for a valley"); for (const l of [...c.region.packs, ...c.region.rares]) for (const m of l) if (!c.enemies[m]) bad(`unknown enemy ${m}`);
  for (const a of regular) if (!c.pacts[a.boss!]) bad(`no pact for ${a.boss}`); for (const e of Object.values(c.enemies)) for (const a of e.abilities) if (/circle|ring|share/.test(a.kind) && !a.radius) bad(`${a.name}: how wide?`);
  const ground = (p: number[]) => Math.max(0, ...c.world.hills.map(([x, z, top, foot, up]) => { const d = Math.hypot(p[0] - x, p[1] - z), k = Math.min(1, Math.max(0, (foot - d) / (foot - top))); return up * k * k * (3 - 2 * k); }));
  for (const a of every) { for (const m of a.camps.flatMap(k => k.mobs)) if (!c.enemies[m]) bad(`${a.id}: unknown enemy ${m}`); if (!a.boss !== !a.bossAt) bad(`${a.id}: a boss needs a place to stand`); for (const [x, z, r] of c.world.solids) if ([...a.camps.map(k => k.at), ...(a.bossAt ? [a.bossAt] : [])].some(p => Math.hypot(p[0] - x, p[1] - z) < r + 2)) bad(`${a.id}: something stands inside scenery at ${x}, ${z}`); if (a.boss && (c.enemies[a.boss]?.rank !== "boss" || !c.enemies[a.boss].loot)) bad(`${a.id}: ${a.boss} is not a boss with loot`); }
  const last = c.world.areas.filter(a => a.needs); if (last.length !== 1 || !last[0].boss) bad("exactly one area should be the last one"); else { if (ground(last[0].bossAt!) <= c.match.tides.at(-1)!.water + 1) bad("the last boss's plateau would be under water"); const dry = c.world.areas.filter(a => a.boss && !a.needs && ground(a.bossAt!) > c.match.tides[0].water); if (dry.length < last[0].needs!) bad("the first tide could leave too few bosses to open the last area"); }
  const six = c.world.areas.filter(a => a.boss && !a.needs).length; for (const f of c.match.forecasts) if (f.kind !== "water" && (f.takes.length !== c.match.tides.length || six - f.takes[0] < (last[0]?.needs ?? 0) || f.takes.reduce((a, b) => a + b, 0) > six)) bad(`${f.id}: takes too many areas, or the wrong number of waves`);
  for (const f of c.world.fires) if (c.world.areas.some(a => a.boss && Math.hypot(a.at[0] - f.at[0], a.at[1] - f.at[1]) < a.radius + 2)) bad(`${f.name} could be shut in by rock or fire`);
  for (const r of c.relics) { if (r.rule?.setup && !sets.has(r.rule.setup)) bad(`${r.id}: nothing sets ${r.rule.setup}`); if (!r.rule && !r.mods) bad(`${r.id} does nothing`); }
  if (ground(c.world.fires.at(-1)!.at) <= c.match.tides.at(-1)!.water) bad("the last fire needs to stay dry"); if (c.relics.length < c.world.areas.filter(a => a.boss).length) bad("each boss needs a relic");
  for (const e of c.gear.storied) if (!every.some(a => a.boss === e.from)) bad(`${e.id}: no boss drops it`);
  const fits = (cls: string, n: z.infer<typeof Node>) => { if (!n.ability) return; const a = c.abilities.find(x => x.id === n.ability && x.cls === cls); if (!a) return bad(`${n.id} changes an ability ${cls} doesn't have`);
    const m: any = { ...a, ...n.set }; for (const k in m) if (m[k] === null) delete m[k]; const r = Ability.safeParse(m); if (!r.success) bad(`${n.id}: ${r.error.message}`); };
  for (const t of c.tricks) { fits(t.cls, t); if (!t.ability && !t.mods) bad(`${t.id} does nothing`); const st: any = t.set ?? {}, names = [st.onKick?.ready, st.onKick?.use, ...(st.readies ?? [])].filter(Boolean); for (const n of names) if (!c.abilities.some(a => a.id === n && a.cls === t.cls && !a.sub)) bad(`${t.id}: no ability ${n}`); if (st.leaves && !sets.has(st.leaves)) bad(`${t.id}: nothing sets ${st.leaves}`); }
  for (const cls of new Set(c.tricks.map(t => t.cls))) for (const a of every) if (a.boss && !a.needs && c.tricks.filter(t => t.cls === cls && t.from.includes(a.boss!)).length !== 3) bad(`${a.boss} needs three tricks for ${cls}`);
  for (const cls of Object.keys(c.classes)) { const tr = c.trees[cls], early = (ids: string[], L: number) => { for (const id of ids) { const n = c.nodes.find(x => x.id === id), a = c.abilities.find(x => x.id === n?.ability); if (a && a.level > L + 1) bad(`${id} changes ${a.id} before it unlocks`); } }; if (!tr) { bad(`no tree for ${cls}`); continue; } if (!c.lines[cls]) bad(`no lines for ${cls}`); if (!c.gear.names.weapon[cls]) bad(`no weapons for ${cls}`);
    const F = c.progress.forks; early(tr.branches.map(b => b.root), F[0]); early(tr.branches.flatMap(b => b.mid), F[1]); early(tr.six, F[2]); early(tr.eight, F[3]); early(tr.branches.flatMap(b => b.keystones), F[4]);
    for (const id of [...tr.branches.flatMap(b => [b.root, ...b.mid, ...b.keystones]), ...tr.six, ...tr.eight]) { const n = c.nodes.find(x => x.id === id); n ? fits(cls, n) : bad(`${cls}: unknown node ${id}`); } }
  for (const cls of Object.keys(c.classes)) for (const b of c.trees[cls]?.branches ?? []) { const own = c.abilities.filter(a => a.sub === b.root); if (own.length !== 2 || own.some(a => a.cls !== cls)) bad(`${b.root} needs two abilities of its own`); if (own[0]?.level !== c.progress.forks[0]) bad(`${b.root} has nothing to use when it is chosen`); }
  for (const n of c.nodes) { const a = c.abilities.find(x => x.id === n.ability); if (a?.sub && !c.trees[a.cls].branches.some(b => b.root === a.sub && [b.root, ...b.mid, ...b.keystones].includes(n.id))) bad(`${n.id} changes an ability from another subclass`); }
  for (const e of c.gear.storied) if (e.cls) fits(e.cls, e); else if (!e.any || e.ability) bad(`${e.id}: needs a class`); for (const e of c.gear.effects) if (e.cls) fits(e.cls, e);
  for (const cls of Object.keys(c.classes)) for (const slot of ITEM_SLOTS) { if (!c.gear.names[slot][cls]?.length) bad(`no ${slot} names for ${cls}`); if (c.gear.effects.filter(e => (e.any || e.cls === cls) && e.slot === slot).length < 2) bad(`${cls} needs two ${slot} effects, so one can be swapped for the other`); if (!c.gear.storied.some(e => (e.any || e.cls === cls) && e.slot === slot)) bad(`no storied ${slot} for ${cls}`); }
});
export type Content = z.infer<typeof Content>;
export type Pact = z.infer<typeof Pact>;
export type Trick = z.infer<typeof Trick>;
export type Mods = z.infer<typeof Mods>;
export type Ability = z.infer<typeof Ability>;
export type EnemyAbility = z.infer<typeof EnemyAbility>;
export type ItemSlot = typeof ITEM_SLOTS[number];
