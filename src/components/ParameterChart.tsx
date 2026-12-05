import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { format, parseISO } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartDataPoint, roundToMaxTwoDecimals } from "@/src/data";

type ParameterKey = "ph" | "ammonia" | "nitrite" | "nitrate";

const PARAMETER_UNITS: Record<ParameterKey, string> = {
  ph: "",
  ammonia: "ppm",
  nitrite: "ppm",
  nitrate: "ppm",
};

const PARAMETER_DOT_CLASSES: Record<ParameterKey, string> = {
  ph: "bg-purple-500",
  ammonia: "bg-yellow-500",
  nitrite: "bg-sky-500",
  nitrate: "bg-orange-500",
};

interface TooltipPayloadItem {
  dataKey?: string | number;
  name?: string;
  value?: number | string | null;
  color?: string;
  payload?: ChartDataPoint;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
}

function formatChartNumber(value: number): string {
  return String(roundToMaxTwoDecimals(value));
}

function formatDateLabel(dateStr: string, pattern: string): string {
  try {
    return format(parseISO(dateStr), pattern);
  } catch {
    return dateStr;
  }
}

function shouldShowRawValue(plottedValue: number, raw?: string): boolean {
  const rawTrimmed = raw?.trim();
  if (!rawTrimmed) return false;
  if (/[-–—]/.test(rawTrimmed)) return true;

  const withoutUnit = rawTrimmed.replace(/\s*ppm$/i, "").trim();
  const isPlainNumber = /^\d+(\.\d+)?$/.test(withoutUnit);
  if (!isPlainNumber) return true;

  return roundToMaxTwoDecimals(Number(withoutUnit)) !== plottedValue;
}

function CustomTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const visibleEntries = payload.filter(
    (entry) => entry.value !== null && entry.value !== undefined && !Number.isNaN(Number(entry.value))
  );

  if (visibleEntries.length === 0) {
    return null;
  }

  const point = visibleEntries[0]?.payload;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3 text-sm shadow-md">
      {label && (
        <p className="mb-2 font-medium text-slate-800">
          {formatDateLabel(String(label), "MMMM d, yyyy")}
        </p>
      )}
      <div className="space-y-1">
        {visibleEntries.map((entry) => {
          const key = String(entry.dataKey) as ParameterKey;
          const numVal = roundToMaxTwoDecimals(Number(entry.value));
          const formattedVal = formatChartNumber(numVal);
          const unit = PARAMETER_UNITS[key] ?? "";
          const rawVal = point?.raw?.[key]?.trim() ?? point?.original?.[key]?.trim();
          const showRaw = shouldShowRawValue(numVal, rawVal);

          return (
            <div key={key} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-slate-600">
                <span
                  className={`inline-block h-2.5 w-2.5 rounded-full ${PARAMETER_DOT_CLASSES[key] ?? "bg-slate-400"}`}
                />
                {entry.name}
              </span>
              <span className="font-mono font-medium text-slate-900">
                {formattedVal}
                {unit ? ` ${unit}` : ""}
                {showRaw && rawVal ? (
                  <span className="ml-1 font-sans text-xs font-normal text-slate-500">
                    ({rawVal})
                  </span>
                ) : null}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface ParameterChartProps {
  data: ChartDataPoint[];
}

export function ParameterChart({ data }: ParameterChartProps) {
  return (
    <Card className="col-span-full border-slate-200/60 shadow-sm lg:col-span-3">
      <CardHeader>
        <CardTitle className="text-lg font-semibold text-slate-800">Parameters Over Time</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[400px] w-full">
          {data.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-slate-400">
              No readings logged yet. Log your first water test above to see parameter trends.
            </div>
          ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={data}
              margin={{
                top: 5,
                right: 30,
                left: 20,
                bottom: 5,
              }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={(str) => formatDateLabel(String(str), "MMM d")}
                stroke="#94a3b8"
                fontSize={12}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                stroke="#94a3b8"
                fontSize={12}
                tickLine={false}
                axisLine={false}
                tickFormatter={(val) => formatChartNumber(Number(val))}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend verticalAlign="top" height={36} />
              <Line
                type="monotone"
                dataKey="ph"
                name="pH"
                stroke="#a855f7"
                strokeWidth={2}
                dot={{ r: 4, fill: "#a855f7" }}
                activeDot={{ r: 6 }}
                connectNulls
              />
              <Line
                type="monotone"
                dataKey="ammonia"
                name="Ammonia"
                stroke="#eab308"
                strokeWidth={2}
                dot={{ r: 4, fill: "#eab308" }}
                activeDot={{ r: 6 }}
                connectNulls
              />
              <Line
                type="monotone"
                dataKey="nitrite"
                name="Nitrite"
                stroke="#0ea5e9"
                strokeWidth={2}
                dot={{ r: 4, fill: "#0ea5e9" }}
                activeDot={{ r: 6 }}
                connectNulls
              />
              <Line
                type="monotone"
                dataKey="nitrate"
                name="Nitrate"
                stroke="#f97316"
                strokeWidth={2}
                dot={{ r: 4, fill: "#f97316" }}
                activeDot={{ r: 6 }}
                connectNulls
              />
            </LineChart>
          </ResponsiveContainer>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
