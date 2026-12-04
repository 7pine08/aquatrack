import { User } from "firebase/auth";
import { Cloud, LogIn, LogOut } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

interface AuthButtonProps {
  user: User | null;
  loading?: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function AuthButton({ user, loading, onSignIn, onSignOut }: AuthButtonProps) {
  if (loading) {
    return (
      <Button variant="outline" size="sm" disabled className="gap-2 text-slate-400">
        <Cloud size={15} className="animate-pulse" />
        <span className="hidden sm:inline">Checking sync...</span>
      </Button>
    );
  }

  if (!user) {
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={onSignIn}
        className="gap-2 border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
      >
        <LogIn size={15} className="text-blue-600" />
        <span>Sign in to Sync</span>
      </Button>
    );
  }

  const label = user.displayName || user.email || "Signed in";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          buttonVariants({ variant: "outline", size: "sm" }),
          "gap-2 border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
        )}
      >
        <Cloud size={15} className="text-emerald-600" />
        <span className="max-w-[140px] truncate text-xs font-medium">{label}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <div className="px-2 py-1.5">
          <p className="text-xs font-semibold text-slate-800 truncate">
            {user.displayName || "AquaTrack Account"}
          </p>
          {user.email && (
            <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
          )}
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={onSignOut} className="text-rose-600 focus:text-rose-600">
          <LogOut size={14} className="mr-2" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
