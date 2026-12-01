// The words and facts the December 2026 prototypes share, so a number reads
// the same on all three. Every figure here is on Noah's résumé (2026-11-30),
// in his letters, or was read from a system on the date given. Drafts for
// Noah to rewrite: he owns every published word.
//
// House rules for this copy: plain verbs, "I", no title, no em dashes, no
// client names beyond the ones already on the site (Simplicity Group,
// @transfigurism, BYU) and La Sal Institute.

import asksFile from "../data/asks.json";

export const person = {
  name: "Noah Airmet",
  place: "Provo, Utah",
  email: "noah.airmet@icloud.com",
  resume: "/resume/noah-airmet-resume.pdf",
  github: "https://github.com/Noah-Airmet",
  linkedin: "https://www.linkedin.com/in/noah-airmet-165669333",
};

/* First-screen statements. Each prototype leads with a different one. */
export const statements = {
  // Noah's own two sentences, from a letter he sent
  own: [
    "I contract with small organizations to bring how they run up to date with AI.",
    "I find the work that's eating people's time, build automated pipelines for it, and tighten security along the way so the new tools don't open new holes.",
  ],
  both: "I work in security and I build data pipelines. Small teams hire me to do both at once, so the automation they get is something they can check.",
  data: "I do data analytics and automation for small media teams and nonprofits, and security for the systems that run it.",
  short: "I contract with small organizations to automate their work and secure it.",
};

/* The three kinds of work, by their plain names. */
export const kinds = ["Pipelines", "Research tools", "Security"] as const;

/* ---- Pipelines ------------------------------------------------------------
   Framed as data work: read audience data, rank, have a person approve,
   measure. Never as "social media". The channel is not named and no clip
   content is shown. Numbers: src/proto/data/*.json (YouTube Analytics API and
   the pipeline's own records, read 2026-11-30). */
export const pipeline = {
  what: "A pipeline I built for a podcast transcribes each episode, ranks the moments worth cutting from audience data (the timestamps people type in comments and the platform's most-replayed graph) and renders them into a review page where approving one schedules it.",
  result: "The channel it feeds started from nothing on 30 October and passed 100,000 views in its first month.",
  second: "I then adapted it for a nonprofit whose channel had gone about two months without an upload. With their staff approving, they had 23 uploads in three weeks and daily views up more than 6x.",
  // the honest part of the chart
  // the review records show no decisions from 5 to 17 Nov; views fell 14 to 19 Nov
  dip: "Nothing got approved from Nov 5 to 17, so the queue ran dry.",
  facts: {
    start: "2026-10-30",
    views: 104_724, // channel total, read 30 Nov 2026
    subscribers: 318, // read 30 Nov 2026
    read: "30 Nov 2026",
    source: "YouTube Analytics API",
    episodes: 26,
    audioHours: 25.2,
    words: 269_484,
    comments: 3_687,
    scored: 156, // moments the model scored
    cut: 69, // rendered for review
    approved: 56, // approved on the review page (the records show most decisions were made by an agent manager, not a person)
    passed: 13, // turned down on the review page
    machineMinutes: { download: 48, transcribe: 23, pick: 25, render: 76 },
    secondUploads: 23,
    secondWeeks: 3,
    secondLift: "6x",
  },
};

/* ---- Research tools --------------------------------------------------------- */
export const research = {
  why: "AI is fluent and often wrong about its sources, so I build the checking in.",
  assistant: "A research assistant I shipped for a nonprofit is live now. It indexes more than 2,700 web pages and 28,000 reference pages and answers with inline citations, for about $0.003 an answer.",
  library: "I also made a library of about 10,000 scholarly volumes searchable from ChatGPT or Claude, with every answer linked to the exact page it cites.",
  facts: { webPages: 2_700, referencePages: 28_000, costPerAnswer: "$0.003", volumes: 10_000 },
  // A cited answer you can open: three real questions against Noah's own
  // library of AI-safety papers, each with the scanned page and the box around
  // the quoted words. Shape: { key, ask, lead, quote, source, title, href,
  // page: { img, w, h, hl: [x, y, w, h][] as fractions of the page } }
  asks: asksFile.asks,
  asksSource: "From my own library of 13,898 AI-safety papers and reports",
};

/* ---- Security ----------------------------------------------------------------
   Day job: amounts of work only, never what was found. */
