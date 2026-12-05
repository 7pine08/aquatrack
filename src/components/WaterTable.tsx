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
import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { format, parseISO } from "date-fns";
import { WaterParameter, parseValue } from "@/src/data";
import { ArrowDown, ArrowUp, ArrowUpDown, Check, Pencil, Trash2, X } from "lucide-react";
import { Input } from "@/components/ui/input";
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
  onEditRow?: (index: number, updated: WaterParameter) => void;
  onDeleteRow: (index: number) => void;
}

export function WaterTable({ data, onEditRow, onDeleteRow }: WaterTableProps) {
  const [deleteIndex, setDeleteIndex] = useState<number | null>(null);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<WaterParameter | null>(null);
  const [sortColumn, setSortColumn] = useState<SortColumn>("date");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");

  // Clear inline edit state if the underlying dataset changes (e.g., switching aquariums or deleting/adding rows)
  useEffect(() => {
    setEditingIndex(null);
    setEditDraft(null);
  }, [data]);

  const handleSort = (column: SortColumn) => {
    if (sortColumn === column) {
      setSortDirection((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setSortColumn(column);
      setSortDirection("desc");
    }
  };

  // Preserve originalIndex so row edits and deletions always target the right entry regardless of sort order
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

  const handleStartEdit = (originalIndex: number, row: WaterParameter) => {
    setEditingIndex(originalIndex);
    setEditDraft({
      date: row.date,
      ph: row.ph,
      ammonia: row.ammonia,
      nitrite: row.nitrite,
      nitrate: row.nitrate,
      notes: row.notes,
    });
  };

  const handleCancelEdit = () => {
    setEditingIndex(null);
    setEditDraft(null);
  };

  const handleSaveEdit = () => {
    if (editingIndex === null || !editDraft || !onEditRow) return;
    const trimmedDate = editDraft.date.trim();
    if (!trimmedDate) return;

    const updatedEntry: WaterParameter = {
      date: trimmedDate,
      ph: editDraft.ph.trim(),
      ammonia: editDraft.ammonia.trim(),
      nitrite: editDraft.nitrite.trim(),
      nitrate: editDraft.nitrate.trim(),
      notes: editDraft.notes.trim(),
    };

    onEditRow(editingIndex, updatedEntry);
    setEditingIndex(null);
    setEditDraft(null);
  };

  const handleEditKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSaveEdit();
    } else if (e.key === "Escape") {
      e.preventDefault();
      handleCancelEdit();
    }
  };

  const handleDelete = () => {
    if (deleteIndex !== null) {
      onDeleteRow(deleteIndex);
      setDeleteIndex(null);
      setEditingIndex(null);
      setEditDraft(null);
    }
  };

  const isDateEmpty = !editDraft?.date.trim();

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
                <TableHead className="w-[84px]"></TableHead>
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
                displayData.map((row) => {
                  const isEditing = editingIndex === row.originalIndex && editDraft !== null;

                  if (isEditing) {
                    return (
                      <TableRow
                        key={`${row.date}-${row.originalIndex}`}
                        className="bg-blue-50/40 hover:bg-blue-50/40 transition-colors"
                      >
                        <TableCell>
                          <Input
                            type="date"
                            aria-label="Date"
                            value={editDraft.date}
                            onChange={(e) =>
                              setEditDraft((prev) => (prev ? { ...prev, date: e.target.value } : prev))
                            }
                            onKeyDown={handleEditKeyDown}
                            className="h-7 min-w-[132px] bg-white border-slate-200 px-2 text-xs font-mono"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="text"
                            aria-label="pH"
                            placeholder="pH"
                            value={editDraft.ph}
                            onChange={(e) =>
                              setEditDraft((prev) => (prev ? { ...prev, ph: e.target.value } : prev))
                            }
                            onKeyDown={handleEditKeyDown}
                            className="h-7 min-w-[72px] bg-white border-slate-200 px-2 text-xs"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="text"
                            aria-label="Ammonia"
                            placeholder="Ammonia"
                            value={editDraft.ammonia}
                            onChange={(e) =>
                              setEditDraft((prev) => (prev ? { ...prev, ammonia: e.target.value } : prev))
                            }
                            onKeyDown={handleEditKeyDown}
                            className="h-7 min-w-[72px] bg-white border-slate-200 px-2 text-xs"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="text"
                            aria-label="Nitrite"
                            placeholder="Nitrite"
                            value={editDraft.nitrite}
                            onChange={(e) =>
                              setEditDraft((prev) => (prev ? { ...prev, nitrite: e.target.value } : prev))
                            }
                            onKeyDown={handleEditKeyDown}
                            className="h-7 min-w-[72px] bg-white border-slate-200 px-2 text-xs"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="text"
                            aria-label="Nitrate"
                            placeholder="Nitrate"
                            value={editDraft.nitrate}
                            onChange={(e) =>
                              setEditDraft((prev) => (prev ? { ...prev, nitrate: e.target.value } : prev))
                            }
                            onKeyDown={handleEditKeyDown}
                            className="h-7 min-w-[80px] bg-white border-slate-200 px-2 text-xs"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="text"
                            aria-label="Notes"
                            placeholder="Notes"
                            value={editDraft.notes}
                            onChange={(e) =>
                              setEditDraft((prev) => (prev ? { ...prev, notes: e.target.value } : prev))
                            }
                            onKeyDown={handleEditKeyDown}
                            className="h-7 min-w-[160px] bg-white border-slate-200 px-2 text-xs"
                          />
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              onClick={handleSaveEdit}
                              disabled={isDateEmpty}
                              aria-label="Save changes"
                              title="Save changes"
                              className="text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 disabled:text-slate-300 transition-all"
                            >
                              <Check size={14} />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              onClick={handleCancelEdit}
                              aria-label="Cancel editing"
                              title="Cancel editing"
                              className="text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-all"
                            >
                              <X size={14} />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  }

                  return (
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
                        <div className="flex items-center justify-end gap-1">
                          {onEditRow && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              onClick={() => handleStartEdit(row.originalIndex, row)}
                              aria-label="Edit entry"
                              title="Edit entry"
                              className="text-slate-300 hover:text-blue-600 hover:bg-blue-50 transition-all"
                            >
                              <Pencil size={14} />
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            onClick={() => setDeleteIndex(row.originalIndex)}
                            aria-label="Delete entry"
                            title="Delete entry"
                            className="text-slate-300 hover:text-rose-600 hover:bg-rose-50 transition-all"
                          >
                            <Trash2 size={14} />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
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
