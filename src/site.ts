export const site = {
  name: "Noah Airmet",
  url: "https://noahairmet.com",
  description:
    "Noah Airmet works in application security and compliance at Simplicity Group, contracts on AI automation and data pipelines, is Lead Technical Fellow at @transfigurism, and co-founded La Sal Institute.",
  email: "noah.airmet@icloud.com",
  github: "https://github.com/Noah-Airmet",
  linkedin: "https://www.linkedin.com/in/noah-airmet-165669333",
  x: "https://x.com/AirmetNoah",
  resume: "/resume/noah-airmet-resume.pdf",
  simplicity: "https://www.simplicitygroup.com/",
  mta: "https://x.com/transfigurism",
  lasal: "https://lasalinstitute.org",
  byu: "https://www.byu.edu/",
  safetypage: "https://safetypage.noahairmet.com",
  safetypageRepo: "https://github.com/Noah-Airmet/safetypage",
  card: { image: "/og/card.png?v=7", width: 1200, height: 630 },
};

export const absoluteUrl = (path = "/") => new URL(path, site.url).toString();
export const pageTitle = (title?: string) => (title ? `${title} · ${site.name}` : site.name);
export const longDate = (date: Date) =>
  date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
export const isoDate = (date: Date) => date.toISOString().slice(0, 10);
