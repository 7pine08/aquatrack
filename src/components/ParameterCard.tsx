import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Droplets, Thermometer, FlaskConical, Activity } from "lucide-react";

interface ParameterCardProps {
  title: string;
  value: string;
  unit?: string;
  status: "ideal" | "warning" | "danger" | "neutral";
  onChange: (val: string) => void;
}

const statusColors = {
  ideal: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
  warning: "bg-amber-500/10 text-amber-500 border-amber-500/20",
  danger: "bg-rose-500/10 text-rose-500 border-rose-500/20",
  neutral: "bg-slate-500/10 text-slate-500 border-slate-500/20",
};

export function ParameterCard({ title, value, unit, status, onChange }: ParameterCardProps) {
  const indicatorColor = 
    title.toLowerCase().includes("ph") ? "bg-purple-500" :
    title.toLowerCase().includes("ammonia") ? "bg-yellow-500" :
    title.toLowerCase().includes("nitrite") ? "bg-sky-500" :
    title.toLowerCase().includes("nitrate") ? "bg-orange-500" : 
    "bg-slate-300";

  return (
    <Card className="overflow-hidden border-slate-200/60 shadow-sm transition-all hover:shadow-md bg-white">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-slate-500 uppercase tracking-wider">
          {title}
        </CardTitle>
        <div className={`size-2 rounded-full ${indicatorColor} shadow-sm`} />
      </CardHeader>
      <CardContent>
        <div className="flex items-center space-x-2">
          <div className="relative flex-1">
            <Input
              value={value}
              onChange={(e) => onChange(e.target.value)}
              className="h-9 text-lg font-bold tracking-tight text-slate-900 border-slate-200 focus:ring-blue-500 focus:border-blue-500"
              placeholder="0.0"
            />
            {unit && (
              <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400 uppercase">
                {unit}
              </div>
            )}
          </div>
        </div>
        <div className="mt-3">
          <Badge variant="outline" className={`${statusColors[status]} font-mono text-[10px] uppercase tracking-tighter`}>
            {status}
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
}

