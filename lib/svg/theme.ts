export const LEVEL_FILLS: Record<number, string> = {
  0: "rgba(255,255,255,0.14)",
  1: "#2459c6",
  2: "#3872d7",
  3: "#4c8ce9",
  4: "#60a5fa",
};

export const LANGUAGE_COLORS: Record<string, string> = {
  TypeScript: "#3178c6",
  JavaScript: "#f1e05a",
  Python: "#3572A5",
  HTML: "#e34c26",
  CSS: "#563d7c",
  "C++": "#f34b7d",
  C: "#555555",
  "C#": "#178600",
  Go: "#00ADD8",
  Rust: "#dea584",
  Java: "#b07219",
  Ruby: "#701516",
  PHP: "#4F5D95",
  Shell: "#89e051",
  Swift: "#F05138",
  Kotlin: "#A97BFF",
  Dart: "#00B4AB",
  Lua: "#000080",
  Vue: "#41b883",
  Svelte: "#ff3e00",
  Scala: "#c22d40",
  Haskell: "#5e5086",
  Elixir: "#6e4a7e",
  R: "#198CE7",
  PowerShell: "#012456",
  Dockerfile: "#384d54",
  Makefile: "#427819",
  Assembly: "#6E4C13",
  Perl: "#0298c3",
  "Objective-C": "#438eff",
  Zig: "#ec915c",
  Nix: "#7e7eff",
  Solidity: "#AA6746",
  TeX: "#3D6117",
  MDX: "#fcb32c",
  JSON: "#292929",
  YAML: "#cb171e",
  Batchfile: "#C1F12E",
  SCSS: "#c6538c",
  Less: "#1d365d",
  "Jupyter Notebook": "#DA5B0B",
};

export const FALLBACK_LANGUAGE_COLORS = [
  "#3178c6",
  "#3572A5",
  "#f1e05a",
  "#563d7c",
  "#f34b7d",
  "#89e051",
];

export const FONT_STYLE =
  "<style>" +
  ".m{font-family:'JetBrains Mono','SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-weight:700;letter-spacing:1.2px}" +
  ".n{font-family:'Segoe UI',Inter,-apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif;font-weight:800;font-variant-numeric:tabular-nums}" +
  ".b{font-family:'Segoe UI',Inter,-apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif;font-weight:500}" +
  "</style>";

export const DEFS =
  '<defs><clipPath id="langs"><rect x="24" y="308" width="792" height="8" rx="4">' +
  '<animateTransform attributeName="transform" type="translate" values="-792 0;-792 0;0 0" ' +
  'keyTimes="0;0.500;1" dur="2.00s" fill="freeze" calcMode="spline" ' +
  'keySplines="0 0 1 1;0.16 1 0.3 1"/></rect></clipPath></defs>';

export const SCAN_OVERLAY =
  '<g><animate attributeName="opacity" values="0;0;1" keyTimes="0;0.800;1" dur="2.00s" ' +
  'fill="freeze" calcMode="spline" keySplines="0 0 1 1;0.16 1 0.3 1"/><path ' +
  'd="M805.5 157.5H814.5A4 4 0 0 1 818.5 161.5V260.5A4 4 0 0 1 814.5 264.5H805.5A4 4 0 0 1 ' +
  '801.5 260.5V161.5A4 4 0 0 1 805.5 157.5Z" fill="none" stroke="#60a5fa" stroke-width="1.5">' +
  '<animateTransform attributeName="transform" type="translate" values="0 0;-780 0;-765 0;-750 ' +
  '0;-735 0;-720 0;-705 0;-690 0;-675 0;-660 0;-645 0;-630 0;-615 0;-600 0;-585 0;-570 0;-555 ' +
  '0;-540 0;-525 0;-510 0;-495 0;-480 0;-465 0;-450 0;-435 0;-420 0;-405 0;-390 0;-375 0;-360 ' +
  '0;-345 0;-330 0;-315 0;-300 0;-285 0;-270 0;-255 0;-240 0;-225 0;-210 0;-195 0;-180 0;-165 ' +
  '0;-150 0;-135 0;-120 0;-105 0;-90 0;-75 0;-60 0;-45 0;-30 0;-15 0;0 0" keyTimes="0;0.2;' +
  '0.2138;0.2276;0.2413;0.2551;0.2689;0.2827;0.2965;0.3103;0.324;0.3378;0.3516;0.3654;0.3792;' +
  '0.3929;0.4067;0.4205;0.4343;0.4481;0.4619;0.4756;0.4894;0.5032;0.517;0.5308;0.5446;0.5583;' +
  '0.5721;0.5859;0.5997;0.6135;0.6272;0.641;0.6548;0.6686;0.6824;0.6962;0.7099;0.7237;0.7375;' +
  '0.7513;0.7651;0.7788;0.7926;0.8064;0.8202;0.834;0.8478;0.8615;0.8753;0.8891;0.9029;0.9167" ' +
  'calcMode="discrete" dur="12s" repeatCount="indefinite"/></path><g transform="translate(315 ' +
  '226)"><path d="M-4.5 -7.5H4.5A3 3 0 0 1 7.5 -4.5V4.5A3 3 0 0 1 4.5 7.5H-4.5A3 3 0 0 1 -7.5 ' +
  '4.5V-4.5A3 3 0 0 1 -4.5 -7.5Z" fill="none" stroke="#60a5fa" stroke-width="1.5">' +
  '<animateTransform attributeName="transform" type="scale" values="1;1.9" dur="2s" ' +
  'repeatCount="indefinite"/><animate attributeName="opacity" values="0.9;0" dur="2s" ' +
  'repeatCount="indefinite"/></path></g></g>';
