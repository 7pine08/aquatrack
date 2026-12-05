import { Waves, Fish, Shell, Bug, Leaf, Anchor, LucideIcon } from "lucide-react";

export const APP_VERSION = "0.3.0";

export interface WaterParameter {
  date: string;
  ph: string;
  ammonia: string;
  nitrite: string;
  nitrate: string;
  notes: string;
}

export interface Aquarium {
  id: string;
  name: string;
  description?: string;
  createdAt?: number;
  data: WaterParameter[];
}

export const INITIAL_DATA: WaterParameter[] = [
  { date: "2024-12-11", ph: "N/A", ammonia: "N/A", nitrite: "N/A", nitrate: "N/A", notes: "Not cycled yet" },
  { date: "2024-12-13", ph: ">8.4", ammonia: "0-0.5", nitrite: "0-1", nitrate: "0-10", notes: "9-in-1 Added QuickStart" },
  { date: "2024-12-16", ph: ">8.6", ammonia: "0", nitrite: "0-1", nitrate: "0-10", notes: "9-in-1" },
  { date: "2024-12-16", ph: ">8.6", ammonia: "0", nitrite: "0", nitrate: "0", notes: "9-in-1" },
  { date: "2024-12-17", ph: ">8.6", ammonia: "0", nitrite: "0", nitrate: "0", notes: "9-in-1" },
  { date: "2024-12-19", ph: ">8.6", ammonia: "0", nitrite: "0-1", nitrate: "0-10", notes: "9-in-1" },
  { date: "2024-12-19", ph: "", ammonia: "0", nitrite: "", nitrate: "", notes: "Master Test Kit" },
  { date: "2024-12-21", ph: ">8.6", ammonia: "0", nitrite: "0", nitrate: "0", notes: "9-in-1" },
  { date: "2025-01-08", ph: ">8.6", ammonia: "0", nitrite: "0", nitrate: "0", notes: "9-in-1" },
  { date: "2025-01-14", ph: "", ammonia: "", nitrite: "", nitrate: "", notes: "Moved old penplax filter here" },
  { date: "2025-01-18", ph: ">8.6", ammonia: "0", nitrite: "0", nitrate: "0", notes: "9-in-1" },
  { date: "2025-02-07", ph: ">8.6", ammonia: "0", nitrite: "0", nitrate: "0", notes: "9-in-1" },
  { date: "2025-02-26", ph: ">8.6", ammonia: "0", nitrite: "0", nitrate: "0", notes: "9-in-1" },
  { date: "2025-03-04", ph: ">8.6", ammonia: "0", nitrite: "0", nitrate: "0", notes: "9-in-1" },
  { date: "2025-03-26", ph: ">8.6", ammonia: "0", nitrite: "0", nitrate: "0", notes: "9-in-1" },
  { date: "2025-04-17", ph: ">8.6", ammonia: "0", nitrite: "0", nitrate: "0", notes: "9-in-1" },
  { date: "2025-05-03", ph: ">8.4", ammonia: "0", nitrite: "0", nitrate: "0", notes: "9-in-1" },
  { date: "2025-05-24", ph: ">8.4", ammonia: "0", nitrite: "0", nitrate: "0", notes: "9-in-1" },
  { date: "2025-08-04", ph: ">8.4", ammonia: "0", nitrite: "0", nitrate: "0", notes: "9-in-1" },
  { date: "2025-11-03", ph: ">8.4", ammonia: "0", nitrite: "0", nitrate: "50 ppm", notes: "9-in-1, waited 5 minutes to read results" },
  { date: "2025-11-04", ph: ">8.4", ammonia: "0", nitrite: "0", nitrate: "50 ppm", notes: "9-in-1, results are immediate" },
  { date: "2025-11-04", ph: ">8.4", ammonia: "0", nitrite: "0", nitrate: "20 ppm", notes: "Master Test Kit Added 2 chinese algae eaters" },
  { date: "2025-11-05", ph: ">8.4", ammonia: "0", nitrite: "0", nitrate: "0-10", notes: "9-in-1, results are immediate" },
  { date: "2025-11-06", ph: "8.2-8.4", ammonia: "0", nitrite: "0", nitrate: "20-40", notes: "Master test kit (purchased new one)" },
  { date: "2025-11-10", ph: "N/A", ammonia: "0", nitrite: "0", nitrate: "20-40", notes: "Master test kit" },
  { date: "2025-11-11", ph: "", ammonia: "", nitrite: "", nitrate: "", notes: "Added rotala and anacharis" },
  { date: "2025-11-18", ph: "8.4", ammonia: "0", nitrite: "0", nitrate: "20-40", notes: "Master test kit" },
  { date: "2025-11-22", ph: "", ammonia: "", nitrite: "", nitrate: "", notes: "Added Seachem fertilizer" },
  { date: "2025-11-30", ph: "", ammonia: "", nitrite: "", nitrate: "", notes: "Water top off. Added Seachem." },
  { date: "2025-12-01", ph: "8.4", ammonia: "0", nitrite: "0", nitrate: "20-40", notes: "Master test kit" },
  { date: "2025-12-06", ph: "", ammonia: "", nitrite: "", nitrate: "", notes: "Added Seahchem Flourish" },
];

