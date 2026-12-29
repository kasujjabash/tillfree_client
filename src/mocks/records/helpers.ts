/**
 * SAMPLE DATA helpers for module records. Deterministic (seeded) so screens
 * look the same on every reload and in screenshots.
 */
import type { Money } from "@/types/api";

export const NILE_ID = "0193a000-0000-7000-8000-0000000000a1";
export const KIJANI_ID = "0193a000-0000-7000-8000-0000000000b1";

/** Kirabo shows the same records as Kijani, under its own branches. */
export const KIRABO_ID = "0193a000-0000-7000-8000-0000000000d1";

export const NILE_BRANCHES = [
  { id: "0193a000-0000-7000-8000-0000000001a1", name: "Kampala Central" },
  { id: "0193a000-0000-7000-8000-0000000001a2", name: "Jinja Road" },
  { id: "0193a000-0000-7000-8000-0000000001a3", name: "Entebbe" },
];
export const KIJANI_BRANCHES = [
  { id: "0193a000-0000-7000-8000-0000000001b1", name: "Ntinda" },
  { id: "0193a000-0000-7000-8000-0000000001b2", name: "Kansanga" },
];

export function branchesFor(orgId: string) {
  return orgId === KIJANI_ID ? KIJANI_BRANCHES : NILE_BRANCHES;
}

/** Park–Miller PRNG: same seed, same sequence. */
export function seeded(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export type Rand = ReturnType<typeof seeded>;

export const pick = <T,>(rand: Rand, items: readonly T[]): T => items[Math.floor(rand() * items.length)];
export const between = (rand: Rand, min: number, max: number) => Math.floor(min + rand() * (max - min + 1));
/** Chooses by weight: weighted(rand, [["paid", 6], ["overdue", 1]]). */
export function weighted<T>(rand: Rand, items: readonly (readonly [T, number])[]): T {
  const total = items.reduce((s, [, w]) => s + w, 0);
  let r = rand() * total;
  for (const [v, w] of items) {
    r -= w;
    if (r <= 0) return v;
  }
  return items[items.length - 1][0];
}

/** Money in UGX (no minor units), rounded to a sensible step. */
export function ugx(amount: number, step = 500): Money {
  return { amount: String(Math.max(0, Math.round(amount / step) * step)), currency: "UGX" };
}

export function sumMoney(values: (Money | null | undefined)[], currency = "UGX"): Money {
  return { amount: String(values.reduce((s, m) => s + (m ? Number(m.amount) : 0), 0)), currency };
}

const DAY = 864e5;
export const daysAgo = (d: number, rand?: Rand) => new Date(Date.now() - d * DAY - (rand ? rand() * DAY * 0.6 : 0)).toISOString();
export const daysFromNow = (d: number) => new Date(Date.now() + d * DAY).toISOString();
export const minutesAgo = (m: number) => new Date(Date.now() - m * 6e4).toISOString();
/** Calendar date "YYYY-MM-DD", offset in days from today. */
export const calendarDate = (offsetDays: number) => new Date(Date.now() + offsetDays * DAY).toISOString().slice(0, 10);
/** Today (in Kampala, UTC+3) at a local Kampala time. */
export function todayAt(hours: number, minutes = 0, dayOffset = 0) {
  // Work out the Kampala calendar day first, so 00:00–03:00 local isn't read as yesterday.
  const kampalaNow = new Date(Date.now() + 3 * 36e5);
  const d = new Date(Date.UTC(kampalaNow.getUTCFullYear(), kampalaNow.getUTCMonth(), kampalaNow.getUTCDate() + dayOffset, hours - 3, minutes));
  return d.toISOString();
}

export const FIRST_NAMES = ["Grace", "Joseph", "Sarah", "Brian", "Ruth", "Daniel", "Esther", "Moses", "Faith", "Isaac", "Joan", "Peter", "Mercy", "Samuel", "Rebecca", "David", "Agnes", "Ivan", "Lillian", "Patrick", "Doreen", "Allan", "Winnie", "Henry", "Brenda", "Kevin", "Christine", "Emmanuel", "Juliet", "Ronald", "Sharon", "Robert", "Prossy", "Denis", "Harriet", "Simon", "Annet", "Julius", "Phiona", "Godfrey"];
export const LAST_NAMES = ["Nakato", "Okello", "Namubiru", "Mugisha", "Ssempijja", "Atim", "Tumusiime", "Nabirye", "Byaruhanga", "Auma", "Kato", "Nansubuga", "Opio", "Akello", "Kiggundu", "Namutebi", "Wasswa", "Babirye", "Mukasa", "Nalwoga", "Ochieng", "Asiimwe", "Kyomuhendo", "Ainembabazi", "Lubega", "Nakirya", "Odongo", "Twinomugisha", "Kisakye", "Ssekandi"];

/** A distinct full name for index i (no repeats across the first 400). */
export function personName(i: number, seed = 0) {
  return `${FIRST_NAMES[(i * 7 + seed) % FIRST_NAMES.length]} ${LAST_NAMES[(i * 11 + seed * 3 + Math.floor(i / FIRST_NAMES.length)) % LAST_NAMES.length]}`;
}

/** Ugandan mobile number in E.164. */
export function ugPhone(rand: Rand) {
  return `+2567${pick(rand, ["0", "5", "7", "8"])}${String(Math.floor(rand() * 1e7)).padStart(7, "0")}`;
}

/** Memoises a dataset per organisation so mutations (creates) persist for the session. */
export function perOrg<T>(build: (orgId: string) => T[] | undefined) {
  const cache = new Map<string, T[] | undefined>();
  return (orgId: string) => {
    if (!cache.has(orgId)) cache.set(orgId, build(orgId));
    return cache.get(orgId);
  };
}
