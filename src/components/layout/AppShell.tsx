import React, { useState } from 'react';
import {
  Command,
  FolderKanban,
  Home,
  LayoutDashboard,
  Menu,
  Plus,
  Search,
  Settings,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { useResearchStore } from '../../hooks/useResearchStore';
import type { AppView } from '../../types/research';
import { PWAInstallButton } from '../ui/PWAInstallButton';

interface AppShellProps {
  view: AppView;
  onNavigate: (view: AppView) => void;
  onOpenNewProject: () => void;
  onOpenCommandPalette: () => void;
  onOpenGlobalSearch: () => void;
  onOpenAiAssistant: () => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  view,
  onNavigate,
  onOpenNewProject,
  onOpenCommandPalette,
  onOpenGlobalSearch,
  onOpenAiAssistant,
  children,
}) => {
  const { projects } = useResearchStore();
  const isOnline = useOnlineStatus();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const favoriteProjects = projects.filter((p) => p.favorite && p.status !== 'archived');
  const activeProject =
    view.page === 'workspace' ? projects.find((p) => p.id === view.projectId) : undefined;

  const breadcrumb =
    view.page === 'dashboard'
      ? 'Dashboard'
      : view.page === 'projects'
        ? 'Projects'
        : view.page === 'settings'
          ? 'Settings'
          : view.page === 'workspace'
            ? `Projects / ${activeProject?.title || 'Workspace'}`
            : 'DeepResearch';

  const navItems: Array<{
    id: string;
    label: string;
    active: boolean;
    icon: React.ReactNode;
    onClick: () => void;
  }> = [
    {
      id: 'nav-dashboard',
      label: 'Dashboard',
      active: view.page === 'dashboard',
      icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
      onClick: () => {
        setMobileMenuOpen(false);
        onNavigate({ page: 'dashboard' });
      },
    },
    {
      id: 'nav-projects',
      label: 'Projects',
      active: view.page === 'projects' || view.page === 'workspace',
      icon: <FolderKanban className="w-4 h-4 shrink-0" />,
      onClick: () => {
        setMobileMenuOpen(false);
        onNavigate({ page: 'projects' });
      },
    },
    {
      id: 'nav-settings',
      label: 'Settings',
      active: view.page === 'settings',
      icon: <Settings className="w-4 h-4 shrink-0" />,
      onClick: () => {
        setMobileMenuOpen(false);
        onNavigate({ page: 'settings' });
      },
    },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-1">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onNavigate({ page: 'landing' });
            }}
            className="flex items-center gap-2.5 text-left group"
          >
            <svg className="w-6 h-6 shrink-0" viewBox="0 0 512 512" fill="none">
              <path
                d="M256 64L420 158V354L256 448L92 354V158L256 64Z"
                stroke="#8B5CF6"
                strokeWidth="28"
                strokeLinejoin="round"
              />
              <path
                d="M256 64V256M256 256L420 354M256 256L92 354"
                stroke="#38BDF8"
                strokeWidth="22"
                strokeLinecap="round"
              />
              <circle cx="256" cy="256" r="30" fill="#F3F4F6" />
            </svg>
            <span className="text-base font-bold tracking-tight text-[var(--dr-text)] whitespace-nowrap">
              DeepResearch
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden text-[var(--dr-secondary)] hover:text-[var(--dr-text)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onOpenNewProject();
          }}
          className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--dr-primary)] px-3.5 py-2.5 text-sm font-medium text-white hover:opacity-90 transition-opacity whitespace-nowrap"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>New Project</span>
        </button>

        <nav className="space-y-1" aria-label="Workspace navigation">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`w-full flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                item.active
                  ? 'bg-[var(--dr-card)] text-[var(--dr-text)] border border-[var(--dr-border)]'
                  : 'text-[var(--dr-secondary)] hover:text-[var(--dr-text)] hover:bg-[var(--dr-card)]/50 border border-transparent'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="pt-2 border-t border-[var(--dr-border)]">
          <div className="px-3 mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--dr-secondary)]">
              Favorites
            </span>
            <span className="font-mono-tabular text-xs text-[var(--dr-secondary)]">
              {favoriteProjects.length}
            </span>
          </div>
          {favoriteProjects.length === 0 ? (
            <p className="px-3 text-xs text-[var(--dr-secondary)]/80">
              Star a project for quick access.
            </p>
          ) : (
            <div className="space-y-1 max-h-48 overflow-y-auto">
              {favoriteProjects.map((proj) => {
                const isSelected = view.page === 'workspace' && view.projectId === proj.id;
                return (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigate({ page: 'workspace', projectId: proj.id, tab: 'overview' });
                    }}
                    className={`w-full flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs text-left transition-colors ${
                      isSelected
                        ? 'bg-[var(--dr-card)] text-[var(--dr-text)]'
                        : 'text-[var(--dr-secondary)] hover:text-[var(--dr-text)] hover:bg-[var(--dr-card)]/50'
                    }`}
                  >
                    <Star className="w-3.5 h-3.5 text-amber-400 shrink-0 fill-amber-400" />
                    <span className="truncate">{proj.title}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="space-y-2.5 pt-4 border-t border-[var(--dr-border)]">
        <PWAInstallButton variant="full" />
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onNavigate({ page: 'landing' });
          }}
          className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-[var(--dr-secondary)] hover:text-[var(--dr-text)] hover:bg-[var(--dr-card)]/50 transition-colors"
        >
          <Home className="w-3.5 h-3.5 shrink-0" />
          <span>Overview Page</span>
        </button>
        <div className="px-3 flex items-center justify-between text-xs text-[var(--dr-secondary)]">
          <span>Storage</span>
          <span>{isOnline ? 'Local + Sync Ready' : 'Offline Local'}</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--dr-bg)] text-[var(--dr-text)]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:block w-64 shrink-0 border-r border-[var(--dr-border)] bg-[var(--dr-sidebar)] sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-40 lg:hidden flex bg-black/70"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-68 h-full border-r border-[var(--dr-border)] bg-[var(--dr-sidebar)]"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-[var(--dr-border)] bg-[var(--dr-bg)]/95 px-4 sm:px-6 py-3 backdrop-blur-sm">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden rounded-lg border border-[var(--dr-border)] bg-[var(--dr-card)] p-2 text-[var(--dr-text)]"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="text-sm font-medium text-[var(--dr-secondary)] truncate">
              {breadcrumb}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenGlobalSearch}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--dr-border)] bg-[var(--dr-card)] px-3 py-1.5 text-xs text-[var(--dr-secondary)] hover:text-[var(--dr-text)] transition-colors whitespace-nowrap shrink-0"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Search</span>
            </button>

            <button
              type="button"
              onClick={onOpenCommandPalette}
              title="Command Palette (Ctrl+K / Cmd+K)"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--dr-border)] bg-[var(--dr-card)] px-3 py-1.5 text-xs text-[var(--dr-secondary)] hover:text-[var(--dr-text)] transition-colors whitespace-nowrap shrink-0"
            >
              <Command className="w-3.5 h-3.5" />
              <span className="font-mono-tabular">K</span>
            </button>

            <button
              type="button"
              onClick={onOpenAiAssistant}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--dr-border)] bg-[var(--dr-card)] px-3 py-1.5 text-xs font-medium text-[var(--dr-text)] hover:border-[var(--dr-primary)] transition-colors whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 text-[var(--dr-primary)]" />
              <span className="hidden sm:inline">AI Assistant</span>
            </button>
          </div>
        </header>

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
