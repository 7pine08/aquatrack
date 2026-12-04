import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Plus,
  Upload,
  X,
  FileSpreadsheet,
  ClipboardPaste,
  Download,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Check,
} from "lucide-react";
import { Aquarium, WaterParameter } from "@/src/data";
import { cn } from "@/lib/utils";
import {
  ColumnMapping,
  DateOrder,
  ParsedSheetGrid,
  WATER_FIELD_META,
  WaterFieldKey,
  analyzeDateColumn,
  autoMapColumns,
  buildWaterParameters,
  createSampleCsvContent,
  detectHeaderRow,
  getColumnLabels,
  inferAquariumNameFromFilename,
  mergeWaterParameters,
  parseSheetFile,
  parseSheetText,
} from "@/src/lib/sheetImport";

type DestinationMode = "new" | "existing";
type SourceMode = "file" | "paste";
type ExistingImportMode = "append" | "replace";

export interface ImportDialogProps {
  onImport: (aquarium: Aquarium) => void;
  onImportToExisting?: (
    aquariumId: string,
    data: WaterParameter[],
    mode: ExistingImportMode,
    skipDuplicates: boolean
  ) => void;
  aquariums?: Aquarium[];
  defaultDestination?: DestinationMode;
  defaultTargetAquariumId?: string;
  triggerLabel?: string;
  triggerVariant?: "outline" | "default" | "secondary" | "ghost";
  triggerIcon?: "plus" | "upload";
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const EMPTY_MAPPING: ColumnMapping = {
  date: null,
  ph: null,
  ammonia: null,
  nitrite: null,
  nitrate: null,
  notes: null,
};

const PREVIEW_LIMIT = 8;

export function ImportDialog({
  onImport,
  onImportToExisting,
  aquariums = [],
  defaultDestination = "new",
  defaultTargetAquariumId,
  triggerLabel = "Add Aquarium",
  triggerVariant = "outline",
  triggerIcon = "plus",
  open: controlledOpen,
  onOpenChange,
}: ImportDialogProps) {
  const canImportToExisting = Boolean(onImportToExisting && aquariums.length > 0);
  const resolvedDefaultDest: DestinationMode =
    defaultDestination === "existing" && canImportToExisting ? "existing" : "new";

  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;

  // Destination state
  const [destination, setDestination] = useState<DestinationMode>(resolvedDefaultDest);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [targetAquariumId, setTargetAquariumId] = useState<string>(
    defaultTargetAquariumId || aquariums[0]?.id || ""
  );
  const [existingMode, setExistingMode] = useState<ExistingImportMode>("append");
  const [skipDuplicates, setSkipDuplicates] = useState(true);

  // Source state
  const [sourceMode, setSourceMode] = useState<SourceMode>("file");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [sourceError, setSourceError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Parsed grid & mapping state
  const [grid, setGrid] = useState<ParsedSheetGrid | null>(null);
  const [hasHeader, setHasHeader] = useState(true);
  const [mapping, setMapping] = useState<ColumnMapping>(EMPTY_MAPPING);
  const [dateOrder, setDateOrder] = useState<DateOrder>("MDY");
  const [showSkippedDetails, setShowSkippedDetails] = useState(false);

  // Sync target tank when prop changes while closed
  useEffect(() => {
    if (!open) {
      setDestination(resolvedDefaultDest);
      setTargetAquariumId(defaultTargetAquariumId || aquariums[0]?.id || "");
    }
  }, [open, resolvedDefaultDest, defaultTargetAquariumId, aquariums]);

  const resetState = () => {
    setDestination(resolvedDefaultDest);
    setName("");
    setDescription("");
    setTargetAquariumId(defaultTargetAquariumId || aquariums[0]?.id || "");
    setExistingMode("append");
    setSkipDuplicates(true);
    setSourceMode("file");
    setSelectedFile(null);
    setPastedText("");
    setIsDragging(false);
    setSourceError(null);
    setGrid(null);
    setHasHeader(true);
    setMapping(EMPTY_MAPPING);
    setDateOrder("MDY");
    setShowSkippedDetails(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const setOpen = (nextOpen: boolean) => {
    if (!isControlled) {
      setInternalOpen(nextOpen);
    }
    onOpenChange?.(nextOpen);
    if (!nextOpen) {
      resetState();
    }
  };

  const applyParsedGrid = (parsed: ParsedSheetGrid, suggestedTankName?: string) => {
    setShowSkippedDetails(false);
    if (parsed.rows.length === 0) {
      setGrid(null);
      setMapping(EMPTY_MAPPING);
      return;
    }

    const detectedHeader = detectHeaderRow(parsed.rows);
    const detectedMapping = autoMapColumns(parsed.rows, detectedHeader);
    const dateInfo = analyzeDateColumn(parsed.rows, detectedMapping.date, detectedHeader);

    setGrid(parsed);
    setHasHeader(detectedHeader);
    setMapping(detectedMapping);
    setDateOrder(dateInfo.suggestedOrder);

    if (suggestedTankName && !name.trim() && destination === "new") {
      setName(suggestedTankName);
    }
  };

  const loadFile = async (file: File) => {
    setSourceError(null);
    try {
      const parsed = await parseSheetFile(file);
      if (parsed.rows.length === 0) {
        setSelectedFile(file);
        setGrid(null);
        setSourceError("The selected file appears to be empty.");
        return;
      }
      setSelectedFile(file);
      applyParsedGrid(parsed, inferAquariumNameFromFilename(file.name));
    } catch {
      setSourceError("Could not read this file. Export your Google Sheet as CSV or TSV and try again.");
      setSelectedFile(null);
      setGrid(null);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    if (picked) {
      void loadFile(picked);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      setSourceMode("file");
      void loadFile(dropped);
    }
  };

  const handleClearFile = () => {
    setSelectedFile(null);
    setGrid(null);
    setSourceError(null);
    setMapping(EMPTY_MAPPING);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handlePasteChange = (value: string) => {
    setPastedText(value);
    setSourceError(null);
    if (!value.trim()) {
      setGrid(null);
      setMapping(EMPTY_MAPPING);
      return;
    }
    const parsed = parseSheetText(value, "Pasted Google Sheets data");
    applyParsedGrid(parsed);
  };

  const handlePasteFromClipboard = async () => {
    setSourceError(null);
    if (!navigator.clipboard?.readText) {
      setSourceError("Clipboard access is unavailable here. Click the box below and press Ctrl+V (or Cmd+V).");
      return;
    }
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setSourceError("Your clipboard is empty. Copy cells in Google Sheets first.");
        return;
      }
      handlePasteChange(text);
    } catch {
      setSourceError("Browser blocked clipboard read. Click inside the box below and press Ctrl+V (or Cmd+V).");
    }
  };

  const handleSwitchSourceMode = (nextMode: SourceMode) => {
    if (nextMode === sourceMode) return;
    setSourceMode(nextMode);
    setSourceError(null);

    if (nextMode === "file") {
      if (selectedFile) {
        void loadFile(selectedFile);
      } else {
        setGrid(null);
        setMapping(EMPTY_MAPPING);
      }
    } else {
      if (pastedText.trim()) {
        applyParsedGrid(parseSheetText(pastedText, "Pasted Google Sheets data"));
      } else {
        setGrid(null);
        setMapping(EMPTY_MAPPING);
      }
    }
  };

  const handleToggleHeader = (checked: boolean) => {
    setHasHeader(checked);
    if (grid) {
      const nextMapping = autoMapColumns(grid.rows, checked);
      setMapping(nextMapping);
      const dateInfo = analyzeDateColumn(grid.rows, nextMapping.date, checked);
      setDateOrder(dateInfo.suggestedOrder);
    }
  };

  const handleMappingChange = (field: WaterFieldKey, rawValue: string) => {
    const colIndex = rawValue === "" ? null : Number(rawValue);
    setMapping((prev) => {
      const next = { ...prev, [field]: colIndex };
      if (field === "date" && grid) {
        const dateInfo = analyzeDateColumn(grid.rows, colIndex, hasHeader);
        setDateOrder(dateInfo.suggestedOrder);
      }
      return next;
    });
  };

  const handleDownloadTemplate = () => {
    const csv = createSampleCsvContent();
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "aquatrack-template.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const columnLabels = useMemo(
    () => (grid ? getColumnLabels(grid.rows, hasHeader) : []),
    [grid, hasHeader]
  );

  const dateAnalysis = useMemo(
    () =>
      grid
        ? analyzeDateColumn(grid.rows, mapping.date, hasHeader)
        : { hasSlashOrDashNumeric: false, suggestedOrder: "MDY" as DateOrder },
    [grid, mapping.date, hasHeader]
  );

  const importResult = useMemo(() => {
    if (!grid || grid.rows.length === 0) {
      return { records: [] as WaterParameter[], skipped: [], dateRange: null };
    }
    return buildWaterParameters(grid.rows, {
      hasHeader,
      mapping,
      dateOrder,
    });
  }, [grid, hasHeader, mapping, dateOrder]);

  const targetAquarium = useMemo(
    () => aquariums.find((a) => a.id === targetAquariumId) ?? aquariums[0],
    [aquariums, targetAquariumId]
  );

  const mergePreview = useMemo(() => {
    if (destination !== "existing" || !targetAquarium) return null;
    return mergeWaterParameters(
      targetAquarium.data,
      importResult.records,
      existingMode,
      skipDuplicates
    );
  }, [destination, targetAquarium, importResult.records, existingMode, skipDuplicates]);

  const hasLoadedData = Boolean(grid && grid.rows.length > 0);
  const validCount = importResult.records.length;
  const skippedCount = importResult.skipped.length;

  const canSubmit = useMemo(() => {
    if (destination === "new") {
      if (!name.trim()) return false;
      if (hasLoadedData && validCount === 0) return false;
      return true;
    }

    if (!targetAquarium || !onImportToExisting) return false;
    if (!hasLoadedData || validCount === 0) return false;
    if (existingMode === "append" && mergePreview && mergePreview.addedCount === 0) {
      return false;
    }
    return true;
  }, [
    destination,
    name,
    hasLoadedData,
    validCount,
    targetAquarium,
    onImportToExisting,
    existingMode,
    mergePreview,
  ]);

  const submitLabel = useMemo(() => {
    if (destination === "new") {
      if (!hasLoadedData) return "Create Aquarium";
      return `Create & Import ${validCount} ${validCount === 1 ? "Log" : "Logs"}`;
    }

    if (existingMode === "replace") {
      return validCount > 0
        ? `Replace with ${validCount} ${validCount === 1 ? "Log" : "Logs"}`
        : "Replace Logs";
    }

    const toAdd = mergePreview?.addedCount ?? validCount;
    return toAdd > 0
      ? `Append ${toAdd} ${toAdd === 1 ? "Log" : "Logs"}`
      : "Append Logs";
  }, [destination, hasLoadedData, validCount, existingMode, mergePreview]);

  const handleSubmit = () => {
    if (!canSubmit) return;

    if (destination === "new") {
      onImport({
        id: crypto.randomUUID(),
        name: name.trim(),
        description: description.trim() || undefined,
        createdAt: Date.now(),
        data: hasLoadedData ? importResult.records : [],
      });
      setOpen(false);
      return;
    }

    if (targetAquarium && onImportToExisting) {
      onImportToExisting(
        targetAquarium.id,
        importResult.records,
        existingMode,
        skipDuplicates
      );
      setOpen(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant={triggerVariant}
            className="gap-2 whitespace-nowrap shrink-0 bg-white text-slate-700 hover:text-slate-900"
          />
        }
      >
        {triggerIcon === "upload" ? <Upload size={15} /> : <Plus size={16} />}
        {triggerLabel}
      </DialogTrigger>

      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col gap-0 p-0 overflow-hidden bg-white">
        <DialogHeader className="px-6 pt-5 pb-4 border-b border-slate-100 shrink-0">
          <DialogTitle className="text-lg font-semibold text-slate-900">
            {destination === "existing"
              ? "Import Water Logs from Google Sheets"
              : "Add Aquarium or Import Sheet"}
          </DialogTitle>
          <DialogDescription className="text-slate-500">
            Upload a CSV/TSV exported from Google Sheets or copy &amp; paste cells directly. Dates and columns map automatically to AquaTrack.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Destination selector */}
          {canImportToExisting && (
            <div className="flex items-center justify-between gap-4">
              <div className="inline-flex items-center rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setDestination("new")}
                  className={cn(
                    "px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap",
                    destination === "new"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  New Aquarium
                </button>
                <button
                  type="button"
                  onClick={() => setDestination("existing")}
                  className={cn(
                    "px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap",
                    destination === "existing"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  Existing Aquarium
                </button>
              </div>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-700 transition-colors whitespace-nowrap"
              >
                <Download size={13} />
                Download CSV template
              </button>
            </div>
          )}

          {/* Destination fields */}
          {destination === "new" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="aquarium-name" className="text-xs font-medium text-slate-700">
                  Aquarium Name <span className="text-rose-500">*</span>
                </Label>
                <Input
                  id="aquarium-name"
                  placeholder="e.g. 10 Gallon Planted"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="aquarium-description" className="text-xs font-medium text-slate-700">
                  Description (Optional)
                </Label>
                <Input
                  id="aquarium-description"
                  placeholder="e.g. Freshwater community tank"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="target-aquarium" className="text-xs font-medium text-slate-700">
                    Target Aquarium
                  </Label>
                  <div className="relative">
                    <select
                      id="target-aquarium"
                      value={targetAquarium?.id || ""}
                      onChange={(e) => setTargetAquariumId(e.target.value)}
                      className="h-8 w-full appearance-none rounded-lg border border-input bg-white pl-2.5 pr-8 text-sm text-slate-900 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 outline-none"
                    >
                      {aquariums.map((tank) => (
                        <option key={tank.id} value={tank.id}>
                          {tank.name} ({tank.data.length} {tank.data.length === 1 ? "log" : "logs"})
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      size={14}
                      className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-slate-700">Import Mode</Label>
                  <div className="inline-flex h-8 w-full items-center rounded-lg bg-slate-100 p-0.5">
                    <button
                      type="button"
                      onClick={() => setExistingMode("append")}
                      className={cn(
                        "flex-1 h-7 text-xs font-medium rounded-md transition-colors whitespace-nowrap",
                        existingMode === "append"
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      )}
                    >
                      Append &amp; Merge
                    </button>
                    <button
                      type="button"
                      onClick={() => setExistingMode("replace")}
                      className={cn(
                        "flex-1 h-7 text-xs font-medium rounded-md transition-colors whitespace-nowrap",
                        existingMode === "replace"
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      )}
                    >
                      Replace Existing
                    </button>
                  </div>
                </div>
              </div>

              {existingMode === "append" ? (
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={skipDuplicates}
                    onChange={(e) => setSkipDuplicates(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  Skip exact duplicate rows (safe for re-importing updated Google Sheets)
                </label>
              ) : (
                <p className="text-xs text-amber-700 flex items-center gap-1.5">
                  <AlertTriangle size={13} className="shrink-0" />
                  This will replace all {targetAquarium?.data.length ?? 0} existing logs in &ldquo;{targetAquarium?.name}&rdquo;.
                </p>
              )}
            </div>
          )}

          {/* Data source section */}
          <div className="space-y-3 pt-1 border-t border-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold text-slate-800">
                  Google Sheets Data {destination === "new" ? "(Optional)" : ""}
                </span>
                <div className="inline-flex items-center rounded-lg bg-slate-100 p-0.5">
                  <button
                    type="button"
                    onClick={() => handleSwitchSourceMode("file")}
                    className={cn(
                      "inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap",
                      sourceMode === "file"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    <FileSpreadsheet size={13} />
                    CSV / TSV File
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchSourceMode("paste")}
                    className={cn(
                      "inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap",
                      sourceMode === "paste"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    <ClipboardPaste size={13} />
                    Paste Cells
                  </button>
                </div>
              </div>

              {!canImportToExisting && (
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-700 transition-colors whitespace-nowrap"
                >
                  <Download size={13} />
                  Download CSV template
                </button>
              )}
            </div>

            {sourceMode === "file" ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={cn(
                  "rounded-lg border border-dashed p-4 transition-colors",
                  isDragging
                    ? "border-blue-400 bg-blue-50/60"
                    : selectedFile
                      ? "border-slate-200 bg-slate-50/70"
                      : "border-slate-300 bg-slate-50/30 hover:border-slate-400"
                )}
              >
                <input
                  ref={fileInputRef}
                  id="sheet-file-input"
                  type="file"
                  accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values"
                  onChange={handleFileChange}
                  className="sr-only"
                />

                {selectedFile ? (
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="rounded-md bg-blue-50 p-2 text-blue-600 shrink-0">
                        <FileSpreadsheet size={18} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {selectedFile.name}
                        </p>
                        <p className="text-xs text-slate-500 font-mono tabular-nums">
                          {(selectedFile.size / 1024).toFixed(1)} KB
                          {grid ? ` · ${grid.rows.length} raw rows · ${grid.delimiter === "\t" ? "TSV" : "CSV"}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => fileInputRef.current?.click()}
                        className="text-xs text-slate-600"
                      >
                        Replace
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={handleClearFile}
                        title="Remove file"
                        className="text-slate-400 hover:text-slate-600"
                      >
                        <X size={15} />
                      </Button>
                    </div>
                  </div>
                ) : (
                  <label
                    htmlFor="sheet-file-input"
                    className="flex flex-col items-center justify-center gap-1.5 py-3 text-center cursor-pointer"
                  >
                    <Upload size={18} className="text-slate-400" />
                    <p className="text-sm font-medium text-slate-700">
                      Drop a CSV or TSV file here, or{" "}
                      <span className="text-blue-600 underline underline-offset-2">
                        browse
                      </span>
                    </p>
                    <p className="text-xs text-slate-500">
                      In Google Sheets: File → Download → Comma Separated Values (.csv) or Tab Separated Values (.tsv)
                    </p>
                  </label>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-slate-500">
                    Select your rows in Google Sheets, press Ctrl/Cmd+C, then paste below.
                  </p>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handlePasteFromClipboard}
                      className="h-7 text-xs gap-1.5 bg-white"
                    >
                      <ClipboardPaste size={13} />
                      Paste Clipboard
                    </Button>
                    {pastedText && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handlePasteChange("")}
                        className="h-7 text-xs text-slate-500"
                      >
                        Clear
                      </Button>
                    )}
                  </div>
                </div>
                <textarea
                  rows={5}
                  value={pastedText}
                  onChange={(e) => handlePasteChange(e.target.value)}
                  placeholder={
                    "Date\tpH\tAmmonia\tNitrite\tNitrate\tNotes\n12/11/2024\t>8.4\t0\t0\t20 ppm\tMaster Test Kit"
                  }
                  className="w-full rounded-lg border border-input bg-slate-50/40 px-3 py-2 text-xs font-mono text-slate-800 placeholder:text-slate-400 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 outline-none resize-y"
                />
              </div>
            )}

            {sourceError && (
              <p className="text-xs text-rose-600 flex items-center gap-1.5">
                <AlertTriangle size={13} className="shrink-0" />
                {sourceError}
              </p>
            )}
          </div>

          {/* Column mapping & preview */}
          {hasLoadedData && grid && (
            <div className="space-y-4 pt-3 border-t border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-semibold text-slate-800">
                  Column Mapping
                </span>
                <div className="flex flex-wrap items-center gap-4">
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={hasHeader}
                      onChange={(e) => handleToggleHeader(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    First row has headers
                  </label>

                  {dateAnalysis.hasSlashOrDashNumeric && (
                    <div className="flex items-center gap-1.5 text-xs text-slate-600">
                      <span>Date order:</span>
                      <div className="inline-flex items-center rounded-md bg-slate-100 p-0.5">
                        <button
                          type="button"
                          onClick={() => setDateOrder("MDY")}
                          className={cn(
                            "px-2 py-0.5 text-[11px] font-mono rounded transition-colors",
                            dateOrder === "MDY"
                              ? "bg-white text-slate-900 shadow-xs"
                              : "text-slate-500 hover:text-slate-800"
                          )}
                        >
                          MM/DD
                        </button>
                        <button
                          type="button"
                          onClick={() => setDateOrder("DMY")}
                          className={cn(
                            "px-2 py-0.5 text-[11px] font-mono rounded transition-colors",
                            dateOrder === "DMY"
                              ? "bg-white text-slate-900 shadow-xs"
                              : "text-slate-500 hover:text-slate-800"
                          )}
                        >
                          DD/MM
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {WATER_FIELD_META.map((field) => {
                  const currentValue =
                    mapping[field.key] === null ? "" : String(mapping[field.key]);
                  const isMissingRequired = field.required && mapping[field.key] === null;

                  return (
                    <div key={field.key} className="space-y-1">
                      <label
                        htmlFor={`map-${field.key}`}
                        className="flex items-center justify-between text-xs font-medium text-slate-700"
                      >
                        <span>
                          {field.label}
                          {field.required && <span className="text-rose-500 ml-0.5">*</span>}
                        </span>
                        {mapping[field.key] !== null && (
                          <Check size={12} className="text-emerald-600" />
                        )}
                      </label>
                      <div className="relative">
                        <select
                          id={`map-${field.key}`}
                          value={currentValue}
                          onChange={(e) =>
                            handleMappingChange(field.key, e.target.value)
                          }
                          className={cn(
                            "h-8 w-full appearance-none rounded-md border bg-white pl-2.5 pr-7 text-xs text-slate-800 outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
                            isMissingRequired
                              ? "border-rose-300 bg-rose-50/40"
                              : "border-slate-200"
                          )}
                        >
                          <option value="">— Not mapped —</option>
                          {columnLabels.map((label, idx) => (
                            <option key={idx} value={String(idx)}>
                              {label}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          size={13}
                          className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Preview summary */}
              <div className="space-y-2.5 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2 text-slate-600 font-mono tabular-nums">
                    <span
                      className={cn(
                        "font-sans font-semibold",
                        validCount > 0 ? "text-emerald-700" : "text-rose-600"
                      )}
                    >
                      {validCount} {validCount === 1 ? "reading" : "readings"} ready
                    </span>
                    {importResult.dateRange && (
                      <>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span>
                          {importResult.dateRange.start} to {importResult.dateRange.end}
                        </span>
                      </>
                    )}
                    {destination === "existing" &&
                      existingMode === "append" &&
                      mergePreview &&
                      validCount > 0 && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="font-sans text-blue-700 font-medium">
                            {mergePreview.addedCount} new
                            {mergePreview.duplicateCount > 0
                              ? ` (${mergePreview.duplicateCount} duplicate${mergePreview.duplicateCount === 1 ? "" : "s"} skipped)`
                              : ""}
                          </span>
                        </>
                      )}
                  </div>

                  {skippedCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowSkippedDetails((s) => !s)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:text-amber-800"
                    >
                      <AlertTriangle size={12} />
                      {skippedCount} {skippedCount === 1 ? "row" : "rows"} skipped
                      {showSkippedDetails ? (
                        <ChevronUp size={12} />
                      ) : (
                        <ChevronDown size={12} />
                      )}
                    </button>
                  )}
                </div>

                {showSkippedDetails && skippedCount > 0 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50/50 px-3 py-2 text-xs text-amber-900 space-y-1 max-h-28 overflow-y-auto">
                    {importResult.skipped.slice(0, 15).map((item) => (
                      <div key={item.rowNumber} className="font-mono tabular-nums">
                        Row {item.rowNumber}: {item.reason}
                      </div>
                    ))}
                    {importResult.skipped.length > 15 && (
                      <div className="text-amber-700">
                        …and {importResult.skipped.length - 15} more skipped rows.
                      </div>
                    )}
                  </div>
                )}

                {mapping.date === null ? (
                  <div className="rounded-lg border border-rose-200 bg-rose-50/60 px-3 py-2.5 text-xs text-rose-700 flex items-center gap-2">
                    <AlertTriangle size={14} className="shrink-0" />
                    Select which column contains your reading dates to preview and import.
                  </div>
                ) : validCount === 0 ? (
                  <div className="rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-2.5 text-xs text-amber-800 flex items-center gap-2">
                    <AlertTriangle size={14} className="shrink-0" />
                    No rows had recognizable dates. Check the Date column mapping or toggle &ldquo;First row has headers&rdquo;.
                  </div>
                ) : (
                  <div className="rounded-lg border border-slate-200 overflow-hidden">
                    <div className="overflow-x-auto max-h-48">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-500">
                            <th className="py-2 px-2.5 whitespace-nowrap">Date</th>
                            <th className="py-2 px-2.5 whitespace-nowrap">pH</th>
                            <th className="py-2 px-2.5 whitespace-nowrap">Ammonia</th>
                            <th className="py-2 px-2.5 whitespace-nowrap">Nitrite</th>
                            <th className="py-2 px-2.5 whitespace-nowrap">Nitrate</th>
                            <th className="py-2 px-2.5 whitespace-nowrap">Notes</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs">
                          {importResult.records.slice(0, PREVIEW_LIMIT).map((row, idx) => (
                            <tr key={`${row.date}-${idx}`} className="hover:bg-slate-50/60">
                              <td className="py-1.5 px-2.5 font-mono tabular-nums text-slate-900 whitespace-nowrap">
                                {row.date}
                              </td>
                              <td className="py-1.5 px-2.5 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                                {row.ph || "—"}
                              </td>
                              <td className="py-1.5 px-2.5 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                                {row.ammonia || "—"}
                              </td>
                              <td className="py-1.5 px-2.5 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                                {row.nitrite || "—"}
                              </td>
                              <td className="py-1.5 px-2.5 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                                {row.nitrate || "—"}
                              </td>
                              <td className="py-1.5 px-2.5 text-slate-500 max-w-[180px] truncate" title={row.notes}>
                                {row.notes || "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {validCount > PREVIEW_LIMIT && (
                      <div className="border-t border-slate-100 bg-slate-50/70 px-3 py-1.5 text-[11px] text-slate-500 font-mono tabular-nums">
                        Showing {PREVIEW_LIMIT} of {validCount} normalized rows (sorted oldest to newest)
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="mx-0 mb-0 px-6 py-3.5 border-t border-slate-100 bg-slate-50/70 shrink-0 flex items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen(false)}
            className="bg-white"
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="gap-2 bg-blue-600 hover:bg-blue-700 text-white"
          >
            {hasLoadedData || destination === "existing" ? (
              <Upload size={15} />
            ) : (
              <Plus size={15} />
            )}
            {submitLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
