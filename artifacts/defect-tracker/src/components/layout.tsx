import { Link, useLocation } from "wouter";
import { 
  BarChart3, 
  ClipboardList, 
  PlusCircle, 
  LogOut,
  Menu,
  User,
  Circle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useState } from "react";
import { useAuth } from "@/context/auth";
import { useActiveUsers } from "@/hooks/useActiveUsers";

interface LayoutProps {
  children: React.ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const [location] = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, logout, isAdmin } = useAuth();
  const { activeUsers } = useActiveUsers();

  const navItems = [
    { name: "Dashboard", href: "/", icon: BarChart3 },
    { name: "Tractors", href: "/sessions", icon: ClipboardList },
    { name: "New Defect", href: "/sessions/new", icon: PlusCircle },
  ];

  const NavLinks = () => (
    <>
      <div className="flex flex-col gap-1 w-full mt-4">
        {navItems.map((item) => {
          const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
          const Icon = item.icon;
          return (
            <Link key={item.href} href={item.href} onClick={() => setMobileMenuOpen(false)}>
              <div
                className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors cursor-pointer ${
                  isActive 
                    ? "bg-primary text-primary-foreground font-medium" 
                    : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.name}</span>
              </div>
            </Link>
          );
        })}
      </div>
    </>
  );

  const ActiveUsersPanel = () => (
    activeUsers.length > 0 ? (
      <div className="px-2 py-3 border-t border-sidebar-border">
        <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5 mb-2">
          <Circle className="h-2 w-2 fill-green-500 text-green-500" />
          Active now ({activeUsers.length})
        </p>
        <div className="flex flex-col gap-1">
          {activeUsers.map((u) => (
            <div key={u.username} className="flex items-center gap-2 px-1">
              <div className="h-5 w-5 rounded-full bg-primary/20 flex items-center justify-center text-primary text-[10px] font-bold shrink-0">
                {u.username.charAt(0).toUpperCase()}
              </div>
              <span className="text-xs text-sidebar-foreground truncate">{u.username}</span>
              {u.role === "admin" && (
                <span className="text-[10px] text-amber-500 font-semibold ml-auto">Admin</span>
              )}
            </div>
          ))}
        </div>
      </div>
    ) : null
  );

  const UserInfo = () => (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-sidebar-accent/50">
        <User className="h-4 w-4 text-muted-foreground shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">{user?.username}</p>
          {isAdmin && (
            <p className="text-xs text-amber-500 font-semibold">Admin</p>
          )}
        </div>
      </div>
      <Button
        variant="ghost"
        size="sm"
        className="w-full justify-start text-sidebar-foreground hover:text-sidebar-accent-foreground hover:bg-sidebar-accent gap-2"
        onClick={() => { setMobileMenuOpen(false); logout(); }}
      >
        <LogOut className="h-4 w-4" />
        Sign Out
      </Button>
    </div>
  );

  return (
    <div className="min-h-[100dvh] flex flex-col md:flex-row bg-background w-full">
      {/* Mobile Header */}
      <header className="md:hidden flex items-center justify-between p-4 border-b bg-card">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 bg-primary rounded flex items-center justify-center text-primary-foreground font-bold">
            GA
          </div>
          <span className="font-bold text-lg">Gate Audit Defect Tracker</span>
        </div>
        <div className="flex items-center gap-2">
          {activeUsers.length > 0 && (
            <div className="flex items-center gap-1 text-xs text-green-600 font-medium">
              <Circle className="h-2 w-2 fill-green-500" />
              {activeUsers.length} online
            </div>
          )}
          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon">
                <Menu className="h-6 w-6" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64 bg-sidebar text-sidebar-foreground border-sidebar-border p-4 flex flex-col">
              <div className="flex items-center gap-2 mb-6 px-2">
                <div className="h-8 w-8 bg-primary rounded flex items-center justify-center text-primary-foreground font-bold">
                  GA
                </div>
                <span className="font-bold text-lg">Gate Audit Defect Tracker</span>
              </div>
              <div className="flex-1">
                <NavLinks />
              </div>
              <ActiveUsersPanel />
              <div className="border-t border-sidebar-border pt-4 mt-4">
                <UserInfo />
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </header>

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-64 bg-sidebar text-sidebar-foreground border-r border-sidebar-border shrink-0">
        <div className="p-4 flex flex-col h-full">
          <div className="flex items-center gap-3 px-2 py-4">
            <div className="h-8 w-8 bg-primary rounded flex items-center justify-center text-primary-foreground font-bold shadow-sm">
              GA
            </div>
            <span className="font-bold tracking-wide text-lg">Gate Audit Defect Tracker</span>
          </div>
          
          <nav className="flex-1 mt-4">
            <NavLinks />
          </nav>
          
          <ActiveUsersPanel />

          <div className="mt-2 border-t border-sidebar-border pt-4">
            <UserInfo />
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden h-screen overflow-y-auto">
        {children}
      </main>
    </div>
  );
}
