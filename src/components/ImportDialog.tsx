import React, { useState } from "react";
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
import { Plus, Upload, X } from "lucide-react";
import Papa from "papaparse";
import { Aquarium } from "@/src/data";

interface ImportDialogProps {
  onImport: (aquarium: Aquarium) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function ImportDialog({ onImport, open: controlledOpen, onOpenChange }: ImportDialogProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [internalOpen, setInternalOpen] = useState(false);

  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;

  const setOpen = (nextOpen: boolean) => {
    if (!isControlled) {
      setInternalOpen(nextOpen);
    }
    onOpenChange?.(nextOpen);
    if (!nextOpen) {
      setName("");
      setDescription("");
      setFile(null);
      setFileInputKey((k) => k + 1);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    } else {
      setFile(null);
    }
  };

  const handleClearFile = () => {
    setFile(null);
    setFileInputKey((k) => k + 1);
  };

  const handleCreate = () => {
    const trimmedName = name.trim();
    const trimmedDescription = description.trim();
    if (!trimmedName) return;

    if (!file) {
      onImport({
        id: crypto.randomUUID(),
        name: trimmedName,
        description: trimmedDescription || undefined,
        createdAt: Date.now(),
        data: [],
      });
      setOpen(false);
      return;
    }

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const data = results.data.map((row: any) => ({
          date: row.Date || row.date || "",
          ph: row.PH || row.ph || "",
          ammonia: row.Ammonia || row.ammonia || "",
          nitrite: row.Nitrite || row.nitrite || "",
          nitrate: row.Nitrate || row.nitrate || "",
          notes: row.Notes || row.notes || "",
        }));

        // Basic date normalization (assuming MM/DD/YY or YYYY-MM-DD)
        const normalizedData = data.map((d) => {
          if (d.date.includes("/")) {
            const [m, day, y] = d.date.split("/");
            const year = y.length === 2 ? `20${y}` : y;
            return { ...d, date: `${year}-${m.padStart(2, "0")}-${day.padStart(2, "0")}` };
          }
          return d;
        });

        onImport({
          id: crypto.randomUUID(),
          name: trimmedName,
          description: trimmedDescription || undefined,
          createdAt: Date.now(),
          data: normalizedData,
        });

        setOpen(false);
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" className="gap-2" />}>
        <Plus size={16} />
        Add Aquarium
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Add New Aquarium</DialogTitle>
          <DialogDescription>
            Create a new aquarium to track water parameters. You can also optionally import historical readings from a CSV file.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="name">Aquarium Name</Label>
            <Input
              id="name"
              placeholder="e.g. 10 Gallon Reef"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="description">Description (Optional)</Label>
            <Input
              id="description"
              placeholder="e.g. Saltwater reef tank with soft corals"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="csv">CSV File (Optional)</Label>
            <div className="flex items-center gap-2">
              <Input
                key={fileInputKey}
                id="csv"
                type="file"
                accept=".csv"
                onChange={handleFileChange}
                className="cursor-pointer"
              />
              {file && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={handleClearFile}
                  title="Remove selected file"
                  className="shrink-0 text-slate-400 hover:text-slate-600"
                >
                  <X size={16} />
                </Button>
              )}
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button onClick={handleCreate} disabled={!name.trim()} className="gap-2">
            {file ? <Upload size={16} /> : <Plus size={16} />}
            {file ? "Create & Import Data" : "Create Aquarium"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

