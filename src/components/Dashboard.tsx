import { useState, useMemo, useEffect, ReactNode } from "react";
import { APP_VERSION, Aquarium, WaterParameter, getAquariumIcon, getAquariumColor } from "../data";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
  PlusCircle,
  Fish,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronDown,
} from "lucide-react";
import { ImportDialog } from "./ImportDialog";

type SortBy = "added" | "name" | "lastLogged" | "readings";
type SortDir = "asc" | "desc";

const SORT_STORAGE_KEY = "aquatrack_dashboard_sort";

const SORT_OPTIONS: { value: SortBy; label: string; defaultDir: SortDir }[] = [
  { value: "added", label: "Added Date", defaultDir: "asc" },
  { value: "name", label: "Alphabetical", defaultDir: "asc" },
  { value: "lastLogged", label: "Last Logged", defaultDir: "desc" },
  { value: "readings", label: "Total Logs", defaultDir: "desc" },
];

const getDirectionLabel = (sortBy: SortBy, sortDir: SortDir) => {
  switch (sortBy) {
    case "name":
      return sortDir === "asc" ? "A to Z" : "Z to A";
    case "added":
      return sortDir === "asc" ? "Oldest first" : "Newest first";
    case "lastLogged":
      return sortDir === "desc" ? "Most recent first" : "Oldest logged first";
    case "readings":
      return sortDir === "desc" ? "Most logs first" : "Fewest logs first";
  }
};

const getLastLoggedTime = (aquarium: Aquarium): number => {
  if (!aquarium.data || aquarium.data.length === 0) return 0;
  let max = 0;
  for (const row of aquarium.data) {
    const t = Date.parse(row.date);
    if (!Number.isNaN(t) && t > max) max = t;
  }
  return max;
};

interface DashboardProps {
  aquariums: Aquarium[];
  onSelect: (id: string) => void;
  onImport: (aquarium: Aquarium) => void;
  onImportToExisting?: (
    aquariumId: string,
    data: WaterParameter[],
    mode: "append" | "replace",
    skipDuplicates: boolean
  ) => void;
  authSlot?: ReactNode;
}

