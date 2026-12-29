import type { InviteDraft } from "./types";

/** Splits one CSV line, honouring "quoted, values" and doubled quotes. */
function splitLine(line: string, separator: string) {
  const cells: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"' && quoted && line[i + 1] === '"') {
      cell += '"';
      i++;
    } else if (c === '"') quoted = !quoted;
    else if (c === separator && !quoted) {
      cells.push(cell.trim());
      cell = "";
    } else cell += c;
  }
  return [...cells, cell.trim()];
}

/**
 * Reads "name, email, role" rows; a header row is optional. Unknown roles and
 * bad emails are kept so the person can fix them in the table.
 */
export function parseInvites(text: string, roles: { value: string; label: string }[]): InviteDraft[] {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
  // Excel exports semicolons in some regions.
  const separator = lines[0]?.includes(";") && !lines[0].includes(",") ? ";" : ",";
  const rows = lines.map((l) => splitLine(l, separator));
  if (rows[0]?.some((c) => /^e-?mail/i.test(c))) rows.shift();
  return rows
    .filter(([name, email]) => name || email)
    .map(([name = "", email = "", role = ""]) => ({
      id: crypto.randomUUID(),
      full_name: name || email,
      email,
      role_key: roles.find((r) => [r.value, r.label.toLowerCase()].includes(role.toLowerCase()))?.value ?? "",
    }));
}
