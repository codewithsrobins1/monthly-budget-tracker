export type ThemeToken =
  | "canvas"
  | "surface"
  | "text"
  | "muted"
  | "border"
  | "primary"
  | "on-primary"
  | "primary-soft"
  | "primary-soft-text"
  | "accent-soft"
  | "accent-text"
  | "success"
  | "danger"
  | "focus";

type ThemeAppearance = Record<ThemeToken, string>;
type ThemeDefinition = { name: string; light: ThemeAppearance; dark: ThemeAppearance };

export const themes = {
  "forest-ivory": {
    name: "Forest & Ivory",
    light: {
      canvas: "#F5F5EF",
      surface: "#FFFFFF",
      text: "#202D26",
      muted: "#516257",
      border: "#75867B",
      primary: "#285B45",
      "on-primary": "#FFFFFF",
      "primary-soft": "#DCE8DC",
      "primary-soft-text": "#274C37",
      "accent-soft": "#ECE4D1",
      "accent-text": "#58452A",
      success: "#23583D",
      danger: "#912F3C",
      focus: "#2F654D"
    },
    dark: {
      canvas: "#121C17",
      surface: "#1D2922",
      text: "#E8EFE9",
      muted: "#ACBFB0",
      border: "#7C9285",
      primary: "#9BC5A7",
      "on-primary": "#14251B",
      "primary-soft": "#304638",
      "primary-soft-text": "#E2EFE5",
      "accent-soft": "#413B2C",
      "accent-text": "#F0DAB2",
      success: "#A7DEB5",
      danger: "#FFADB5",
      focus: "#B4DBBE"
    }
  },
  "midnight-champagne": {
    name: "Midnight & Champagne",
    light: {
      canvas: "#F7F5F0",
      surface: "#FFFFFF",
      text: "#1C2638",
      muted: "#4F5C70",
      border: "#707A8A",
      primary: "#344563",
      "on-primary": "#FFFFFF",
      "primary-soft": "#E5D7BC",
      "primary-soft-text": "#413624",
      "accent-soft": "#E5EAF1",
      "accent-text": "#344663",
      success: "#215943",
      danger: "#8F303D",
      focus: "#435A83"
    },
    dark: {
      canvas: "#101620",
      surface: "#1B2432",
      text: "#F1EDE5",
      muted: "#B4BECE",
      border: "#7E8DA1",
      primary: "#D5BD91",
      "on-primary": "#261E11",
      "primary-soft": "#354155",
      "primary-soft-text": "#E6ECF6",
      "accent-soft": "#453B2C",
      "accent-text": "#F4DEB5",
      success: "#A0D9B5",
      danger: "#FFACB7",
      focus: "#E7CFA4"
    }
  },
  "espresso-sand": {
    name: "Espresso & Sand",
    light: {
      canvas: "#F5F0EA",
      surface: "#FFFCF8",
      text: "#382B25",
      muted: "#65544B",
      border: "#89776C",
      primary: "#795548",
      "on-primary": "#FFFFFF",
      "primary-soft": "#E6D8C9",
      "primary-soft-text": "#503B30",
      "accent-soft": "#F1E4D3",
      "accent-text": "#633E29",
      success: "#285834",
      danger: "#8B303B",
      focus: "#795548"
    },
    dark: {
      canvas: "#1B1613",
      surface: "#29211D",
      text: "#F0E5DA",
      muted: "#C4B3A8",
      border: "#978174",
      primary: "#C9A68C",
      "on-primary": "#291C16",
      "primary-soft": "#45362D",
      "primary-soft-text": "#F0DFD0",
      "accent-soft": "#4B3727",
      "accent-text": "#F6D5AD",
      success: "#A7D7AE",
      danger: "#FFAAB1",
      focus: "#E6BFA5"
    }
  },
  "aubergine-pearl": {
    name: "Aubergine & Pearl",
    light: {
      canvas: "#F7F3F7",
      surface: "#FFFFFF",
      text: "#332638",
      muted: "#615369",
      border: "#8C7992",
      primary: "#69446F",
      "on-primary": "#FFFFFF",
      "primary-soft": "#E9DDED",
      "primary-soft-text": "#503256",
      "accent-soft": "#F1E4DF",
      "accent-text": "#68493F",
      success: "#285844",
      danger: "#8D2D48",
      focus: "#69446F"
    },
    dark: {
      canvas: "#1A151E",
      surface: "#28202D",
      text: "#EFE5F2",
      muted: "#C7B3CB",
      border: "#927A9A",
      primary: "#C5A2D0",
      "on-primary": "#261B2D",
      "primary-soft": "#423149",
      "primary-soft-text": "#F1E0F5",
      "accent-soft": "#473239",
      "accent-text": "#F1CCD5",
      success: "#A7D8BB",
      danger: "#FFADC4",
      focus: "#DEC0E7"
    }
  },
  "graphite-porcelain": {
    name: "Graphite & Porcelain",
    light: {
      canvas: "#F5F5F5",
      surface: "#FFFFFF",
      text: "#202020",
      muted: "#5B5B5B",
      border: "#818181",
      primary: "#444444",
      "on-primary": "#FFFFFF",
      "primary-soft": "#E4E4E4",
      "primary-soft-text": "#393939",
      "accent-soft": "#EDEDED",
      "accent-text": "#464646",
      success: "#26563D",
      danger: "#8C3038",
      focus: "#535353"
    },
    dark: {
      canvas: "#101010",
      surface: "#1D1D1D",
      text: "#F2F2F2",
      muted: "#B8B8B8",
      border: "#808080",
      primary: "#C4C4C4",
      "on-primary": "#191919",
      "primary-soft": "#343434",
      "primary-soft-text": "#E8E8E8",
      "accent-soft": "#292929",
      "accent-text": "#D8D8D8",
      success: "#A7D9B7",
      danger: "#FFACB4",
      focus: "#D2D2D2"
    }
  },
  "rose-sage": {
    name: "Rose & Sage",
    light: {
      canvas: "#FCF8FA",
      surface: "#FFFEFE",
      text: "#292127",
      muted: "#65555F",
      border: "#8F7D86",
      primary: "#78334F",
      "on-primary": "#FFFFFF",
      "primary-soft": "#E1EEE4",
      "primary-soft-text": "#315342",
      "accent-soft": "#F7E2EA",
      "accent-text": "#713049",
      success: "#285841",
      danger: "#8F2F46",
      focus: "#78334F"
    },
    dark: {
      canvas: "#19171A",
      surface: "#241F24",
      text: "#F2E8ED",
      muted: "#C5B2BD",
      border: "#9F8895",
      primary: "#D5A0B5",
      "on-primary": "#291920",
      "primary-soft": "#30483B",
      "primary-soft-text": "#DCEDE1",
      "accent-soft": "#422B38",
      "accent-text": "#F2CBDC",
      success: "#A6DBB8",
      danger: "#FFACC0",
      focus: "#EBB8CE"
    }
  }
} as const satisfies Record<string, ThemeDefinition>;

export type Theme = keyof typeof themes;
export const defaultTheme: Theme = "rose-sage";

export const themeCss = Object.entries(themes).flatMap(([theme, palette]) =>
  (["light", "dark"] as const).map((mode) => {
    const appearance = ":root[data-theme=\"" + theme + "\"][data-mode=\"" + mode + "\"]";
    const selector = theme === defaultTheme && mode === "light" ? ":root, " + appearance : appearance;
    const variables = Object.entries(palette[mode]).map(([token, color]) => "--finance-" + token + ":" + color + ";").join("");
    return selector + "{color-scheme:" + mode + ";" + variables + "}";
  }),
).join("\n");
