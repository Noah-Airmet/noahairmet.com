import asksFile from "./asks.json";
import { site } from "../site";

export interface Pic {
  src: string;
  w: number;
  h: number;
  alt: string;
  caption: string;
}

const pic = (file: string, w: number, h: number, alt: string, caption: string): Pic => ({
  src: `/img/${file}.webp`,
  w,
  h,
  alt,
  caption,
});

export const pics = {
  headshot: pic("noah-headshot", 1086, 1448, "Noah Airmet, with evening light on the mountain behind him", "November 2026"),
  tetonsGlow: pic("tetons-alpenglow", 2400, 1800, "The Tetons lit pink at sunrise above dark forest", "Grand Teton National Park, 21 August 2026"),
  tetonsPond: pic("tetons-pond", 2400, 1800, "The Tetons at sunrise, reflected in a beaver pond", "Grand Teton National Park, 21 August 2026"),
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
  bigBend: pic("lasal-05-colorado-big-bend-midday", 2400, 1350, "A print of a green river between sandstone walls", "The Colorado at Big Bend"),
  castleton: pic("lasal-06-castleton-tower-alpenglow", 2400, 1350, "A print of a sandstone tower lit orange at dusk", "Castleton Tower from Castle Valley"),
};

export interface WorkRow {
  name: string;
  kind: string;
  role: string;
  since: string;
  what: string;
  links?: { label: string; href: string }[];
  detail: "" | "simplicity" | "fellowship" | "pipeline" | "lasal" | "catchword";
  body: string[];
  pairs?: { k: string; v: string }[];
}

export const home = {
  statement:
    "I work in application security and compliance, and I contract with small organizations to build AI automation and data pipelines.",
  where: "Based in Provo, Utah, and finishing a Cybersecurity degree at BYU in April 2028.",
  rows: [
    {
      name: "Simplicity Group",
      kind: "Day job",
      role: "Development & AI Security",
      since: "Since May 2025",
      what: "Application security, SOC 2 compliance, and software development at an insurance technology company.",
      links: [{ label: "simplicitygroup.com", href: site.simplicity }],
      detail: "simplicity",
      body: [
        "I work on LifeLink (Laravel and Angular) and handle SOC 2 repo audits, vendor data agreements in Vanta, and our AI use policy.",
      ],
      pairs: [
        { k: "merged pull requests audited for SOC 2", v: "~800" },
        { k: "critical & high-risk vendors inventoried", v: "61" },
        { k: "vendor documents reviewed", v: "592" },
        { k: "AI screening questions added to intake", v: "8" },
      ],
    },
    {
      name: "@transfigurism",
      kind: "Fellowship",
      role: "Lead Technical Fellow",
      since: "Since Nov 2026",
      what: "Research fellow at a public think tank working on AI, the future, and policy.",
      links: [{ label: "x.com/transfigurism", href: site.mta }],
      detail: "fellowship",
      body: [
        "I'm the first fellow at the Utah Center for Technology and Human Flourishing, reporting to the president and CEO. I've been helping set up the technical standards and AI workflows that future fellows and volunteer engineers will use, along with building the research assistant on their site.",
      ],
      pairs: [
        { k: "web pages indexed", v: "2,700+" },
        { k: "reference pages cited", v: "28,000" },
        { k: "average cost per cited answer", v: "~$0.003" },
      ],
    },
    {
      name: "Media analytics pipeline",
      kind: "Contract",
      role: "Data & automation",
      since: "Since Oct 2026",
      what: "Audience analytics and automated publishing pipeline for a podcast, ranking episode segments from viewer engagement signals.",
      detail: "pipeline",
      body: [],
    },
    {
      name: "La Sal Institute",
      kind: "Nonprofit",
      role: "Co-founder",
      since: "Since Nov 2026",
      what: "A Utah nonprofit I co-founded to give young builders access to AI tools.",
      links: [{ label: "lasalinstitute.org", href: site.lasal }],
      detail: "lasal",
      body: [
        "Some friends and I started La Sal Institute in November 2026 to give young builders access to AI tools. The mountain prints on this page are from our elevation-data series of the La Sals around Moab, and all the full-size wallpapers are free on lasalinstitute.org.",
      ],
    },
    {
      name: "Catchword",
      kind: "Project",
      role: "Page-cited AI search",
      since: "2026",
      what: "Searchable library of 13,898 AI safety papers and policy documents where every quote links to the exact page.",
      links: [
        { label: "safetypage.noahairmet.com", href: site.safetypage },
        { label: "GitHub", href: site.safetypageRepo },
      ],
      detail: "catchword",
      body: [
        "13,898 AI safety papers and policy documents where every quote opens the highlighted page in the original scan. I also built a 10,000-volume humanities library on the same setup with BYU students for ChatGPT and Claude.",
      ],
    },
    {
      name: "BYU",
      kind: "School",
      role: "B.S. Cybersecurity",
      since: "Class of 2028",
      what: "Senior studying cybersecurity with an emphasis in AI governance and GRC, graduating April 2028.",
      detail: "",
      body: [],
    },
  ] as WorkRow[],
  pipelineFacts: {
    episodes: 26,
    scored: 156,
    cut: 69,
    approved: 56,
    passed: 13,
  },
  chart: {
    caption: "First 29 days of daily views across 26 processed episodes.",
    source: "104,724 total views · YouTube Analytics API, 30 Nov 2026",
  },
  asks: asksFile.asks,
  asksSource: "13,898 AI safety papers and reports",
  contact: "If your team is doing something by hand that should probably be automated, email me.",
};
