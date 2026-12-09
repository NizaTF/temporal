export interface DiscoveredClassMatch {
  namespaceName: string;
  className: string;
  methods: string[];
  fields: string[];
  category: 'color' | 'cosmetics' | 'player' | 'network';
}

export interface MetadataAnalysisResult {
  sourceType: 'dump.cs' | 'global-metadata.dat';
  fileName: string;
  fileSizeBytes: number;
  metadataVersion?: number;
  totalClassesOrIdentifiers: number;
  classes: DiscoveredClassMatch[];
  relevantIdentifiers: { text: string; category: 'color' | 'cosmetics' | 'player' | 'network' }[];
  relevantLiterals: { text: string; category: 'color' | 'cosmetics' | 'player' | 'network' }[];
}

function classifyText(
  text: string
): 'color' | 'cosmetics' | 'player' | 'network' | null {
  const lower = text.toLowerCase();
  if (
    lower.includes('cosmetic') ||
    lower.includes('wardrobe') ||
    lower.includes('accessory') ||
    lower.includes('accessories') ||
    lower.includes('hat') ||
    lower.includes('crown') ||
    lower.includes('glasses') ||
    lower.includes('equip') ||
    lower.includes('holdable') ||
    lower.includes('badge') ||
    lower.includes('outfit')
  ) {
    return 'cosmetics';
  }
  if (
    lower.includes('color') ||
    lower.includes('colour') ||
    lower.includes('fur') ||
    lower.includes('material') ||
    lower.includes('tagger') ||
    lower.includes('rainbow') ||
    lower.includes('rgb') ||
    lower.includes('redvalue') ||
    lower.includes('greenvalue') ||
    lower.includes('bluevalue')
  ) {
    return 'color';
  }
  if (
    lower.includes('photon') ||
    lower.includes('customproperties') ||
    lower.includes('pun') ||
    lower.includes('rpc')
  ) {
    return 'network';
  }
  if (
    lower.includes('locomotion') ||
    lower.includes('vrrig') ||
    lower.includes('gorillaplayer') ||
    lower === 'player' ||
    lower.includes('playercontroller') ||
    lower.includes('handtransform')
  ) {
    return 'player';
  }
  return null;
}

