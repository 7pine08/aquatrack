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
import { useState } from "react";
import { format, parseISO } from "date-fns";
import { WaterParameter } from "@/src/data";
import { Trash2 } from "lucide-react";
import { ConfirmDeleteDialog } from "./ConfirmDeleteDialog";

interface WaterTableProps {
  data: WaterParameter[];
  onDeleteRow: (index: number) => void;
}

export function WaterTable({ data, onDeleteRow }: WaterTableProps) {
  const [deleteIndex, setDeleteIndex] = useState<number | null>(null);

  // We need to reverse the data for display, but keep track of the original index
  const displayData = [...data].map((row, originalIndex) => ({ ...row, originalIndex })).reverse();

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
                <TableHead className="w-[120px] font-mono text-[10px] uppercase tracking-wider text-slate-500">Date</TableHead>
                <TableHead className="font-mono text-[10px] uppercase tracking-wider text-slate-500">pH</TableHead>
                <TableHead className="font-mono text-[10px] uppercase tracking-wider text-slate-500">Ammonia</TableHead>
                <TableHead className="font-mono text-[10px] uppercase tracking-wider text-slate-500">Nitrite</TableHead>
                <TableHead className="font-mono text-[10px] uppercase tracking-wider text-slate-500">Nitrate</TableHead>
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
                    {format(parseISO(row.date), "MMM d, yyyy")}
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

