import { useState, useEffect } from "react";
import { onAuthStateChanged, signInWithPopup, signOut, User } from "firebase/auth";
import { auth, googleProvider } from "./lib/firebase";
import {
  initializeUserAquariums,
  saveAquarium,
  removeAquarium,
} from "./lib/firestore";
import { APP_VERSION, INITIAL_DATA, Aquarium, getChartData, WaterParameter, getAquariumIcon, getAquariumColor } from "./data";
import { ParameterCard } from "./components/ParameterCard";
import { ParameterChart } from "./components/ParameterChart";
import { WaterTable } from "./components/WaterTable";
import { ImportDialog } from "./components/ImportDialog";
import { RenameDialog } from "./components/RenameDialog";
import { Dashboard } from "./components/Dashboard";
import { ConfirmDeleteDialog } from "./components/ConfirmDeleteDialog";
import { mergeWaterParameters } from "./lib/sheetImport";
import { AuthButton } from "./components/AuthButton";
import { ChevronDown, Pencil, Trash2, Save, PlusCircle, ArrowLeft, Fish } from "lucide-react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TooltipProvider } from "@/components/ui/tooltip";
import { format } from "date-fns";

const STORAGE_KEY = "aquatrack_data";

const EMPTY_READING: WaterParameter = {
  date: format(new Date(), "yyyy-MM-dd"),
  ph: "",
  ammonia: "",
  nitrite: "",
  nitrate: "",
  notes: "",
};

