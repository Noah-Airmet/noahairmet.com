import { site } from "../site";

export interface Job {
  /** The scene's address on the page: /#work, /#simplicity, … */
  id: string;
  name: string;
  role: string;
  since: string;
  what: string;
  /** A second, smaller paragraph. */
  body?: string;
  /** Linked where `body` says its label, or on its own line when there is no body. */
  link?: { label: string; href: string };
  /** The name itself links here. */
  href?: string;
}

export const home = {
  lead: "I work in AI and application security, and I build automation for small organizations.",
  where: "Based in Provo, Utah, and finishing a Cybersecurity degree at BYU in April 2028.",
  jobs: [
    {
      id: "work",
      name: "Ancient America Foundation",
      role: "AI & Security Systems Engineer",
      since: "Since Dec 2026",
      what: "I build AI tools for researchers and run security.",
      link: { label: "ancientamericafoundation.org", href: site.aaf },
    },
    {
      id: "simplicity",
      name: "Simplicity Group",
      role: "Development & AI Security",
      since: "Since May 2025",
      what: "Application security, SOC 2 compliance, and software development at an insurance technology company.",
      body: "I work on LifeLink (Laravel and Angular) and handle SOC 2 repo audits, vendor data agreements in Vanta, and our AI use policy.",
    },
    {
      id: "transfigurism",
      name: "@transfigurism",
      href: site.mta,
      role: "Lead Technical Fellow",
      since: "Since Nov 2026",
      what: "Research fellow at a public think tank working on AI, the future, and policy.",
      body: "I'm the first fellow at the MTA's new research branch, reporting to the president and CEO. I've been helping set up the technical standards and AI workflows that future fellows and volunteer engineers will use, along with building the research assistant on their site.",
    },
    {
      id: "pipeline",
      name: "Media analytics pipeline",
      role: "Data & automation",
      since: "Since Oct 2026",
      what: "Audience analytics and automated publishing pipeline for a podcast, ranking episode segments from viewer engagement signals.",
      body: "104,724 total views across 26 processed episodes.",
    },
    {
      id: "lasal",
      name: "La Sal Institute",
      role: "Co-founder",
      since: "Since Nov 2026",
      what: "A Utah nonprofit I co-founded to give young builders access to AI tools.",
      body: "Some friends and I started La Sal Institute in November 2026. All the full-size wallpapers are free on lasalinstitute.org.",
      link: { label: "lasalinstitute.org", href: site.lasal },
    },
  ] as Job[],
  contact: "If your team is doing something by hand that should probably be automated, email me.",
  portrait: { src: "/img/noah-headshot.webp", w: 1086, h: 1448, alt: "Noah Airmet, with evening light on the mountain behind him" },
  range: "The La Sal Mountains in Utah, drawn from elevation data, from dawn to night",
};
