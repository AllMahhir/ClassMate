import React, {Component, useState} from 'react';
import {Layout} from './components/Layout';
import {Button, Card, LoadingSkeleton} from './components/ui/Primitives';
import {ToastContainer} from './components/ui/ToastContainer';
import {ClassMateProvider, useClassMate} from './context/ClassMateContext';
import {CalendarPage} from './pages/CalendarPage';
import {ClassesPage} from './pages/ClassesPage';
import {DashboardPage} from './pages/DashboardPage';
import {NotesPage} from './pages/NotesPage';
import {SchedulePage} from './pages/SchedulePage';
import {SettingsPage} from './pages/SettingsPage';
import {SubjectsPage} from './pages/SubjectsPage';
import {TasksPage} from './pages/TasksPage';
import type {NavTab} from './types/classmate';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends Component<
  {children: React.ReactNode},
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {hasError: false, message: ''};

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {hasError: true, message: error.message || 'Terjadi kesalahan aplikasi.'};
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[var(--cm-bg-main)] p-4">
          <Card className="max-w-md p-6 text-center">
            <h2 className="font-display text-lg font-bold text-[var(--cm-text-primary)]">
              Terjadi Gangguan
            </h2>
            <p className="mt-2 text-xs text-[var(--cm-text-secondary)]">
              Data lokal Anda tetap aman. Muat ulang halaman untuk melanjutkan.
            </p>
            <Button
              variant="primary"
              className="mt-4"
              onClick={() => window.location.reload()}
            >
              Muat Ulang ClassMate
            </Button>
          </Card>
        </div>
      );
    }
    return this.props.children;
  }
}

const ClassMateShell: React.FC = () => {
  const {isLoading} = useClassMate();
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [highlightId, setHighlightId] = useState<string | undefined>(undefined);
  const [taskCreateTrigger, setTaskCreateTrigger] = useState(0);
  const [noteCreateTrigger, setNoteCreateTrigger] = useState(0);

  const handleNavigate = (tab: NavTab, targetId?: string) => {
    setActiveTab(tab);
    setHighlightId(targetId);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[var(--cm-bg-main)] p-6">
        <div className="mx-auto max-w-4xl space-y-4">
          <LoadingSkeleton rows={5} />
        </div>
      </div>
    );
  }

  return (
    <>
      <Layout activeTab={activeTab} onNavigate={handleNavigate}>
        {activeTab === 'dashboard' && (
          <DashboardPage
            onNavigate={handleNavigate}
            onQuickCreateTask={() => {
              setActiveTab('tasks');
              setTaskCreateTrigger((n) => n + 1);
            }}
            onQuickCreateNote={() => {
              setActiveTab('notes');
              setNoteCreateTrigger((n) => n + 1);
            }}
          />
        )}
        {activeTab === 'classes' && (
          <ClassesPage onNavigate={(t) => handleNavigate(t)} />
        )}
        {activeTab === 'schedule' && (
          <SchedulePage onNavigate={(t) => handleNavigate(t)} />
        )}
        {activeTab === 'tasks' && (
          <TasksPage
            openCreateTrigger={taskCreateTrigger}
            highlightId={highlightId}
          />
        )}
        {activeTab === 'notes' && (
          <NotesPage
            openCreateTrigger={noteCreateTrigger}
            highlightId={highlightId}
          />
        )}
        {activeTab === 'calendar' && <CalendarPage />}
        {activeTab === 'subjects' && <SubjectsPage />}
        {activeTab === 'settings' && (
          <SettingsPage onNavigate={(t) => handleNavigate(t)} />
        )}
      </Layout>
      <ToastContainer />
    </>
  );
};

export default function App() {
  return (
    <AppErrorBoundary>
      <ClassMateProvider>
        <ClassMateShell />
      </ClassMateProvider>
    </AppErrorBoundary>
  );
}
