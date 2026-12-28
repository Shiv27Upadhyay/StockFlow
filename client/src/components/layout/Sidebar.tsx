import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Boxes, X } from 'lucide-react';
import { NAV_ITEMS } from '../../utils/navigation';
import { cn } from '../../utils/cn';

interface SidebarProps {
  drawerOpen: boolean;
  onCloseDrawer: () => void;
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { pathname } = useLocation();

  return (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      <div className="flex h-16 shrink-0 items-center gap-3 border-b border-slate-800 px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-500/15 text-sky-400 ring-1 ring-sky-400/30">
          <Boxes className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold tracking-tight text-white">StockFlow</p>
          <p className="truncate text-[11px] text-slate-400">Multi-Outlet Ops</p>
        </div>
      </div>

      <nav aria-label="Primary" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Workspace
        </p>
        <ul className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.path;
            return (
              <li key={item.id}>
                <Link
                  to={item.path}
                  onClick={onNavigate}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'group flex min-h-10 items-center justify-between gap-2.5 rounded-lg border-l-2 px-3 py-2 text-sm font-medium transition-colors duration-150',
                    isActive
                      ? 'border-sky-400 bg-slate-800/90 text-white'
                      : 'border-transparent text-slate-300 hover:bg-slate-800/50 hover:text-white',
                  )}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon
                      className={cn(
                        'h-4 w-4 shrink-0 transition-colors',
                        isActive ? 'text-sky-400' : 'text-slate-400 group-hover:text-slate-200',
                      )}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.availability === 'planned' && (
                    <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-400 ring-1 ring-slate-700">
                      Planned
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="shrink-0 border-t border-slate-800 p-4">
        <div className="rounded-lg bg-slate-800/60 px-3 py-2.5 text-xs text-slate-300">
          <p className="font-medium text-slate-100">Phase 1: Foundation</p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Schema &amp; business modules pending approval.
          </p>
        </div>
      </div>
    </div>
  );
}

export function Sidebar({ drawerOpen, onCloseDrawer }: SidebarProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (drawerOpen && !dialog.open) {
      dialog.showModal();
    } else if (!drawerOpen && dialog.open) {
      dialog.close();
    }
  }, [drawerOpen]);

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-800 lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile top-layer navigation drawer */}
      <dialog
        ref={dialogRef}
        id="mobile-nav-drawer"
        className="nav-drawer lg:hidden"
        aria-label="Navigation drawer"
        onClose={onCloseDrawer}
        onCancel={(event) => {
          event.preventDefault();
          onCloseDrawer();
        }}
        onClick={(event) => {
          if (event.target === dialogRef.current) {
            onCloseDrawer();
          }
        }}
      >
        <div className="relative flex h-full flex-col">
          <button
            type="button"
            onClick={onCloseDrawer}
            aria-label="Close navigation menu"
            className="absolute top-3.5 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
          <SidebarContent onNavigate={onCloseDrawer} />
        </div>
      </dialog>
    </>
  );
}
