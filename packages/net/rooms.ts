// Finding friends over the internet with no server of our own. Public relays only introduce people to each other; after
// that every message goes straight from one PC to another, encrypted. The room's code is also its password.
import { createUserIdentity, exportUserIdentity, getRelaySockets, importUserIdentity, joinRoom, type UserIdentity } from "trystero";

/** Raise this whenever two versions can no longer play together, so they don't meet. */
const APP = "climatechange-cavmkii-1";
let me: UserIdentity;
/** This player's lasting name for others: a key kept with the saves, so nobody else can pose as them. */
export async function identity(stored: string | null): Promise<{ uid: string; keep: string }> {
  try { me = stored ? await importUserIdentity(stored) : await createUserIdentity(); } catch { me = await createUserIdentity(); }
  return { uid: me.userId, keep: exportUserIdentity(me) };
}
export interface Line {
  self: string;
  /** Everyone else here right now. */
  here(): { peer: string; uid: string; card: any }[];
  card(patch: object): void;
  tell(what: unknown, peer?: string): void;
  ask(uid: string): Promise<unknown>;
  leave(): void;
}
/** `relays` replaces the public list, for tests. `answer` is what a peer gets when they ask for the running match. */
export async function open(room: string, relays: string[] | undefined, on: { join(peer: string): void; told(what: unknown, uid: string): void; answer(): unknown; trouble(code: string): void }): Promise<Line> {
  const r = joinRoom({ appId: APP, password: room, identity: me, ...(relays && { relayConfig: { urls: relays } }) }, room), mine: Record<string, unknown> = {}, cards = new Map<string, { uid: string; card: any }>();
  const card = r.makeAction<any>("card"), news = r.makeAction<any>("news"), save = r.makeAction<any, any>("save", { kind: "request" });
  const quiet = (p: Promise<unknown>) => { p.catch(() => {}); };
  card.onMessage((x, { peerId, userId }) => { if (x && typeof x === "object" && !Array.isArray(x)) cards.set(peerId, { uid: userId, card: { ...cards.get(peerId)?.card, ...x } }); });
  news.onMessage((x, { userId }) => on.told(x, userId)); save.onRequest(() => on.answer() as any);
  r.onPeerJoin(({ peerId, userId }) => { cards.set(peerId, { uid: userId, card: cards.get(peerId)?.card ?? {} }); quiet(card.send(mine, { target: peerId })); on.join(peerId); });
  r.onPeerLeave(({ peerId }) => { cards.delete(peerId); }); r.onError(e => on.trouble(e.code));
  const self = (await r.getSelf()).peerId, here = () => [...cards].map(([peer, x]) => ({ peer, ...x }));
  return { self, here, card: patch => { Object.assign(mine, patch); if (cards.size) quiet(card.send(JSON.parse(JSON.stringify(patch)))); }, tell: (what, peer) => { if (cards.size) quiet(news.send(what as any, peer ? { target: peer } : undefined)); },
    ask: async uid => { const p = here().find(x => x.uid === uid); return p ? save.request(0, { target: p.peer, timeoutMs: 8000 }) : null; }, leave: () => quiet(r.leave()) };
}
/** Whether any relay can be reached, which is what it takes to find someone. */
export const reachable = () => Object.values(getRelaySockets()).some(w => w?.readyState === 1);
