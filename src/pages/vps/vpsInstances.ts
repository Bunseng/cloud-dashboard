/* ------------------------------------------------------------------ *
 * The instance records themselves, kept apart from the page that
 * renders them so the IP store can seed itself from a server's address
 * while the server's own page reaches back for that server's addresses
 * — two modules pointing at this one, rather than at each other.
 * ------------------------------------------------------------------ */

export interface VpsInstance {
  name: string;
  status: { label: string; tone: string };
  hostname: string;
  os: string;
  region: string;
  resource: { cpu: string; memory: string; storage: string; bandwidth: string };
  network: {
    publicIp: string;
    privateIp: string;
    sshCommand: string;
    /* Normally the free address the server was built with — but a
       replacement bought under VPS → IP Address keeps being billed,
       so the card can't keep calling it "included". */
    publicIpKind?: "included" | "extra";
    /* An address change is written to the server's interface config,
       which it only re-reads on boot — so until it's restarted the
       running machine is still answering on the old one. Saying so is
       the difference between "nothing happened" and "not yet". */
  };
}

export function makeVpsInstance(index: number): Omit<VpsInstance, "name"> {
  return {
    status: { label: "Running", tone: "green" },
    hostname: `vps-${String(index).padStart(2, "0")}.cloudplus.test`,
    os: "Ubuntu 24.04 LTS",
    region: "Phnom Penh, KH",
    resource: { cpu: "2 Core", memory: "4 GB", storage: "80 GB", bandwidth: "4 TB" },
    network: {
      publicIp: `103.56.${index}.${10 + index}`,
      privateIp: `10.10.${index}.${10 + index}`,
      sshCommand: `ssh root@103.56.${index}.${10 + index}`,
    },
  };
}

/* SSH keys authorize the distro's own user, not root, so both the
   command shown and the note explaining it have to follow whatever OS
   this server actually runs — "Ubuntu 24.04 LTS" → `ubuntu`. */
export function osUser(os: string): string {
  return (os.split(/[\s-]/)[0] || "root").toLowerCase();
}
export function sshCommandFor(os: string, publicIp: string): string {
  return `ssh ${osUser(os)}@${publicIp}`;
}

/* How many VPS subscriptions the account starts with. VPS keeps its
   own number rather than borrowing the one Run App and Database share:
   "New Subscription" actually grows this one, so it was never really
   the same count. */
export const VPS_SEEDED_INSTANCE_COUNT = 2;

/* One instance per subscription (same multi-subscription model as
   Database) — keyed by name so each "VPS Instance N" gets its own
   editable record instead of all of them sharing one object. */
export const VPS_INSTANCES: Record<string, VpsInstance> = Object.fromEntries(
  Array.from({ length: VPS_SEEDED_INSTANCE_COUNT }, (_, i) => {
    const name = `VPS Instance ${i + 1}`;
    return [name, { ...makeVpsInstance(i + 1), name }];
  })
);
