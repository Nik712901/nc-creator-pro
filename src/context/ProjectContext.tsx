import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import {
  createEmptyProject,
  downloadProjectFile,
  parseProjectFile,
  type NCProjectFile,
} from '@/utils/projectFile';
import { getVocalSettings, replaceVocalSettings } from '@/engine/vocalSettingsStore';

interface ProjectHandlers {
  getProject: () => NCProjectFile;
  applyProject: (project: NCProjectFile) => void;
}

interface ProjectContextValue {
  /** Esporta la sessione corrente in un file .ncpro.json. */
  save: () => void;
  /** Reimporta una sessione da un file .ncpro.json. */
  open: (file: File) => Promise<NCProjectFile>;
  /** Registra i gestori di sessione del view attivo. */
  register: (handlers: ProjectHandlers) => () => void;
}

const ProjectContext = createContext<ProjectContextValue | null>(null);

export function ProjectProvider({ children }: { children: ReactNode }) {
  const handlersRef = useRef<ProjectHandlers | null>(null);

  const save = useCallback(() => {
    const handlers = handlersRef.current;
    const project = handlers ? handlers.getProject() : createEmptyProject(getVocalSettings());
    if (!project.savedAt) project.savedAt = new Date().toISOString();
    downloadProjectFile(project);
  }, []);

  const open = useCallback(async (file: File): Promise<NCProjectFile> => {
    const text = await file.text();
    const project = parseProjectFile(text);
    if (handlersRef.current) {
      handlersRef.current.applyProject(project);
    } else {
      // Nessuna console attiva: ripristiniamo almeno le impostazioni vocali.
      replaceVocalSettings(project.vocal);
    }
    return project;
  }, []);

  const register = useCallback((handlers: ProjectHandlers) => {
    handlersRef.current = handlers;
    return () => {
      if (handlersRef.current === handlers) handlersRef.current = null;
    };
  }, []);

  const value = useMemo<ProjectContextValue>(() => ({ save, open, register }), [save, open, register]);

  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
}

export function useProject(): ProjectContextValue {
  const context = useContext(ProjectContext);
  if (!context) throw new Error('useProject deve essere usato dentro <ProjectProvider>');
  return context;
}
