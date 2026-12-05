import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { WaterParameter, parseValue } from "@/src/data";
import { ArrowDown, ArrowUp, ArrowUpDown, Trash2 } from "lucide-react";
import { ConfirmDeleteDialog } from "./ConfirmDeleteDialog";
import { cn } from "@/lib/utils";

type SortColumn = "date" | "ph" | "ammonia" | "nitrite" | "nitrate";
type SortDirection = "asc" | "desc";

const SORTABLE_COLUMNS: {
  key: SortColumn;
  label: string;
  className?: string;
}[] = [
  { key: "date", label: "Date", className: "w-[140px]" },
  { key: "ph", label: "pH" },
  { key: "ammonia", label: "Ammonia" },
  { key: "nitrite", label: "Nitrite" },
  { key: "nitrate", label: "Nitrate" },
];

function getNumericSortValue(row: WaterParameter, column: Exclude<SortColumn, "date">): number | null {
  return parseValue(row[column], column === "ph" ? "midpoint" : "upper");
}

function formatTableDate(dateStr: string): string {
  try {
    return format(parseISO(dateStr), "MMM d, yyyy");
  } catch {
    return dateStr;
  }
}

interface WaterTableProps {
  data: WaterParameter[];
  onDeleteRow: (index: number) => void;
}

export function WaterTable({ data, onDeleteRow }: WaterTableProps) {
  const [deleteIndex, setDeleteIndex] = useState<number | null>(null);
  const [sortColumn, setSortColumn] = useState<SortColumn>("date");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");

  const handleSort = (column: SortColumn) => {
    if (sortColumn === column) {
      setSortDirection((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setSortColumn(column);
      setSortDirection("desc");
    }
  };

  // Preserve originalIndex so row deletion always targets the right entry regardless of sort order
  const displayData = useMemo(() => {
    const indexed = data.map((row, originalIndex) => ({ ...row, originalIndex }));
    const multiplier = sortDirection === "asc" ? 1 : -1;

    return indexed.sort((a, b) => {
      if (sortColumn === "date") {
        const dateCmp = a.date.localeCompare(b.date);
        if (dateCmp !== 0) return dateCmp * multiplier;
        return (a.originalIndex - b.originalIndex) * multiplier;
      }

      const aVal = getNumericSortValue(a, sortColumn);
      const bVal = getNumericSortValue(b, sortColumn);

      // Always keep empty / N/A entries at the bottom regardless of sort direction
      if (aVal === null && bVal === null) {
        const dateCmp = b.date.localeCompare(a.date);
        return dateCmp !== 0 ? dateCmp : b.originalIndex - a.originalIndex;
      }
      if (aVal === null) return 1;
      if (bVal === null) return -1;

      if (aVal !== bVal) {
        return (aVal - bVal) * multiplier;
      }

      // Tie-break equal parameter readings by newest date first
      const dateCmp = b.date.localeCompare(a.date);
      return dateCmp !== 0 ? dateCmp : b.originalIndex - a.originalIndex;
    });
  }, [data, sortColumn, sortDirection]);

  const handleDelete = () => {
    if (deleteIndex !== null) {
      onDeleteRow(deleteIndex);
      setDeleteIndex(null);
    }
  };

  return (
    <Card className="border-slate-200/60 shadow-sm">
      <CardHeader>
        <CardTitle className="text-lg font-semibold text-slate-800">Historical Logs</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="h-[500px]">
          <Table>
            <TableHeader className="bg-slate-50/50 sticky top-0 z-10">
              <TableRow>
                {SORTABLE_COLUMNS.map(({ key, label, className }) => {
                  const isActive = sortColumn === key;
                  const ariaSort = isActive
                    ? sortDirection === "asc"
                      ? "ascending"
                      : "descending"
                    : "none";

                  return (
                    <TableHead
                      key={key}
                      aria-sort={ariaSort}
                      className={cn(
                        "font-mono text-[10px] uppercase tracking-wider text-slate-500",
                        className
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => handleSort(key)}
                        className={cn(
                          "inline-flex items-center gap-1.5 uppercase tracking-wider transition-colors hover:text-slate-900 focus:outline-none cursor-pointer",
                          isActive && "text-slate-900 font-semibold"
                        )}
                      >
                        <span>{label}</span>
                        {isActive ? (
                          sortDirection === "asc" ? (
                            <ArrowUp size={12} className="text-blue-600" />
                          ) : (
                            <ArrowDown size={12} className="text-blue-600" />
                          )
                        ) : (
                          <ArrowUpDown size={12} className="text-slate-300" />
                        )}
                      </button>
                    </TableHead>
                  );
                })}
                <TableHead className="font-mono text-[10px] uppercase tracking-wider text-slate-500">Notes</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {displayData.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center text-sm text-slate-400">
                    No historical readings yet. Log your first reading above to get started.
                  </TableCell>
                </TableRow>
              ) : (
                displayData.map((row) => (
                <TableRow key={`${row.date}-${row.originalIndex}`} className="hover:bg-slate-50/50 transition-colors group">
                  <TableCell className="font-medium text-slate-700">
                    {formatTableDate(row.date)}
                  </TableCell>
                  <TableCell className="text-slate-600">{row.ph || "—"}</TableCell>
                  <TableCell className="text-slate-600">{row.ammonia || "—"}</TableCell>
                  <TableCell className="text-slate-600">{row.nitrite || "—"}</TableCell>
                  <TableCell className="text-slate-600">{row.nitrate || "—"}</TableCell>
                  <TableCell className="text-slate-500 text-xs italic max-w-[200px] truncate">
                    {row.notes ? (
                      <Tooltip>
                        <TooltipTrigger render={<span className="cursor-help truncate block" />}>
                          {row.notes}
                        </TooltipTrigger>
                        <TooltipContent side="top" className="max-w-[300px] break-words bg-slate-900 text-white border-slate-800 shadow-xl p-3">
                          <p className="text-xs leading-relaxed">{row.notes}</p>
                        </TooltipContent>
                      </Tooltip>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => setDeleteIndex(row.originalIndex)}
                      className="text-slate-300 hover:text-rose-600 hover:bg-rose-50 transition-all"
                    >
                      <Trash2 size={14} />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
              )}
            </TableBody>
          </Table>
        </ScrollArea>
      </CardContent>

      <ConfirmDeleteDialog
        open={deleteIndex !== null}
        onOpenChange={(open) => !open && setDeleteIndex(null)}
        onConfirm={handleDelete}
        title="Delete Log Entry?"
        description="This will permanently delete this specific water parameter reading. This action cannot be undone."
      />
    </Card>
  );
}

