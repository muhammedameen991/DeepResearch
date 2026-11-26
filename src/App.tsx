import React, { useEffect, useState } from 'react';
import { AppShell } from './components/layout/AppShell';
import { CreateProjectModal } from './components/modals/CreateProjectModal';
import { AiAssistantDrawer } from './components/ui/AiAssistantDrawer';
import { CommandPalette } from './components/ui/CommandPalette';
import { GlobalSearchModal } from './components/ui/GlobalSearchModal';
import { OfflineIndicator } from './components/ui/OfflineIndicator';
import { ToastContainer } from './components/ui/ToastContainer';
import { ResearchStoreProvider } from './hooks/useResearchStore';
import { ToastProvider } from './hooks/useToast';
import { DashboardPage } from './pages/DashboardPage';
import { LandingPage } from './pages/LandingPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { SettingsPage } from './pages/SettingsPage';
import { WorkspacePage } from './pages/WorkspacePage';
import type { AppView } from './types/research';

function DeepResearchRouter() {
  const [view, setView] = useState<AppView>({ page: 'landing' });
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  // Global keyboard shortcut: Ctrl+K / Cmd+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const currentProjectId = view.page === 'workspace' ? view.projectId : undefined;

  return (
    <>
      {view.page === 'landing' ? (
        <LandingPage onNavigate={setView} />
      ) : (
        <AppShell
          view={view}
          onNavigate={setView}
          onOpenNewProject={() => setNewProjectOpen(true)}
          onOpenCommandPalette={() => setPaletteOpen(true)}
          onOpenGlobalSearch={() => setSearchOpen(true)}
          onOpenAiAssistant={() => setAiOpen(true)}
        >
          {view.page === 'dashboard' && (
            <DashboardPage
              onNavigate={setView}
              onOpenNewProject={() => setNewProjectOpen(true)}
              onOpenGlobalSearch={() => setSearchOpen(true)}
            />
          )}
          {view.page === 'projects' && (
            <ProjectsPage
              onNavigate={setView}
              onOpenNewProject={() => setNewProjectOpen(true)}
            />
          )}
          {view.page === 'workspace' && (
            <WorkspacePage
              projectId={view.projectId}
              activeTab={view.tab}
              focusEntityId={view.focusEntityId}
              onNavigate={setView}
            />
          )}
          {view.page === 'settings' && <SettingsPage />}
        </AppShell>
      )}

      <CreateProjectModal
        open={newProjectOpen}
        onClose={() => setNewProjectOpen(false)}
        onCreated={(project) =>
          setView({ page: 'workspace', projectId: project.id, tab: 'overview' })
        }
      />

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        currentProjectId={currentProjectId}
        onNavigate={setView}
        onOpenNewProject={() => setNewProjectOpen(true)}
        onOpenGlobalSearch={() => setSearchOpen(true)}
        onOpenAiAssistant={() => setAiOpen(true)}
      />

      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onNavigate={setView}
      />

      <AiAssistantDrawer
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        activeProjectId={currentProjectId}
      />

      <OfflineIndicator />
      <ToastContainer />
    </>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <ResearchStoreProvider>
        <DeepResearchRouter />
      </ResearchStoreProvider>
    </ToastProvider>
  );
}