export function Dashboard({ aquariums, onSelect, onImport, onImportToExisting, authSlot }: DashboardProps) {
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [sortBy, setSortBy] = useState<SortBy>(() => {
    try {
      const saved = localStorage.getItem(SORT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (SORT_OPTIONS.some((o) => o.value === parsed.sortBy)) {
          return parsed.sortBy;
        }
      }
    } catch {
      // ignore invalid storage
    }
    return "added";
  });
  const [sortDir, setSortDir] = useState<SortDir>(() => {
    try {
      const saved = localStorage.getItem(SORT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.sortDir === "asc" || parsed.sortDir === "desc") {
          return parsed.sortDir;
        }
      }
    } catch {
      // ignore invalid storage
    }
    return "asc";
  });

  useEffect(() => {
    try {
      localStorage.setItem(SORT_STORAGE_KEY, JSON.stringify({ sortBy, sortDir }));
    } catch {
      // ignore storage errors
    }
  }, [sortBy, sortDir]);

  const handleSortChange = (value: string) => {
    const next = value as SortBy;
    const option = SORT_OPTIONS.find((o) => o.value === next);
    setSortBy(next);
    if (option) {
      setSortDir(option.defaultDir);
    }
  };

  const sortedAquariums = useMemo(() => {
    const indexed = aquariums.map((aquarium, index) => ({ aquarium, index }));
    const multiplier = sortDir === "asc" ? 1 : -1;

    indexed.sort((a, b) => {
      let diff = 0;
      switch (sortBy) {
        case "name":
          diff = a.aquarium.name.localeCompare(b.aquarium.name, undefined, {
            sensitivity: "base",
            numeric: true,
          });
          break;
        case "added": {
          const aTime = a.aquarium.createdAt ?? a.index;
          const bTime = b.aquarium.createdAt ?? b.index;
          diff = aTime - bTime;
          break;
        }
        case "lastLogged":
          diff = getLastLoggedTime(a.aquarium) - getLastLoggedTime(b.aquarium);
          break;
        case "readings":
          diff = a.aquarium.data.length - b.aquarium.data.length;
          break;
      }

      if (diff !== 0) return diff * multiplier;
      return (a.index - b.index) * multiplier;
    });

    return indexed.map((item) => item.aquarium);
  }, [aquariums, sortBy, sortDir]);

  const activeSortLabel =
    SORT_OPTIONS.find((o) => o.value === sortBy)?.label ?? "Added Date";
  const directionLabel = getDirectionLabel(sortBy, sortDir);

  return (
    <div className="min-h-screen bg-slate-50/50 p-4 md:p-8 font-sans text-slate-900">
      <div className="mx-auto max-w-7xl space-y-8">
        <header className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <div className="rounded-xl bg-blue-600 p-2.5 text-white shadow-lg shadow-blue-200">
              <Fish size={24} />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                My Aquariums
              </h1>
              <p className="text-sm font-medium text-slate-500">
                Select an aquarium to view details and log parameters
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1">
              <DropdownMenu>
                <DropdownMenuTrigger
                  className={cn(
                    buttonVariants({ variant: "outline" }),
                    "gap-2 bg-white text-slate-700"
                  )}
                >
                  <ArrowUpDown size={15} className="text-slate-400" />
                  <span>Sort: {activeSortLabel}</span>
                  <ChevronDown size={15} className="text-slate-400" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuRadioGroup
                    value={sortBy}
                    onValueChange={handleSortChange}
                  >
                    {SORT_OPTIONS.map((option) => (
                      <DropdownMenuRadioItem
                        key={option.value}
                        value={option.value}
                      >
                        {option.label}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>

              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
                title={`Sort order: ${directionLabel} (click to reverse)`}
                aria-label={`Sort order: ${directionLabel}`}
                className="bg-white text-slate-600"
              >
                {sortDir === "asc" ? <ArrowUp size={15} /> : <ArrowDown size={15} />}
              </Button>
            </div>

            <ImportDialog
              aquariums={aquariums}
              onImport={onImport}
              onImportToExisting={onImportToExisting}
              open={isAddOpen}
              onOpenChange={setIsAddOpen}
            />
            {authSlot}
          </div>
        </header>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {sortedAquariums.map((aquarium) => {
            const Icon = getAquariumIcon(aquarium.name);
            const colorClasses = getAquariumColor(aquarium.id);
            
            return (
              <Card 
                key={aquarium.id}
                className="group cursor-pointer overflow-hidden border-slate-200/60 shadow-sm transition-all hover:shadow-md hover:border-blue-200 bg-white"
                onClick={() => onSelect(aquarium.id)}
              >
                <CardHeader className="flex flex-row items-center justify-between space-y-0 p-6">
                  <CardTitle className="text-lg font-semibold text-slate-800 group-hover:text-blue-600 transition-colors">
                    {aquarium.name}
                  </CardTitle>
                  <div className={`rounded-full p-2.5 transition-all ${colorClasses}`}>
                    <Icon size={20} />
                  </div>
                </CardHeader>
              </Card>
            );
          })}
          
          <button
            type="button"
            className="flex h-full min-h-[120px] w-full items-center justify-center rounded-xl border-2 border-dashed border-slate-200 p-6 transition-all hover:border-blue-300 hover:bg-blue-50/30 group cursor-pointer"
            onClick={() => setIsAddOpen(true)}
          >
            <div className="text-center space-y-2">
              <PlusCircle className="mx-auto h-6 w-6 text-slate-300 group-hover:text-blue-400" />
              <p className="text-sm font-medium text-slate-400 group-hover:text-blue-500">Add New Aquarium</p>
            </div>
          </button>
        </div>

        <footer className="pt-8 border-t border-slate-200 text-center">
          <p className="text-xs font-mono text-slate-400 uppercase tracking-widest">
            &copy; 2026 AquaTrack System • Dashboard View • v{APP_VERSION}
          </p>
        </footer>
      </div>
    </div>
  );
}


