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

interface ParameterChartProps {
  data: any[];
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
                tickFormatter={(str) => format(parseISO(str), "MMM d")}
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
                tickFormatter={(val) => val.toFixed(1)}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#fff",
                  border: "1px solid #e2e8f0",
                  borderRadius: "8px",
                  boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                }}
                labelFormatter={(label) => format(parseISO(label), "MMMM d, yyyy")}
              />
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