export const security = {
  day: "At Simplicity Group, my day job, I audited about 800 merged pull requests, the CI/CD setup and the ticket trail against written policy for SOC 2 readiness, and built the data agreement inventory for the 61 critical and high-risk vendors.",
  policy: "I drafted revisions to the AI use policy there and added 8 AI screening questions to vendor intake.",
  small: "For small clients the same work is a lot smaller: a password manager rollout, email authentication (SPF, DKIM and DMARC), and fixing what's slow or broken on the site.",
  ledger: [
    { n: "About 800", what: "merged pull requests audited against policy" },
    { n: "61", what: "critical and high-risk vendors inventoried" },
    { n: "592", what: "vendor documents filed" },
    { n: "8", what: "AI screening questions added to vendor intake" },
  ],
  since: "May 2025",
  // a receipt anyone can check: this domain's own mail records
  dns: {
    domain: "noahairmet.com",
    read: "1 Dec 2026",
    records: [
      { name: "noahairmet.com", type: "TXT", value: "v=spf1 include:_spf.mx.cloudflare.net ~all" },
      { name: "_dmarc.noahairmet.com", type: "TXT", value: "v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s;" },
    ],
  },
};

/* ---- Where the work is: one row per organization, with its bucket ---------- */
export const places = [
  { name: "Simplicity Group", kind: "Day job", role: "Junior developer", since: "Since May 2025", n: "About 800", of: "pull requests audited", href: "https://www.simplicitygroup.com/" },
  { name: "A podcast", kind: "Contract", role: "Publishing pipeline", since: "Since Oct 2026", n: "104,724", of: "views in the first month" },
  { name: "A nonprofit publisher", kind: "Contract", role: "Pipeline, site and security", since: "Since Nov 2026", n: "23", of: "uploads in three weeks, after two months of none" },
  { name: "@transfigurism", kind: "Fellowship", role: "Lead technical fellow", since: "Through May 2027", n: "28,000", of: "reference pages a research assistant cites from", href: "https://x.com/transfigurism" },
  { name: "La Sal Institute", kind: "My nonprofit", role: "Founder", since: "Since Nov 2026", n: "10,000", of: "volumes searchable to the page", href: "https://lasalinstitute.org" },
  { name: "BYU", kind: "School", role: "B.S. Cybersecurity", since: "Graduating April 2028", n: "2028", of: "graduating in April", href: "https://www.byu.edu/" },
];

/* ---- La Sal Institute ---------------------------------------------------------- */
export const lasal = {
  what: "La Sal Institute is a Utah nonprofit I started in November 2026. It builds free public research tools and page-cited digital editions, and works out open, AI-assisted research methods that small teams can use.",
  prints: "Its prints of the La Sal range are drawn from the mountains' real elevation data.",
  href: "https://lasalinstitute.org",
};

/* ---- Where I am ------------------------------------------------------------------ */
export const where =
  "I do this on contract around a day job in application security and a cybersecurity degree at BYU that I finish in April 2028, so I work mostly remotely and on things small enough for one person to build and keep running.";

export const contact = {
  line: "Email me with what your team does by hand every week and about how long it takes, and I'll tell you what I'd automate first and what I'd leave alone.",
  short: "A few sentences on what's eating your team's time is plenty.",
};

/* ---- Pictures ----------------------------------------------------------------------
   All in /proto-img/. Photos are Noah's own, from his library (location data
   stripped). Prints are La Sal Institute's. `low` marks a small local copy
   where the full-size original is still in iCloud. */