export function parseDumpCsForGillaHooks(dumpContent: string): DiscoveredClassMatch[] {
  const results: DiscoveredClassMatch[] = [];
  const lines = dumpContent.split(/\r?\n/);

  let currentNamespace = '';
  let currentClass = '';
  let currentMethods: string[] = [];
  let currentFields: string[] = [];

  const flushClass = () => {
    if (!currentClass) return;
    const combined = `${currentNamespace} ${currentClass} ${currentMethods.join(' ')} ${currentFields.join(' ')}`;
    const category =
      classifyText(currentClass) ??
      classifyText(currentNamespace) ??
      classifyText(combined);

    if (category) {
      results.push({
        namespaceName: currentNamespace,
        className: currentClass,
        methods: currentMethods.slice(0, 24),
        fields: currentFields.slice(0, 20),
        category,
      });
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    if (line.startsWith('// Namespace:')) {
      flushClass();
      currentNamespace = line.replace('// Namespace:', '').trim();
      currentClass = '';
      currentMethods = [];
      currentFields = [];
      continue;
    }

    const classMatch = line.match(
      /^(?:public|internal|private|sealed|abstract|static|\s)*(?:class|struct)\s+([A-Za-z0-9_`]+)/
    );
    if (classMatch) {
      flushClass();
      currentClass = classMatch[1];
      currentMethods = [];
      currentFields = [];
      continue;
    }

    if (currentClass) {
      const methodMatch = line.match(
        /^(?:public|private|internal|protected|static|virtual|override|extern|\s)+[A-Za-z0-9_<>\[\].,]+\s+([A-Za-z0-9_]+)\s*\(/
      );
      if (methodMatch) {
        const mName = methodMatch[1];
        if (!currentMethods.includes(mName)) {
          currentMethods.push(mName);
        }
        continue;
      }

      const fieldMatch = line.match(
        /^(?:public|private|internal|protected|static|readonly|\s)+[A-Za-z0-9_<>\[\].,]+\s+([A-Za-z0-9_]+);\s*\/\/\s*0x/
      );
      if (fieldMatch) {
        const fName = fieldMatch[1];
        if (!currentFields.includes(fName)) {
          currentFields.push(fName);
        }
      }
    }
  }

  flushClass();
  return results;
}

export function analyzeDumpCsFile(
  fileName: string,
  fileSizeBytes: number,
  content: string
): MetadataAnalysisResult {
  const classes = parseDumpCsForGillaHooks(content);
  return {
    sourceType: 'dump.cs',
    fileName,
    fileSizeBytes,
    totalClassesOrIdentifiers: classes.length,
    classes,
    relevantIdentifiers: [],
    relevantLiterals: [],
  };
}

export function analyzeGlobalMetadataBuffer(
  fileName: string,
  buffer: ArrayBuffer
): MetadataAnalysisResult {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  if (buffer.byteLength < 32) {
    throw new Error('Archivo demasiado pequeño para ser global-metadata.dat.');
  }

  let baseOffset = 0;
  const sanity = view.getUint32(0, true);
  if (sanity !== 0xfab11baf) {
    // Algunas envolturas (como GMW1 = 0x31574D47 en GILLA VR) anteponen cabecera o cifran en disco
    let foundOffset = -1;
    const scanLimit = Math.min(bytes.length - 32, 2048);
    for (let off = 4; off <= scanLimit; off += 4) {
      if (view.getUint32(off, true) === 0xfab11baf) {
        foundOffset = off;
        break;
      }
    }
    if (foundOffset !== -1) {
      baseOffset = foundOffset;
    } else if (sanity === 0x31574d47) {
      throw new Error(
        'GILLA VR cifra global-metadata.dat en disco con la cabecera "GMW1" (0x31574D47). ' +
          'Para saltarlo sin herramientas externas: instala el .qmod actualizado en tu Quest 3S, abre el juego una vez (el mod volcará las clases ya descifradas de la RAM a gilla_runtime_dump.cs), ejecuta extract-gilla.bat y arrastra aquí ese gilla_runtime_dump.cs.'
      );
    } else {
      throw new Error(
        `Cabecera inválida (0x${sanity.toString(16).toUpperCase()}). Se esperaba global-metadata.dat de Unity IL2CPP (0xFAB11BAF).`
      );
    }
  }

  const version = view.getInt32(baseOffset + 4, true);
  const stringLiteralOffset = baseOffset + view.getUint32(baseOffset + 8, true);
  const stringLiteralSize = view.getUint32(baseOffset + 12, true);
  const stringLiteralDataOffset = baseOffset + view.getUint32(baseOffset + 16, true);
  const stringLiteralDataSize = view.getUint32(baseOffset + 20, true);
  const stringOffset = baseOffset + view.getUint32(baseOffset + 24, true);
  const stringSize = view.getUint32(baseOffset + 28, true);

  const decoder = new TextDecoder('utf-8', { fatal: false });
  const relevantIdentifiers: MetadataAnalysisResult['relevantIdentifiers'] = [];
  const seenIds = new Set<string>();
  let totalIds = 0;

  if (stringOffset + stringSize <= bytes.length) {
    let start = stringOffset;
    const end = stringOffset + stringSize;
    for (let i = stringOffset; i < end; i++) {
      if (bytes[i] === 0) {
        const len = i - start;
        if (len >= 3 && len <= 96) {
          totalIds++;
          const text = decoder.decode(bytes.subarray(start, i)).trim();
          if (text && /^[A-Za-z0-9_.<>`]+$/.test(text)) {
            const cat = classifyText(text);
            if (cat && !seenIds.has(text)) {
              seenIds.add(text);
              if (relevantIdentifiers.length < 400) {
                relevantIdentifiers.push({ text, category: cat });
              }
            }
          }
        }
        start = i + 1;
      }
    }
  }

  const relevantLiterals: MetadataAnalysisResult['relevantLiterals'] = [];
  const seenLits = new Set<string>();

  if (
    stringLiteralOffset + stringLiteralSize <= bytes.length &&
    stringLiteralDataOffset + stringLiteralDataSize <= bytes.length
  ) {
    const entryCount = Math.floor(stringLiteralSize / 8);
    for (let i = 0; i < entryCount; i++) {
      const entryOffset = stringLiteralOffset + i * 8;
      const litLength = view.getUint32(entryOffset, true);
      const dataIndex = view.getUint32(entryOffset + 4, true);
      if (
        litLength >= 3 &&
        litLength <= 80 &&
        stringLiteralDataOffset + dataIndex + litLength <= bytes.length
      ) {
        const text = decoder
          .decode(
            bytes.subarray(
              stringLiteralDataOffset + dataIndex,
              stringLiteralDataOffset + dataIndex + litLength
            )
          )
          .trim();
        if (text && !/[\x00-\x1F]/.test(text)) {
          const cat = classifyText(text);
          if (cat && !seenLits.has(text)) {
            seenLits.add(text);
            if (relevantLiterals.length < 300) {
              relevantLiterals.push({ text, category: cat });
            }
          }
        }
      }
    }
  }

  return {
    sourceType: 'global-metadata.dat',
    fileName,
    fileSizeBytes: buffer.byteLength,
    metadataVersion: version,
    totalClassesOrIdentifiers: totalIds,
    classes: [],
    relevantIdentifiers,
    relevantLiterals,
  };
}
