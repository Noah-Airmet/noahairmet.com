// The day on the home page, one hour to a scene, in the order they are scrolled.
// th: where the camera stands, degrees clockwise from north. az, el: where the light stands.
// paper, slate, sand print the land; top, low, cloud print the sky.
// dark: the lettering turns light from this hour on.
export const HOURS = [
  { name: "dawn",      th: 296, az: 18,  el: 24, paper: "#FFDCC2", slate: "#4C4A78", sand: "#CF6A58", top: "#93A0CB", low: "#FFD2A6", cloud: "#FFEFDC", stars: 0,   clouds: 1,   skyH: 0.32 },
  { name: "early",     th: 299, az: 16,  el: 32, paper: "#FFE8CC", slate: "#47527E", sand: "#CB6D53", top: "#9DB5DA", low: "#FFE2BC", cloud: "#FFF7E8", stars: 0,   clouds: 1,   skyH: 0.34 },
  { name: "morning",   th: 303, az: 14,  el: 40, paper: "#FBEFDC", slate: "#42597C", sand: "#C46F50", top: "#A4C4DE", low: "#F6EBD6", cloud: "#FFFFFF", stars: 0,   clouds: 1,   skyH: 0.36 },
  { name: "noon",      th: 309, az: 262, el: 52, paper: "#FAF4E6", slate: "#3D5A6C", sand: "#BB6244", top: "#94BFDA", low: "#E6EFEC", cloud: "#FFFFFF", stars: 0,   clouds: 1,   skyH: 0.38 },
  { name: "afternoon", th: 316, az: 258, el: 32, paper: "#F8E8D0", slate: "#3B4058", sand: "#B75B3C", top: "#B3C2CF", low: "#F5E3C6", cloud: "#FFF8EA", stars: 0,   clouds: 1,   skyH: 0.36 },
  { name: "alpenglow", th: 324, az: 262, el: 13, paper: "#FBCBAE", slate: "#4B3A62", sand: "#C4502F", top: "#A79FC9", low: "#F9B99F", cloud: "#FFE3CF", stars: 0,   clouds: 1,   skyH: 0.32 },
  { name: "dusk",      th: 331, az: 285, el: 11, paper: "#A9A6CB", slate: "#262A4A", sand: "#6E4A6C", top: "#2E3764", low: "#756A9B", cloud: "#B9A9CB", stars: 0.5, clouds: 0.7, skyH: 0.3, dark: true },
  { name: "night",     th: 338, az: 240, el: 34, paper: "#A9BBD6", slate: "#111A33", sand: "#33456E", top: "#0C142A", low: "#1D2B4C", cloud: "#DCE6F5", stars: 1,   clouds: 0,   skyH: 0.3, dark: true },
];

// How the range sits in the window. The still pictures are drawn with the same
// three framings (scripts/stills.mjs), so the live drawing lands on them exactly.
// hz: how far down the window the horizon is.
export const FRAMINGS = [
  { name: "tall",  media: "(max-aspect-ratio: 4/5)", fov: 58, hz: 0.72 },
  { name: "short", media: "(max-height: 779px)",     fov: 40, hz: 0.7 },
  { name: "wide",  media: "all",                     fov: 40, hz: 0.63 },
];

export const fetchRange = () => Promise.all(["near.bin", "wide.bin", "lines.json"].map((f) => fetch("/lasal/" + f)));