function loadGuestAquariums(): Aquarium[] {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    return JSON.parse(saved);
  }
  return [
    {
      id: "default",
      name: "5 gallon (Guppies)",
      createdAt: Date.now(),
      data: INITIAL_DATA,
    },
  ];
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [aquariums, setAquariums] = useState<Aquarium[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [view, setView] = useState<"dashboard" | "aquarium">("dashboard");
  const [isRenameOpen, setIsRenameOpen] = useState(false);
  const [isDeleteTankOpen, setIsDeleteTankOpen] = useState(false);
  const [draft, setDraft] = useState<WaterParameter>(EMPTY_READING);

  // Subscribe to Firebase Auth and load either Firestore or local guest tanks
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthLoading(false);
      setDataLoading(true);
      setSyncError(null);

      try {
        if (firebaseUser) {
          const cloudTanks = await initializeUserAquariums(firebaseUser.uid);
          setAquariums(cloudTanks);
          setActiveId((prev) =>
            prev && cloudTanks.some((t) => t.id === prev)
              ? prev
              : cloudTanks[0]?.id ?? null
          );
        } else {
          const guestTanks = loadGuestAquariums();
          setAquariums(guestTanks);
          setActiveId((prev) =>
            prev && guestTanks.some((t) => t.id === prev)
              ? prev
              : guestTanks[0]?.id ?? null
          );
        }
      } catch (err) {
        console.error("Failed to load aquariums:", err);
        setSyncError("Could not sync with cloud storage. Showing local data.");
        const fallback = loadGuestAquariums();
        setAquariums(fallback);
        setActiveId(fallback[0]?.id ?? null);
      } finally {
        setDataLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  // Persist guest changes to localStorage only when signed out
  useEffect(() => {
    if (!authLoading && !dataLoading && !user && aquariums.length > 0) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(aquariums));
    }
  }, [aquariums, authLoading, dataLoading, user]);

  const handleSignIn = async () => {
    setSyncError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code !== "auth/popup-closed-by-user") {
        console.error("Sign-in error:", err);
        setSyncError("Google sign-in failed. Check authorized domains or popup settings.");
      }
    }
  };

  const handleSignOut = async () => {
    setSyncError(null);
    try {
      await signOut(auth);
      setView("dashboard");
    } catch (err) {
      console.error("Sign-out error:", err);
    }
  };

  const persistTank = async (tank: Aquarium) => {
    if (!user) return;
    try {
      setSyncError(null);
      await saveAquarium(user.uid, tank);
    } catch (err) {
      console.error("Failed to save aquarium:", err);
      setSyncError("Failed to save changes to Firestore.");
    }
  };

  const activeAquarium = aquariums.find((a) => a.id === activeId);
  const chartData = activeAquarium ? getChartData(activeAquarium.data) : [];
  const ActiveIcon = activeAquarium ? getAquariumIcon(activeAquarium.name) : Fish;
  const activeColorClasses = activeAquarium ? getAquariumColor(activeAquarium.id) : "bg-blue-600 text-white";

  const handleImport = (newAquarium: Aquarium) => {
    const tankWithTimestamp: Aquarium = {
      ...newAquarium,
      createdAt: newAquarium.createdAt ?? Date.now(),
    };
    setAquariums((prev) => [...prev, tankWithTimestamp]);
    setActiveId(tankWithTimestamp.id);
    setIsDeleteTankOpen(false);
    setIsRenameOpen(false);
    setView("aquarium");
    void persistTank(tankWithTimestamp);
  };

  const handleImportToExisting = (
    aquariumId: string,
    incomingData: WaterParameter[],
    mode: "append" | "replace",
    skipDuplicates: boolean
  ) => {
    let updatedTank: Aquarium | null = null;
    setAquariums((prev) =>
      prev.map((tank) => {
        if (tank.id !== aquariumId) return tank;
        const merged = mergeWaterParameters(
          tank.data,
          incomingData,
          mode,
          skipDuplicates
        );
        updatedTank = { ...tank, data: merged.data };
        return updatedTank;
      })
    );
    setActiveId(aquariumId);
    setIsDeleteTankOpen(false);
    setIsRenameOpen(false);
    setView("aquarium");
    if (updatedTank) {
      void persistTank(updatedTank);
    }
  };

  const handleRename = (newName: string, newDescription: string) => {
    if (!activeId) return;
    let updatedTank: Aquarium | null = null;
    setAquariums((prev) =>
      prev.map((a) => {
        if (a.id === activeId) {
          updatedTank = { ...a, name: newName, description: newDescription };
          return updatedTank;
        }
        return a;
      })
    );
    if (updatedTank) {
      void persistTank(updatedTank);
    }
  };

  const handleDelete = async () => {
    if (!activeId || aquariums.length <= 1) return;
    const deletedId = activeId;
    const remaining = aquariums.filter((a) => a.id !== deletedId);
    setIsDeleteTankOpen(false);
    setIsRenameOpen(false);
    setAquariums(remaining);
    setActiveId(remaining[0].id);
    setView("dashboard");

    if (user) {
      try {
        setSyncError(null);
        await removeAquarium(user.uid, deletedId);
      } catch (err) {
        console.error("Failed to delete aquarium:", err);
        setSyncError("Failed to delete aquarium from Firestore.");
      }
    }
  };

  const handleSaveReading = () => {
    if (!activeId) return;
    let updatedTank: Aquarium | null = null;
    setAquariums((prev) =>
      prev.map((a) => {
        if (a.id === activeId) {
          const newData = [...a.data, { ...draft }];
          newData.sort((x, y) => new Date(x.date).getTime() - new Date(y.date).getTime());
          updatedTank = { ...a, data: newData };
          return updatedTank;
        }
        return a;
      })
    );
    setDraft({ ...EMPTY_READING, date: format(new Date(), "yyyy-MM-dd") });
    if (updatedTank) {
      void persistTank(updatedTank);
    }
  };

  const handleEditRow = (index: number, updated: WaterParameter) => {
    if (!activeAquarium) return;
    if (index < 0 || index >= activeAquarium.data.length) return;
    const newData = activeAquarium.data.map((entry, i) =>
      i === index ? { ...updated } : entry
    );
    newData.sort((x, y) => new Date(x.date).getTime() - new Date(y.date).getTime());
    const updatedTank: Aquarium = { ...activeAquarium, data: newData };
    setAquariums((prev) =>
      prev.map((a) => (a.id === activeAquarium.id ? updatedTank : a))
    );
    void persistTank(updatedTank);
  };

  const handleDeleteRow = (index: number) => {
    if (!activeId) return;
    let updatedTank: Aquarium | null = null;
    setAquariums((prev) =>
      prev.map((a) => {
        if (a.id === activeId) {
          updatedTank = { ...a, data: a.data.filter((_, i) => i !== index) };
          return updatedTank;
        }
        return a;
      })
    );
    if (updatedTank) {
      void persistTank(updatedTank);
    }
  };

  const getStatus = (param: string, value: string) => {
    if (!value || value === "N/A") return "neutral";
    const num = parseFloat(value.replace(/[^\d.]/g, ""));
    if (isNaN(num)) return "neutral";

    switch (param) {
      case "ammonia":
      case "nitrite":
        return num === 0 ? "ideal" : num < 0.5 ? "warning" : "danger";
      case "nitrate":
        return num < 20 ? "ideal" : num < 40 ? "warning" : "danger";
      case "ph":
        return num >= 7.0 && num <= 8.4 ? "ideal" : "warning";
      default:
        return "neutral";
    }
  };

  const authControl = (
    <AuthButton
      user={user}
      loading={authLoading}
      onSignIn={handleSignIn}
      onSignOut={handleSignOut}
    />
  );

  if (dataLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <div className="text-center space-y-4">
          <Fish className="mx-auto h-12 w-12 text-blue-500 animate-pulse" />
          <p className="text-slate-500 font-medium">Loading your aquariums...</p>
        </div>
      </div>
    );
  }

  if (view === "dashboard") {
    return (
      <>
        {syncError && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-xs font-medium text-amber-800">
            {syncError}
          </div>
        )}
        <Dashboard
          aquariums={aquariums}
          onSelect={(id) => {
            setActiveId(id);
            setIsDeleteTankOpen(false);
            setIsRenameOpen(false);
            setView("aquarium");
          }}
          onImport={handleImport}
          onImportToExisting={handleImportToExisting}
          authSlot={authControl}
        />
      </>
    );
  }

  if (!activeAquarium) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <div className="text-center space-y-4">
          <Fish className="mx-auto h-12 w-12 text-blue-500 animate-pulse" />
          <p className="text-slate-500 font-medium">Loading your aquariums...</p>
        </div>
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-slate-50/50 p-4 md:p-8 font-sans text-slate-900">
      <div className="mx-auto max-w-7xl space-y-8">
        {syncError && (
          <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs font-medium text-amber-800">
            {syncError}
          </div>
        )}

        {/* Header */}
        <header className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={() => setView("dashboard")}
              className="rounded-full hover:bg-slate-100"
            >
              <ArrowLeft size={20} className="text-slate-500" />
            </Button>
            <div className={cn("rounded-xl p-2.5 shadow-lg shadow-blue-200/20", activeColorClasses.includes("bg-") ? activeColorClasses : "bg-blue-600 text-white")}>
              <ActiveIcon size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <DropdownMenu>
                  <DropdownMenuTrigger className={cn(buttonVariants({ variant: "ghost" }), "h-auto p-0 hover:bg-transparent flex items-center gap-2 group")}>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900 group-hover:text-blue-600 transition-colors">
                      {activeAquarium.name}
                    </h1>
                    <ChevronDown size={20} className="text-slate-400 group-hover:text-blue-600 transition-colors" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-64">
                    <div className="px-2 py-1.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Switch Aquarium
                    </div>
                    {aquariums.map((a) => {
                      const ItemIcon = getAquariumIcon(a.name);
                      return (
                        <DropdownMenuItem
                          key={a.id}
                          onClick={() => setActiveId(a.id)}
                          className={activeId === a.id ? "bg-blue-50 text-blue-600 font-medium" : ""}
                        >
                          <ItemIcon size={14} className="mr-2" />
                          {a.name}
                        </DropdownMenuItem>
                      );
                    })}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => setIsRenameOpen(true)}>
                      <Pencil size={14} className="mr-2" />
                      Rename Current Tank
                    </DropdownMenuItem>
                    <DropdownMenuItem 
                      onClick={() => setIsDeleteTankOpen(true)}
                      disabled={aquariums.length <= 1}
                      className="text-rose-600 focus:text-rose-600"
                    >
                      <Trash2 size={14} className="mr-2" />
                      Delete Current Tank
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              <p className="text-sm font-medium text-slate-500">
                {activeAquarium.description || "Aquarium Water Parameter Dashboard"}
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <ImportDialog
              aquariums={aquariums}
              defaultDestination="existing"
              defaultTargetAquariumId={activeAquarium.id}
              triggerLabel="Import Sheet"
              triggerIcon="upload"
              onImport={handleImport}
              onImportToExisting={handleImportToExisting}
            />
            <ImportDialog
              aquariums={aquariums}
              defaultDestination="new"
              triggerLabel="Add Aquarium"
              triggerIcon="plus"
              onImport={handleImport}
              onImportToExisting={handleImportToExisting}
            />
            {authControl}
          </div>
        </header>

        {/* New Reading Section */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-slate-800">
              <PlusCircle size={20} className="text-blue-600" />
              <h2 className="text-lg font-semibold">Log New Reading</h2>
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="reading-date" className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">Reading Date:</label>
              <Input
                id="reading-date"
                type="date"
                value={draft.date}
                onChange={(e) => setDraft(prev => ({ ...prev, date: e.target.value }))}
                className="h-8 w-40 text-xs font-mono bg-white border-slate-200 shadow-sm"
              />
            </div>
          </div>
          
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <ParameterCard
              title="pH Level"
              value={draft.ph}
              status={getStatus("ph", draft.ph)}
              onChange={(val) => setDraft(prev => ({ ...prev, ph: val }))}
            />
            <ParameterCard
              title="Ammonia"
              value={draft.ammonia}
              unit="ppm"
              status={getStatus("ammonia", draft.ammonia)}
              onChange={(val) => setDraft(prev => ({ ...prev, ammonia: val }))}
            />
            <ParameterCard
              title="Nitrite"
              value={draft.nitrite}
              unit="ppm"
              status={getStatus("nitrite", draft.nitrite)}
              onChange={(val) => setDraft(prev => ({ ...prev, nitrite: val }))}
            />
            <ParameterCard
              title="Nitrate"
              value={draft.nitrate}
              unit="ppm"
              status={getStatus("nitrate", draft.nitrate)}
              onChange={(val) => setDraft(prev => ({ ...prev, nitrate: val }))}
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-4 items-end">
            <div className="flex-1 w-full space-y-2">
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider ml-1">Notes</label>
              <Input 
                placeholder="Add notes about this reading (e.g. Water change, added fish...)" 
                value={draft.notes}
                onChange={(e) => setDraft(prev => ({ ...prev, notes: e.target.value }))}
                className="bg-white border-slate-200"
              />
            </div>
            <Button 
              onClick={handleSaveReading} 
              className="bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-200 gap-2 px-8 h-10"
              disabled={!draft.ph && !draft.ammonia && !draft.nitrite && !draft.nitrate}
            >
              <Save size={18} />
              Save Reading
            </Button>
          </div>
        </section>

        {/* Main Content */}
        <div className="grid gap-8 lg:grid-cols-3">
          <div className="lg:col-span-3">
            <ParameterChart data={chartData} />
          </div>
          <div className="lg:col-span-3">
            <WaterTable
              data={activeAquarium.data}
              onEditRow={handleEditRow}
              onDeleteRow={handleDeleteRow}
            />
          </div>
        </div>

        {/* Footer */}
        <footer className="pt-8 border-t border-slate-200 text-center">
          <p className="text-xs font-mono text-slate-400 uppercase tracking-widest">
            &copy; 2026 AquaTrack System • Multi-Tank Management • v{APP_VERSION}
          </p>
        </footer>
      </div>

      <RenameDialog 
        open={isRenameOpen} 
        onOpenChange={setIsRenameOpen}
        currentName={activeAquarium.name}
        currentDescription={activeAquarium.description || ""}
        onUpdate={handleRename}
      />

      <ConfirmDeleteDialog
        open={isDeleteTankOpen}
        onOpenChange={setIsDeleteTankOpen}
        onConfirm={handleDelete}
        title={`Delete "${activeAquarium.name}"?`}
        description="This will permanently delete this aquarium and all its historical water parameter logs. This action cannot be undone."
      />
    </div>
    </TooltipProvider>
  );
}
