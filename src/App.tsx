import { useEffect, useMemo, useState } from 'react';
import {
  SlidersHorizontal,
  Gamepad2,
  Code2,
  FileJson,
  Terminal,
  FileSearch,
  Download,
  Menu,
  X,
  RotateCcw,
  Cpu,
} from 'lucide-react';
import { DEFAULT_PROJECT } from './data/presets';
import { QmodProjectConfig, WorkspaceSection } from './types/qmod';
import {
  downloadProjectBundleZip,
  generateAllFiles,
} from './utils/qmodGenerator';
import { ConfigSection } from './components/ConfigSection';
import { HooksSection } from './components/HooksSection';
import { CodeEditorSection } from './components/CodeEditorSection';
import { ManifestSection } from './components/ManifestSection';
import { BuildGuideSection } from './components/BuildGuideSection';
import { InspectorSection } from './components/InspectorSection';
import { AnalyzerSection } from './components/AnalyzerSection';

const PROJECT_STORAGE_KEY = 'questmod_gorillatag_project_v1';

interface NavItem {
  id: WorkspaceSection;
  label: string;
  icon: typeof SlidersHorizontal;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'hooks', label: 'Menú de Color en Brazo', icon: Gamepad2 },
  { id: 'config', label: 'Configuración del Juego', icon: SlidersHorizontal },
  { id: 'analyzer', label: 'Extractor y Analizador', icon: Cpu },
  { id: 'code', label: 'Editor de Código C++', icon: Code2 },
  { id: 'manifest', label: 'Manifiesto mod.json', icon: FileJson },
  { id: 'build', label: 'Compilación Quest 3S', icon: Terminal },
  { id: 'inspector', label: 'Inspector .qmod', icon: FileSearch },
];

export default function App() {
  const [section, setSection] = useState<WorkspaceSection>('hooks');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [project, setProject] = useState<QmodProjectConfig>(() => {
    try {
      const saved = localStorage.getItem(PROJECT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<QmodProjectConfig>;
        return { ...DEFAULT_PROJECT, ...parsed };
      }
    } catch {
      // Fallback to default preset
    }
    return DEFAULT_PROJECT;
  });

  const [fileOverrides, setFileOverrides] = useState<Record<string, string>>({});

  useEffect(() => {
    try {
      localStorage.setItem(PROJECT_STORAGE_KEY, JSON.stringify(project));
    } catch {
      // Ignore storage quota errors
    }
  }, [project]);

  const generatedFiles = useMemo(() => generateAllFiles(project), [project]);

  const effectiveFiles = useMemo(
    () =>
      generatedFiles.map((file) => ({
        ...file,
        content: fileOverrides[file.path] ?? file.content,
      })),
    [generatedFiles, fileOverrides]
  );

  const handleUpdateOverride = (path: string, content: string | null) => {
    setFileOverrides((prev) => {
      if (content === null) {
        const next = { ...prev };
        delete next[path];
        return next;
      }
      return { ...prev, [path]: content };
    });
  };

  const handleResetProject = () => {
    setProject(DEFAULT_PROJECT);
    setFileOverrides({});
  };

  const activeNav = NAV_ITEMS.find((item) => item.id === section) ?? NAV_ITEMS[0];
  const activeColorsCount = project.hooks.colorChanger.presets.length;
  const activeCosmeticsCount = project.hooks.cosmeticsChanger.items.length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Mobile backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Workspace Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-64 shrink-0 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-200 lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
              QuestMod Studio
            </span>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
              aria-label="Cerrar menú"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="p-3 space-y-1" aria-label="Navegación principal">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-900'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-emerald-700' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-200 space-y-3 text-xs text-slate-600">
          <div className="space-y-1">
            <div className="font-medium text-slate-900 truncate">{project.modName}</div>
            <div className="font-mono text-slate-500 truncate">{project.packageId}</div>
            <div className="text-slate-500 tabular-nums">
              {project.modloader} · {activeColorsCount} colores ·{' '}
              {project.hooks.cosmeticsChanger.enabled
                ? `${activeCosmeticsCount} accesorios`
                : project.hooks.colorChanger.syncOverPhoton
                ? 'Multijugador Online'
                : 'Solo local'}
            </div>
          </div>

          <button
            type="button"
            onClick={handleResetProject}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restablecer plantilla
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100"
              aria-label="Abrir navegación"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="text-slate-500 hidden sm:inline">Meta Quest 3S</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="text-slate-600 truncate max-w-44 hidden md:inline">
                {project.modName}
              </span>
              <span className="text-slate-300 hidden md:inline" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-slate-900 truncate">
                {activeNav.label}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => downloadProjectBundleZip(project, effectiveFiles)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Exportar Proyecto (.zip)
          </button>
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-6xl w-full mx-auto">
          {section === 'config' && (
            <ConfigSection project={project} onChange={setProject} />
          )}
          {section === 'analyzer' && (
            <AnalyzerSection project={project} onChange={setProject} />
          )}
          {section === 'hooks' && (
            <HooksSection
              project={project}
              onChange={setProject}
              onOpenCodeEditor={() => setSection('code')}
            />
          )}
          {section === 'code' && (
            <CodeEditorSection
              files={effectiveFiles}
              overrides={fileOverrides}
              onUpdateOverride={handleUpdateOverride}
            />
          )}
          {section === 'manifest' && <ManifestSection project={project} />}
          {section === 'build' && <BuildGuideSection project={project} />}
          {section === 'inspector' && <InspectorSection />}
        </main>
      </div>
    </div>
  );
}
