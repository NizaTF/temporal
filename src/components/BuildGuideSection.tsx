import React, { useEffect, useState } from 'react';
import { Check, Copy, CheckSquare, Square, Terminal } from 'lucide-react';
import { QUEST_BUILD_STEPS } from '../data/presets';
import { QmodProjectConfig } from '../types/qmod';
import { sanitizeModId } from '../utils/qmodGenerator';

interface BuildGuideSectionProps {
  project: QmodProjectConfig;
}

const STORAGE_KEY = 'questmod_build_checklist_v1';

export const BuildGuideSection: React.FC<BuildGuideSectionProps> = ({ project }) => {
  const [completed, setCompleted] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? (JSON.parse(saved) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(completed));
    } catch {
      // Ignore storage quota errors
    }
  }, [completed]);

  const safeId = sanitizeModId(project.modId);
  const soName = `lib${safeId.replace(/-/g, '_')}.so`;

  const adbCommands = [
    {
      label: 'Comprobar la versión exacta de Gorilla Tag instalada en tu Quest 3S',
      cmd: `adb shell dumpsys package ${project.packageId} | grep versionName`,
    },
    {
      label: 'Listar paquetes de Gorilla Tag en el visor',
      cmd: 'adb shell pm list packages | grep -i gorilla',
    },
    {
      label: 'Extraer APK para analizar clases IL2CPP (Il2CppDumper)',
      cmd: `adb shell pm path ${project.packageId}`,
    },
    {
      label: 'Subir .so compilado directamente durante pruebas rápidas',
      cmd: `adb push build/${soName} /sdcard/ModData/${project.packageId}/Mods/${soName}`,
    },
    {
      label: 'Ver logs en vivo de Scotland2 y del mod en tu Quest 3S',
      cmd: `adb logcat -s QuestHook Paper Scotland2 ${safeId}`,
    },
  ];

  const handleCopyCommand = async (cmd: string) => {
    await navigator.clipboard.writeText(cmd);
    setCopiedCmd(cmd);
    setTimeout(() => setCopiedCmd(null), 1600);
  };

  const toggleStep = (id: string) => {
    setCompleted((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const doneCount = QUEST_BUILD_STEPS.filter((s) => completed[s.id]).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
            Guía de compilación y despliegue en Meta Quest 3S
          </h2>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Flujo de trabajo real para compilar tu librería nativa arm64-v8a, empaquetar el .qmod y depurarlo en el visor.
          </p>
        </div>

        <div className="text-sm font-medium text-slate-700 tabular-nums">
          Progreso: {doneCount} / {QUEST_BUILD_STEPS.length} pasos
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
        {QUEST_BUILD_STEPS.map((step) => {
          const isDone = Boolean(completed[step.id]);
          return (
            <div key={step.id} className="p-5 flex items-start gap-4">
              <button
                type="button"
                onClick={() => toggleStep(step.id)}
                aria-label={`Marcar ${step.title}`}
                className="mt-0.5 text-slate-500 hover:text-emerald-700 transition-colors cursor-pointer"
              >
                {isDone ? (
                  <CheckSquare className="w-5 h-5 text-emerald-700" />
                ) : (
                  <Square className="w-5 h-5" />
                )}
              </button>

              <div className="flex-1 min-w-0">
                <h3
                  className={`text-sm font-semibold ${
                    isDone ? 'text-slate-500 line-through' : 'text-slate-900'
                  }`}
                >
                  {step.title}
                </h3>
                <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                  {step.detail}
                </p>
                {step.command && (
                  <div className="mt-3 inline-flex items-center gap-2 bg-slate-900 text-slate-100 rounded-lg px-3 py-1.5 font-mono text-xs">
                    <span>{step.command}</span>
                    <button
                      type="button"
                      onClick={() => handleCopyCommand(step.command!)}
                      className="text-slate-400 hover:text-white cursor-pointer"
                      aria-label="Copiar comando"
                    >
                      {copiedCmd === step.command ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-slate-700" />
          <h3 className="text-lg font-semibold text-slate-900">
            Comandos ADB adaptados a {project.packageId}
          </h3>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {adbCommands.map((item) => (
            <div
              key={item.cmd}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-xs font-medium text-slate-500 mb-1">
                  {item.label}
                </div>
                <code className="block text-xs sm:text-sm font-mono text-slate-900 break-all">
                  {item.cmd}
                </code>
              </div>

              <button
                type="button"
                onClick={() => handleCopyCommand(item.cmd)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
              >
                {copiedCmd === item.cmd ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedCmd === item.cmd ? 'Copiado' : 'Copiar'}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