export type RangeStrategy = "midpoint" | "upper";

export interface ChartDataPoint {
  date: string;
  ph: number | null;
  ammonia: number | null;
  nitrite: number | null;
  nitrate: number | null;
  raw: {
    ph: string;
    ammonia: string;
    nitrite: string;
    nitrate: string;
  };
  original: WaterParameter;
}

export const roundToMaxTwoDecimals = (num: number): number => {
  const rounded = Number(num.toFixed(2));
  return Object.is(rounded, -0) ? 0 : rounded;
};

export const parseValue = (
  val: string,
  rangeStrategy: RangeStrategy = "midpoint"
): number | null => {
  const trimmed = val?.trim();
  if (!trimmed || trimmed.toUpperCase() === "N/A") return null;

  if (/[-–—]/.test(trimmed)) {
    const parts = trimmed
      .split(/[-–—]/)
      .map((p) => p.trim())
      .filter(Boolean);

    if (parts.length >= 2) {
      const nums = parts
        .map((p) => parseFloat(p.replace(/[^\d.]/g, "")))
        .filter((n) => !Number.isNaN(n));

      if (nums.length >= 2) {
        const resolved =
          rangeStrategy === "upper"
            ? Math.max(nums[0], nums[1])
            : (nums[0] + nums[1]) / 2;
        return roundToMaxTwoDecimals(resolved);
      }
    }
  }

  const num = parseFloat(trimmed.replace(/[^\d.]/g, ""));
  return Number.isNaN(num) ? null : roundToMaxTwoDecimals(num);
};

export const getChartData = (data: WaterParameter[]): ChartDataPoint[] => {
  return data
    .filter(
      (d) =>
        d.ph !== "" ||
        d.ammonia !== "" ||
        d.nitrite !== "" ||
        d.nitrate !== ""
    )
    .map((d) => ({
      date: d.date,
      ph: parseValue(d.ph, "midpoint"),
      ammonia: parseValue(d.ammonia, "upper"),
      nitrite: parseValue(d.nitrite, "upper"),
      nitrate: parseValue(d.nitrate, "upper"),
      raw: {
        ph: d.ph,
        ammonia: d.ammonia,
        nitrite: d.nitrite,
        nitrate: d.nitrate,
      },
      original: d,
    }));
};

export const getAquariumIcon = (name: string): LucideIcon => {
  const lowerName = name.toLowerCase();
  if (lowerName.includes("snail") || lowerName.includes("shell") || lowerName.includes("crab")) return Shell;
  if (lowerName.includes("shrimp") || lowerName.includes("bug") || lowerName.includes("invert")) return Bug;
  if (lowerName.includes("plant") || lowerName.includes("reef") || lowerName.includes("moss")) return Leaf;
  if (lowerName.includes("fish") || lowerName.includes("guppy") || lowerName.includes("betta") || lowerName.includes("tetra") || lowerName.includes("goldie") || lowerName.includes("puffer")) return Fish;
  if (lowerName.includes("salt") || lowerName.includes("ocean") || lowerName.includes("anchor")) return Anchor;
  return Fish;
};

export const getAquariumColor = (id: string) => {
  const colors = [
    "text-blue-500 bg-blue-50",
    "text-emerald-500 bg-emerald-50",
    "text-rose-500 bg-rose-50",
    "text-amber-500 bg-amber-50",
    "text-purple-500 bg-purple-50",
    "text-cyan-500 bg-cyan-50",
    "text-indigo-500 bg-indigo-50",
    "text-orange-500 bg-orange-50",
  ];
  
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = id.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
};
