import JSZip from 'jszip';
import { InspectedQmodResult, InspectedSoFile, ValidationIssue } from '../types/qmod';

function parseElfHeader(bytes: Uint8Array, name: string): InspectedSoFile {
  const sizeBytes = bytes.length;
  if (
    bytes.length < 24 ||
    bytes[0] !== 0x7f ||
    bytes[1] !== 0x45 ||
    bytes[2] !== 0x4c ||
    bytes[3] !== 0x46
  ) {
    return {
      name,
      sizeBytes,
      isValidElf: false,
      architecture: 'No es binario ELF',
      isArm64: false,
    };
  }

  const eiClass = bytes[4]; // 1 = 32-bit, 2 = 64-bit
  const eMachine = bytes[18] | (bytes[19] << 8); // Little-endian e_machine

  let architecture = `ELF ${eiClass === 2 ? '64-bit' : '32-bit'} (código ${eMachine})`;
  let isArm64 = false;

  if (eMachine === 183 && eiClass === 2) {
    architecture = 'ARM64 / AArch64 (arm64-v8a)';
    isArm64 = true;
  } else if (eMachine === 40) {
    architecture = 'ARM 32-bit (armeabi-v7a)';
  } else if (eMachine === 62) {
    architecture = 'x86_64';
  }

  return {
    name,
    sizeBytes,
    isValidElf: true,
    architecture,
    isArm64,
  };
}

export async function inspectQmodFile(file: File): Promise<InspectedQmodResult> {
  const arrayBuffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(arrayBuffer);

  const entries: { name: string; sizeBytes: number; dir: boolean }[] = [];
  const soFiles: InspectedSoFile[] = [];
  let rawModJson: string | null = null;
  let parsedModJson: Record<string, unknown> | null = null;

  for (const [name, zipEntry] of Object.entries(zip.files)) {
    const internalData = (zipEntry as unknown as { _data?: { uncompressedSize?: number } })._data;
    const approxSize = internalData?.uncompressedSize ?? 0;

    entries.push({
      name,
      sizeBytes: approxSize,
      dir: zipEntry.dir,
    });

    if (!zipEntry.dir && name.toLowerCase() === 'mod.json') {
      rawModJson = await zipEntry.async('string');
      try {
        parsedModJson = JSON.parse(rawModJson) as Record<string, unknown>;
      } catch {
        parsedModJson = null;
      }
    }

    if (!zipEntry.dir && name.toLowerCase().endsWith('.so')) {
      const bytes = await zipEntry.async('uint8array');
      soFiles.push(parseElfHeader(bytes, name));
    }
  }

  const issues: ValidationIssue[] = [];

  if (!rawModJson) {
    issues.push({
      severity: 'error',
      title: 'Falta mod.json en la raíz del paquete',
      detail: 'Todo archivo .qmod requiere un manifiesto mod.json válido en la raíz.',
    });
  } else if (!parsedModJson) {
    issues.push({
      severity: 'error',
      title: 'mod.json contiene JSON inválido',
      detail: 'No se pudo parsear el archivo mod.json; revisa comas o comillas.',
    });
  } else {
    if (!parsedModJson.id || !parsedModJson.name || !parsedModJson.version) {
      issues.push({
        severity: 'error',
        title: 'Campos obligatorios incompletos',
        detail: 'mod.json debe definir id, name y version.',
      });
    } else {
      issues.push({
        severity: 'ok',
        title: `Identidad válida: ${String(parsedModJson.name)} (${String(parsedModJson.version)})`,
        detail: `ID del mod: ${String(parsedModJson.id)} · Juego objetivo: ${String(parsedModJson.packageId ?? 'no especificado')}`,
      });
    }

    const modloader = String(parsedModJson.modloader ?? 'QuestLoader');
    if (modloader === 'Scotland2') {
      issues.push({
        severity: 'ok',
        title: 'Cargador Scotland2 detectado',
        detail: 'Compatible con Meta Quest 3S (Horizon OS / Android 12+ y ModsBeforeFriday).',
      });
    } else {
      issues.push({
        severity: 'warning',
        title: `Cargador "${modloader}" detectado`,
        detail:
          'En Meta Quest 3S se recomienda migrar a "Scotland2" porque QuestLoader presenta limitaciones en versiones modernas de Horizon OS.',
      });
    }

    const declaredModFiles = [
      ...(Array.isArray(parsedModJson.modFiles) ? parsedModJson.modFiles : []),
      ...(Array.isArray(parsedModJson.lateModFiles) ? parsedModJson.lateModFiles : []),
    ].map(String);

    if (declaredModFiles.length === 0 && !parsedModJson.isLibrary) {
      issues.push({
        severity: 'warning',
        title: 'Sin archivos modFiles ni lateModFiles declarados',
        detail: 'Si el mod ejecuta código propio, debe listar su archivo lib*.so en modFiles o lateModFiles.',
      });
    }

    if (Array.isArray(parsedModJson.dependencies)) {
      for (const rawDep of parsedModJson.dependencies) {
        const dep = rawDep as { id?: string; downloadIfMissing?: string };
        if (dep?.id === 'scotland2') {
          issues.push({
            severity: 'error',
            title: 'Dependencia "scotland2" en mod.json rompe QuestPatcher',
            detail:
              'scotland2 es el cargador del sistema, no un .qmod descargable. Elimínalo de "dependencies" en mod.json para evitar errores de ZipArchive al importar.',
          });
        } else if (
          dep?.downloadIfMissing &&
          !dep.downloadIfMissing.toLowerCase().endsWith('.qmod')
        ) {
          issues.push({
            severity: 'error',
            title: `URL downloadIfMissing inválida en "${dep.id ?? 'dependencia'}"`,
            detail:
              'downloadIfMissing debe apuntar directamente a un archivo .qmod descargable, nunca a una página web HTML.',
          });
        }
      }
    }

    for (const declared of declaredModFiles) {
      const foundInZip = entries.some((e) => !e.dir && e.name.endsWith(declared));
      if (!foundInZip) {
        issues.push({
          severity: 'error',
          title: `Falta el binario "${declared}" dentro del .qmod`,
          detail: 'mod.json declara este archivo pero no se encuentra empaquetado en el archivo .qmod.',
        });
      }
    }
  }

  if (soFiles.length === 0) {
    issues.push({
      severity: 'warning',
      title: 'No hay librerías nativas (.so) en el archivo',
      detail: 'Asegúrate de compilar con Android NDK antes de instalarlo en Quest 3S.',
    });
  } else {
    for (const so of soFiles) {
      if (so.isArm64) {
        issues.push({
          severity: 'ok',
          title: `${so.name}: binario ARM64 verificado`,
          detail: `Cabecera ELF válida para ${so.architecture} (${(so.sizeBytes / 1024).toFixed(1)} KB).`,
        });
      } else {
        issues.push({
          severity: 'error',
          title: `${so.name}: arquitectura incompatible (${so.architecture})`,
          detail: 'Meta Quest 3S requiere librerías compiladas exclusivamente para arm64-v8a (AArch64).',
        });
      }
    }
  }

  return {
    fileName: file.name,
    fileSizeBytes: file.size,
    entries: entries.sort((a, b) => a.name.localeCompare(b.name)),
    rawModJson,
    parsedModJson,
    soFiles,
    issues,
  };
}

export async function rebuildQmodWithEditedManifest(
  originalFile: File,
  newModJson: string
): Promise<Blob> {
  const buffer = await originalFile.arrayBuffer();
  const zip = await JSZip.loadAsync(buffer);
  zip.file('mod.json', newModJson);
  return zip.generateAsync({ type: 'blob' });
}
