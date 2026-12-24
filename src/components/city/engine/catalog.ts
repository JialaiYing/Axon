/** Every city look, without the 3D code, so menus can list them cheaply. Ids match THEMES in build.js. */
export const CITY_THEMES = [
  { id: "newyork", name: "New York", group: "Skylines" },
  { id: "hongkong", name: "Hong Kong", group: "Skylines" },
  { id: "chongqing", name: "Chongqing", group: "Skylines" },
  { id: "tokyo", name: "Tokyo", group: "Skylines" },
  { id: "dubai", name: "Dubai", group: "Skylines" },
  { id: "santorini", name: "Santorini", group: "Towns" },
  { id: "venice", name: "Venice", group: "Towns" },
  { id: "kyoto", name: "Kyoto in snow", group: "Towns" },
  { id: "paris", name: "Paris", group: "Towns" },
  { id: "rio", name: "Rio", group: "Towns" },
  { id: "neon", name: "Neon future", group: "Imaginary" },
  { id: "steampunk", name: "Steampunk", group: "Imaginary" },
  { id: "sky", name: "Sky city", group: "Imaginary" },
  { id: "undersea", name: "Under the sea", group: "Imaginary" },
] as const;

export const CITY_THEME_GROUPS = ["Skylines", "Towns", "Imaginary"] as const;

export const CITY_LOOKS = [
  { id: "night", name: "Night" },
  { id: "sunset", name: "Sunset" },
  { id: "day", name: "Day" },
] as const;

export type CityThemeId = (typeof CITY_THEMES)[number]["id"];
export type CityLook = (typeof CITY_LOOKS)[number]["id"];

export const DEFAULT_CITY_THEME: CityThemeId = "newyork";
