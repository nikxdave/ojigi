import type { CardFields } from "./types";

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const URL_RE = /\b((?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|io|co|ai|app|dev|biz|info|us|uk|in|de|fr|ca|au|eu|me|tech|global|group)(?:\.[a-z]{2})?(?:\/\S*)?)\b/i;
const PHONE_RE = /(\+?\(?\d[\d\s().-]{6,}\d)/;

const COMPANY_SUFFIX = /\b(inc|llc|l\.l\.c|ltd|limited|gmbh|corp|corporation|co|company|group|technologies|technology|solutions|labs|bank|partners|holdings|s\.?a|ag|plc|pvt|pty|bv|studio|studios|agency|consulting|ventures|capital|systems|software|media|foundation|university)\.?$/i;
const STREET_RE = /\b(street|st\.?|avenue|ave\.?|road|rd\.?|boulevard|blvd\.?|suite|ste\.?|floor|fl\.?|lane|ln\.?|drive|dr\.?|way|plaza|building|bldg|p\.?o\.? box|highway|hwy)\b|\b\d{5}(?:-\d{4})?\b|\b[A-Z]\d[A-Z] ?\d[A-Z]\d\b/i;

const TITLE_WORDS = [
  "chief", "ceo", "cto", "cfo", "coo", "cmo", "cio", "cpo", "president", "founder", "co-founder", "cofounder",
  "owner", "partner", "principal", "director", "head", "vp", "vice president", "manager", "lead", "engineer",
  "developer", "designer", "architect", "analyst", "consultant", "advisor", "specialist", "coordinator",
  "associate", "executive", "officer", "representative", "account", "sales", "marketing", "attorney", "lawyer",
  "accountant", "recruiter", "scientist", "researcher", "professor", "doctor", "md", "nurse", "agent", "broker",
  "administrator", "assistant", "intern", "editor", "producer", "strategist", "product", "operations",
];

const FREE_MAIL = new Set([
  "gmail", "googlemail", "yahoo", "hotmail", "outlook", "live", "icloud", "me", "aol", "protonmail", "proton", "gmx", "mail", "msn", "yandex", "zoho",
]);

function hasTitleWord(line: string): boolean {
  const l = line.toLowerCase();
  return TITLE_WORDS.some((w) => new RegExp(`(^|[^a-z])${w.replace(/[-]/g, "\\-")}([^a-z]|$)`).test(l));
}

function cleanLine(line: string): string {
  return line.replace(/[|_~*«»"“”]+/g, " ").replace(/\s{2,}/g, " ").trim();
}

function looksLikeName(line: string): boolean {
  if (/\d|@/.test(line)) return false;
  const words = line.split(/\s+/);
  if (words.length < 2 || words.length > 4) return false;
  return words.every((w) => /^[A-Z][A-Za-z'’.-]*$/.test(w) || /^[A-Z]\.?$/.test(w));
}

function companyFromEmail(email: string): string {
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  const base = domain.split(".")[0];
  if (!base || FREE_MAIL.has(base)) return "";
  return base.charAt(0).toUpperCase() + base.slice(1);
}

/** Turn OCR text from the front (and back) of a card into contact fields. */
export function parseCard(text: string): CardFields {
  const lines = text.split(/\r?\n/).map(cleanLine).filter((l) => l.length >= 2);
  const used = new Set<number>();
  const take = (i: number) => {
    used.add(i);
    return lines[i];
  };

  let email = "";
  let website = "";
  let phone = "";
  lines.forEach((line, i) => {
    let rest = line;
    const em = rest.match(EMAIL_RE);
    if (em) {
      if (!email) email = em[0].toLowerCase();
      used.add(i);
      rest = rest.replace(EMAIL_RE, " ");
    }
    const url = rest.match(URL_RE);
    if (url) {
      if (!website) website = url[1].toLowerCase();
      used.add(i);
      rest = rest.replace(URL_RE, " ");
    }
    const ph = rest.match(PHONE_RE);
    if (ph && ph[1].replace(/\D/g, "").length >= 7) {
      const digits = ph[1].trim();
      // Prefer a mobile number when the card lists several.
      if (!phone || /\b(m|mob|mobile|cell|c)\b/i.test(rest)) phone = digits;
      used.add(i);
    }
  });

  const addressLines: string[] = [];
  lines.forEach((line, i) => {
    if (!used.has(i) && STREET_RE.test(line) && !hasTitleWord(line)) addressLines.push(take(i));
  });

  const titleIdx = lines.findIndex((l, i) => !used.has(i) && hasTitleWord(l) && !COMPANY_SUFFIX.test(l));
  const title = titleIdx >= 0 ? take(titleIdx) : "";

  let company = "";
  const companyIdx = lines.findIndex((l, i) => !used.has(i) && COMPANY_SUFFIX.test(l));
  if (companyIdx >= 0) company = take(companyIdx);

  let name = "";
  // A name usually sits right above the title.
  if (titleIdx > 0 && !used.has(titleIdx - 1) && looksLikeName(lines[titleIdx - 1])) {
    name = take(titleIdx - 1);
  } else {
    const nameIdx = lines.findIndex((l, i) => !used.has(i) && looksLikeName(l));
    if (nameIdx >= 0) name = take(nameIdx);
  }

  if (!company) {
    company = companyFromEmail(email);
    if (!company) {
      // Fall back to the first remaining short line, which is often the logo text.
      const idx = lines.findIndex((l, i) => !used.has(i) && l.length <= 40 && /[A-Za-z]{2,}/.test(l));
      if (idx >= 0) company = take(idx);
    }
  }

  return {
    name,
    title,
    company,
    email,
    phone,
    website,
    address: addressLines.join(", "),
    notes: "",
  };
}

const FUNCTIONS: [string, RegExp][] = [
  ["Engineering", /\b(engineer|engineering|developer|cto|software|devops|architect|technical|technology)\b/i],
  ["Product", /\b(product|cpo|ux|ui|designer|design)\b/i],
  ["Sales", /\b(sales|account (executive|manager)|business development|bdr|sdr|partnerships?)\b/i],
  ["Marketing", /\b(marketing|cmo|brand|growth|communications|pr|content|social media)\b/i],
  ["Finance", /\b(finance|financial|cfo|accountant|accounting|controller|treasurer|investment|investor|analyst)\b/i],
  ["Legal", /\b(legal|counsel|attorney|lawyer|solicitor|paralegal|compliance)\b/i],
  ["HR", /\b(hr|human resources|people|talent|recruit(er|ing)?)\b/i],
  ["Operations", /\b(operations|coo|ops|logistics|supply chain|procurement)\b/i],
  ["Research", /\b(research(er)?|scientist|professor|phd)\b/i],
  ["Consulting", /\b(consultant|consulting|advisor|adviser)\b/i],
  ["Real Estate", /\b(realtor|real estate|broker)\b/i],
  ["Healthcare", /\b(doctor|physician|nurse|md|dds|clinical)\b/i],
  ["Founder", /\b(founder|co-?founder|owner)\b/i],
  ["Executive", /\b(ceo|chief executive|(?<!vice )president|managing director|general manager)\b/i],
];

const SENIORITY: [string, RegExp][] = [
  ["VP", /\b(vp|vice president|svp|evp)\b/i],
  ["C-level", /\b(chief|ceo|cto|cfo|coo|cmo|cio|cpo|president|founder|co-?founder|owner)\b/i],
  ["Director", /\b(director|head of|head)\b/i],
  ["Manager", /\b(manager|lead|supervisor)\b/i],
];

/** "Acme Holdings, Inc." -> "Acme Holdings" */
export function normalizeCompany(company: string): string {
  // "ACME ROBOTICS" -> "Acme Robotics"; short all-caps names like "IBM" stay as they are.
  if (company === company.toUpperCase() && /[A-Z]{5,}/.test(company)) {
    company = company.toLowerCase().replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
  }
  let c = company.replace(/[.,]+$/g, "").trim();
  for (let i = 0; i < 2; i++) {
    c = c.replace(/[,\s]+(inc|llc|l\.l\.c|ltd|limited|gmbh|corp|corporation|co|plc|pvt|pty|bv|ag|s\.?a)\.?$/i, "").trim();
  }
  return c;
}

export function roleFunction(title: string): string {
  return FUNCTIONS.find(([, re]) => re.test(title))?.[0] ?? "";
}

export function seniority(title: string): string {
  if (!title) return "";
  return SENIORITY.find(([, re]) => re.test(title))?.[0] ?? "Individual";
}

/** Tags generated from the card and where it was scanned. Each carries a kind prefix. */
export function autoTags(fields: Pick<CardFields, "company" | "title">, city?: string, event?: string): string[] {
  const tags: string[] = [];
  const company = normalizeCompany(fields.company);
  if (company) tags.push(`company:${company}`);
  const fn = roleFunction(fields.title);
  if (fn) tags.push(`role:${fn}`);
  const level = seniority(fields.title);
  if (level) tags.push(`seniority:${level}`);
  if (city) tags.push(`city:${city}`);
  if (event?.trim()) tags.push(`event:${event.trim()}`);
  return tags;
}

export const TAG_KINDS = ["company", "role", "seniority", "city", "event"] as const;

export function splitTag(tag: string): { kind: string; label: string } {
  const i = tag.indexOf(":");
  if (i > 0) {
    const kind = tag.slice(0, i);
    if ((TAG_KINDS as readonly string[]).includes(kind)) return { kind, label: tag.slice(i + 1) };
  }
  return { kind: "custom", label: tag };
}