export interface Pic { src: string; w: number; h: number; alt: string; caption: string; low?: boolean }
const pic = (file: string, w: number, h: number, alt: string, caption: string, low = false): Pic => ({ src: `/proto-img/${file}.webp`, w, h, alt, caption, low });
export const pics = {
  headshot: pic("noah-headshot", 1086, 1448, "Noah Airmet, with evening light on the mountain behind him", "November 2026"),
  wakesurf: pic("noah-wakesurf", 1601, 2400, "Noah wakesurfing on a reservoir below a snowy mountain", "Deer Creek, May 2026", true),
  sunrise: pic("timp-sunrise", 1800, 2400, "First light over the valley from high on a mountain trail", "Mount Timpanogos before sunrise, 19 July 2026"),
  meadow: pic("timp-meadow", 1800, 2400, "A stream running through a high meadow at dawn", "Mount Timpanogos, 19 July 2026"),
  goats: pic("timp-goats", 2400, 1800, "Mountain goats grazing in lupine below a peak", "Mountain goats on Timpanogos, 19 July 2026"),
  goats2: pic("timp-49", 2400, 1800, "Mountain goats in a field of lupine", "Mount Timpanogos, 19 July 2026", true),
  goats3: pic("timp-50", 2400, 1800, "A mountain goat below a grassy summit", "Mount Timpanogos, 19 July 2026", true),
  cliffs: pic("timp-23", 1800, 2400, "Limestone cliff bands above a green slope", "Mount Timpanogos, 19 July 2026", true),
  wall: pic("timp-47", 1800, 2400, "A banded cliff above a scree field and lupine", "Mount Timpanogos, 19 July 2026", true),
  trail: pic("timp-67", 2400, 1800, "A trail climbing toward banded cliffs under cloud", "Mount Timpanogos, 19 July 2026", true),
  tetons: pic("tetons-reflection", 1800, 2400, "The Tetons in evening light, reflected in still water", "Grand Teton National Park, 21 August 2026"),
  tetonsWide: pic("tetons-wide", 2400, 1800, "The Teton range across a wide green valley", "Grand Teton National Park, 22 August 2026"),
  // Noah's picks, 1 Dec 2026 (full-size exports from Photos)
  tetonsGlow: pic("tetons-alpenglow", 2400, 1800, "The Tetons lit pink at sunrise above dark forest", "Grand Teton National Park, 21 August 2026"),
  tetonsPond: pic("tetons-schwabacher", 2400, 1800, "The Tetons at sunrise, reflected in a beaver pond", "Grand Teton National Park, 21 August 2026"),
  goatsLupine: pic("timp-goats-lupine", 2400, 1800, "Mountain goats grazing in lupine below a peak", "Mountain goats on Timpanogos, 19 July 2026"),
  goatsScree: pic("timp-goats-scree", 1200, 1600, "A mountain goat and her kid in a meadow below a scree slope", "Mount Timpanogos, 19 July 2026"),
  waterski: pic("waterski-quail-creek", 1350, 1800, "A water skier throwing spray on a calm reservoir in morning light", "Quail Creek, June 2024"),
  skiing: pic("ski-park-city", 1350, 1800, "A skier on a ridge looking out over snowy hills", "Park City, January 2022"),
  slot: pic("slot-canyon", 1350, 1800, "Looking up through a sandstone slot canyon", "Dixie National Forest, October 2019"),
  snowmobile: pic("snowmobile", 1350, 1800, "A rider standing on a snowmobile in a snowy meadow", "April 2022"),
};
export const prints = {
  arches: pic("lasal-07-la-sals-from-arches-alpenglow", 2400, 1350, "A woodblock-style print of snowy peaks above red desert at dusk", "The La Sal Mountains from Arches"),
  archesTall: pic("lasal-07-la-sals-from-arches-alpenglow-tall", 900, 1951, "A woodblock-style print of snowy peaks above red desert at dusk", "The La Sal Mountains from Arches"),
  night: pic("lasal-08-sand-flats-night", 2400, 1350, "A print of the range at night under stars", "The range from Sand Flats, under the stars"),
  burro: pic("lasal-01-burro-pass-dawn", 2400, 1350, "A print of a snowy pass at dawn behind dark firs", "Burro Pass from above Warner Lake"),
  porcupine: pic("lasal-03-porcupine-rim-midday", 2400, 1350, "A print of the range seen past a sandstone rim", "The range from Porcupine Rim"),
  castleValley: pic("lasal-04-castle-valley-alpenglow", 2400, 1350, "A print of a valley and a river below the range at dusk", "Castle Valley and Round Mountain"),
  bigBend: pic("lasal-05-colorado-big-bend-midday", 2400, 1350, "A print of a green river between sandstone walls", "The Colorado at Big Bend"),
  castleton: pic("lasal-06-castleton-tower-alpenglow", 2400, 1350, "A print of a sandstone tower lit orange at dusk", "Castleton Tower from Castle Valley"),
  castletonTall: pic("lasal-06-castleton-tower-alpenglow-tall", 900, 1951, "A print of a sandstone tower lit orange at dusk", "Castleton Tower from Castle Valley"),
};

