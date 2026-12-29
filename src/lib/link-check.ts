import type { LinkCheck } from "@/types/parivargov";

/** Government-run portals that do not use a .gov.in or .nic.in address. */
const OFFICIAL_EXCEPTIONS = ["jansamarth.in", "pmvidyalaxmi.co.in", "mygov.in"];

const under = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`);

export function isOfficialHost(host: string): boolean {
  const h = host.toLowerCase().replace(/\.$/, "");
  return under(h, "gov.in") || under(h, "nic.in") || OFFICIAL_EXCEPTIONS.some((d) => under(h, d));
}

export function isOfficialUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && !u.username && isOfficialHost(u.hostname);
  } catch {
    return false;
  }
}

/** Finds every web address in a message and says whether it is a government one. */
export function checkLinks(text: string): LinkCheck[] {
  const withoutEmails = text.replace(/\S+@\S+/g, (m) => (m.includes("://") ? m : " "));
  const hosts = new Set<string>();
  for (const m of withoutEmails.matchAll(/https?:\/\/[^\s<>"')\]]+/gi)) {
    try {
      hosts.add(new URL(m[0]).hostname.toLowerCase());
    } catch {
      /* not a usable address */
    }
  }
  const bare = withoutEmails.replace(/https?:\/\/\S+/gi, " ");
  for (const m of bare.matchAll(
    /(?<![\w.-])((?:[a-z0-9-]+\.)+(?:in|com|org|net|xyz|top|info|online|site|co|ly|me|app|shop|live|click|link|gl|io|cc|biz|vip|club))(?![\w-])/gi
  )) {
    hosts.add(m[1].toLowerCase());
  }
  return [...hosts].map((host) => ({
    host,
    status: isOfficialHost(host) ? "official" : under(host, "bank.in") ? "bank" : "not_official",
  }));
}
