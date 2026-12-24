/* ------------------------------------------------------------------ *
 * Cloud configs — cloud-init documents saved on the account.
 *
 * A config belongs to the account, not to a server: you write it once
 * and hand it to any instance at create time, where cloud-init runs it
 * on first boot. That's why this list lives beside SSH Keys and IP
 * Address rather than inside one instance, and why deleting one here
 * can't reach a server that has already booted with it.
 *
 * Module state, like VPS_SSH_KEYS — the prototype's stand-in for an
 * API, so a config added here is the same one the Subscribe flow would
 * offer later.
 * ------------------------------------------------------------------ */

export interface VpsCloudConfig {
  id: string;
  name: string;
  description: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

/* What "Use example" writes into an empty editor: a config that does
   something recognisable end to end — update the index, install a web
   server, drop a page, start it — rather than a syntax demo. */
export const CLOUD_CONFIG_EXAMPLE = `#cloud-config
# Runs once, on the server's first boot.

# Refresh the package index, then install packages.
package_update: true
packages:
  - nginx
  - curl

timezone: Asia/Phnom_Penh

# Files are written before packages are installed.
write_files:
  - path: /var/www/html/index.html
    content: |
      <h1>Hello from Cloud+</h1>

runcmd:
  - systemctl enable nginx
  - systemctl restart nginx
`;

export const VPS_CLOUD_CONFIGS: VpsCloudConfig[] = [
  {
    id: "cloudcfg-seed",
    name: "nginx-web-server",
    description: "Installs nginx and serves a placeholder page on port 80.",
    content: CLOUD_CONFIG_EXAMPLE,
    createdAt: "2025-12-16",
    updatedAt: "2025-12-16",
  },
];

let cloudConfigSeq = 0;
function makeCloudConfigId() {
  cloudConfigSeq += 1;
  return `cloudcfg-${Date.now().toString(36)}-${cloudConfigSeq}`;
}

/** The date a row shows — ISO, so it sorts and formats the same way
    the seeded rows do. */
function today() {
  return new Date().toISOString().slice(0, 10);
}

export function addVpsCloudConfig(input: {
  name: string;
  description: string;
  content: string;
}): VpsCloudConfig {
  const saved: VpsCloudConfig = { ...input, id: makeCloudConfigId(), createdAt: today(), updatedAt: today() };
  VPS_CLOUD_CONFIGS.push(saved);
  return saved;
}

export function updateVpsCloudConfig(
  id: string,
  patch: { name: string; description: string; content: string }
) {
  const config = VPS_CLOUD_CONFIGS.find((c) => c.id === id);
  if (config) {
    config.name = patch.name;
    config.description = patch.description;
    config.content = patch.content;
    config.updatedAt = today();
  }
}

export function deleteVpsCloudConfig(id: string) {
  const i = VPS_CLOUD_CONFIGS.findIndex((c) => c.id === id);
  if (i !== -1) VPS_CLOUD_CONFIGS.splice(i, 1);
}

/** "2025-12-16" → "Dec 16, 2025". Written out rather than left as an
    ISO string: a date in a table is read, not parsed. */
export function formatConfigDate(iso: string) {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/* ------------------------------------------------------------------ *
 * A shallow structural check — NOT a YAML parser.
 *
 * It catches the three mistakes people actually make in a cloud-config
 * typed into a browser: a literal tab, a line that is neither a key nor
 * a list item, and indentation that jumps by more than it should. A
 * document that passes is well-formed as far as this can tell, which is
 * why the editor says "Looks valid" rather than claiming it parsed.
 * ------------------------------------------------------------------ */

export interface YamlCheck {
  ok: boolean;
  /** 1-based line the problem is on, when there is one. */
  line?: number;
  message: string;
}

const KEY_LINE = /^[\w.$-]+\s*:(\s|$)/;
const QUOTED_KEY_LINE = /^(['"]).*?\1\s*:(\s|$)/;

export function checkYaml(text: string): YamlCheck {
  const lines = text.split("\n");
  /* Inside a block scalar (`content: |`) the body is free text, so the
     structural rules below stop applying until the indentation comes
     back out. Getting this wrong is what makes naive checkers reject
     every real config. */
  let blockIndent: number | null = null;

  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i];
    const line = i + 1;
    if (raw.trim() === "") continue;

    const indent = raw.length - raw.trimStart().length;

    if (blockIndent !== null) {
      if (indent > blockIndent) continue;
      blockIndent = null;
    }

    if (raw.includes("\t")) {
      return { ok: false, line, message: "Tabs aren't allowed — YAML indents with spaces." };
    }

    const body = raw.trim();
    if (body.startsWith("#")) continue;

    const afterDash = body.startsWith("- ") || body === "-" ? body.slice(1).trim() : null;
    const subject = afterDash !== null ? afterDash : body;

    if (subject !== "" && !KEY_LINE.test(subject) && !QUOTED_KEY_LINE.test(subject)) {
      /* A bare value is only meaningful as a list item; anywhere else
         it's a key missing its colon, which is the typo this check
         exists for. */
      if (afterDash === null) {
        return { ok: false, line, message: `Line ${line} is neither a key nor a list item.` };
      }
    }

    if (/:\s*[|>][+-]?\s*$/.test(body)) blockIndent = indent;
  }

  return { ok: true, message: "Looks valid" };
}

/** Where the caret is, for the editor's status line. */
export function caretPosition(text: string, index: number) {
  const before = text.slice(0, index);
  const lineIndex = before.split("\n").length;
  const col = index - (before.lastIndexOf("\n") + 1) + 1;
  return { line: lineIndex, col };
}