/* ---- Prototype C's words ----------------------------------------------------------
   Rewritten 2026-12-01 against ~/development/writing/style-guide.md and the
   voice samples, and scored with Pangram. Edit here; c.astro only lays it out.
   One row per organization. `detail` picks the figure the row opens to. */
export interface OutRow { name: string; kind: string; role: string; since: string; n: string; of: string; href?: string; link?: string; detail: string; body: string[]; pairs?: { k: string; v: string }[] }
export const out = {
  statement: "I contract with small companies to come in and overhaul/modernize their backends with AI, create automated pipelines, and improve security.",
  where: "",
  rows: [
    {
      name: "Simplicity Group", kind: "Day job", role: "Junior developer", since: "Since May 2025", n: "About 800", of: "pull requests audited",
      href: "https://www.simplicitygroup.com/", link: "simplicitygroup.com", detail: "simplicity",
      body: [
        "My day job, at an insurance technology company. I check how we build software against our own written policies for SOC 2 (six months of merged pull requests, CI/CD and Jira records), and I built the data agreement inventory for our critical/high-risk vendors.",
      ],
      pairs: [
        { k: "vendors in the data agreement inventory", v: "61" },
        { k: "documents reviewed for it", v: "592" },
        { k: "AI screening questions added to vendor intake", v: "8" },
      ],
    },
    {
      name: "A podcast", kind: "Contract", role: "Clip pipeline", since: "Since Oct 2026", n: "104,724", of: "views in the first month", detail: "podcast",
      body: [
        "I built the pipeline that runs a podcast's clip channel (I really see it as data/clipping analytics work). It transcribes each episode, picks moments from comment timestamps and YouTube's most-replayed graph, and cuts and renders clips out of them. So far 26 episodes have gone through it, with 156 moments scored and 69 cut into clips.",
      ],
    },
    {
      name: "@transfigurism", kind: "Fellowship", role: "Lead Technical Fellow", since: "Since Nov 2026", n: "23", of: "uploads in three weeks, after two months of none",
      href: "https://x.com/transfigurism", detail: "fellowship",
      body: [
        "They hadn't uploaded anything to YouTube from Sep 7 to Nov 1 before I started on Nov 2. I adapted the clip pipeline with staff approving clips in their site's admin, and they had 23 uploads in three weeks with daily views up over 6x. I also built their site's research assistant, which indexes 2,700+ web pages and 28,000 reference pages and answers with inline citations for about $0.003 each.",
      ],
      pairs: [
        { k: "uploads, Sep 7 to Nov 1", v: "0" },
        { k: "uploads in the three weeks after", v: "23" },
        { k: "reference pages the assistant cites from", v: "28,000" },
        { k: "an answer, about", v: "$0.003" },
      ],
    },
    {
      name: "La Sal Institute", kind: "My nonprofit", role: "Founder", since: "Since Nov 2026", n: "8", of: "prints of the range, drawn from elevation data",
      href: "https://lasalinstitute.org", link: "lasalinstitute.org", detail: "lasal",
      body: [
        "I started this Utah nonprofit in November 2026 (Utah just approved the articles on Nov 24). The idea is to build free public research tools and digital editions that cite the exact page. If you noticed the woodblock-style La Sal mountain prints on this site, those are from the institute too (built from real elevation data) and the wallpapers are free on lasalinstitute.org.",
      ],
    },
    {
      name: "Two research libraries", kind: "My own", role: "Page-cited AI search", since: "", n: "10,000", of: "volumes searchable to the page", detail: "library",
      body: [
        "AI is fluent and often wrong about its sources, so I made about 10,000 scholarly volumes searchable from ChatGPT/Claude with every answer linked to the exact page it cites (BYU ancient Near Eastern studies students helped build it and use it). I built a second one the same way from 13,898 AI safety papers and reports, and the questions below run on that one.",
      ],
    },
    { name: "BYU", kind: "School", role: "B.S. Cybersecurity", since: "", n: "2028", of: "graduating in April", href: "https://www.byu.edu/", detail: "", body: [] },
  ] as OutRow[],
  chart: { dip: "Nothing got approved from Nov 5 to 17, so the queue ran dry.", total: "104,724 views in all, YouTube Analytics API, read 30 Nov 2026" },
  asksSource: "13,898 AI safety papers and reports",
  contact: "If your team is doing something by hand that should probably be automated, email me.",
};
