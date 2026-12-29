/** Turns "No access / View only / View & edit" for an area into the server's permissions, and back. */
import type { RolePermissionArea } from "./types";

export type AccessLevel = "none" | "view" | "edit";

const isView = (code: string) => /\.view(_|$)/.test(code);
const resource = (code: string) => code.slice(0, code.lastIndexOf("."));

/**
 * The permissions a level stands for. Sensitive ones are ticked one by one, on
 * purpose, unless the area holds nothing else.
 */
function codesFor(area: RolePermissionArea, level: AccessLevel): string[] {
  if (level === "none") return [];
  const open = area.permissions.filter((p) => p.grantable);
  const plain = open.filter((p) => p.sensitivity !== "sensitive");
  return (plain.length ? plain : open).filter((p) => level === "edit" || isView(p.code)).map((p) => p.code);
}

/** Only the levels that differ: an area nobody can edit offers no "View & edit". */
export function levelsOf(area: RolePermissionArea): AccessLevel[] {
  const view = codesFor(area, "view").length;
  return ["none", ...(view ? (["view"] as const) : []), ...(codesFor(area, "edit").length > view ? (["edit"] as const) : [])];
}

export function levelOf(area: RolePermissionArea, codes: Set<string>): AccessLevel | "custom" {
  const chosen = area.permissions.filter((p) => codes.has(p.code)).map((p) => p.code);
  return levelsOf(area).find((level) => {
    const wanted = codesFor(area, level);
    return wanted.length === chosen.length && wanted.every((code) => codes.has(code));
  }) ?? "custom";
}

export function levelCodes(area: RolePermissionArea, level: AccessLevel, codes: Set<string>): Set<string> {
  const next = new Set(codes);
  for (const p of area.permissions) next.delete(p.code);
  for (const code of codesFor(area, level)) next.add(code);
  return next;
}

/** Changing something needs seeing it: ticking an action ticks its "see", and unticking "see" unticks the actions. */
export function toggle(area: RolePermissionArea, codes: Set<string>, code: string, on: boolean): Set<string> {
  const next = new Set(codes);
  const same = area.permissions.filter((p) => p.grantable && resource(p.code) === resource(code)).map((p) => p.code);
  const view = `${resource(code)}.view`;
  if (on) {
    next.add(code);
    if (same.includes(view)) next.add(view);
    // Inviting people and giving roles both start from the lists of people and roles.
    if (code.startsWith("access.")) for (const c of ["access.membership.view", "access.role.view"]) if (area.permissions.some((p) => p.code === c && p.grantable)) next.add(c);
  } else {
    next.delete(code);
    if (code === view) for (const c of same) next.delete(c);
  }
  return next;
}
