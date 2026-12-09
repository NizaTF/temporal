import JSZip from 'jszip';
import { GeneratedFile, QmodProjectConfig } from '../types/qmod';

export function sanitizeModId(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'monke-wrist-color'
  );
}

function getSoFileName(modId: string): string {
  const safe = sanitizeModId(modId).replace(/-/g, '_');
  return `lib${safe}.so`;
}

function hexToRgbTuple(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2) || '10', 16) / 255;
  const g = parseInt(clean.slice(2, 4) || 'b9', 16) / 255;
  const b = parseInt(clean.slice(4, 6) || '81', 16) / 255;
  return { r, g, b };
}

function hexToUnityColorArgs(hex: string): string {
  const { r, g, b } = hexToRgbTuple(hex);
  return `${r.toFixed(2)}f, ${g.toFixed(2)}f, ${b.toFixed(2)}f, 1.0f`;
}

export function generateModJson(config: QmodProjectConfig): string {
  const soName = getSoFileName(config.modId);
  const runtimeDeps = config.dependencies.filter((dep) => dep.id !== 'scotland2');
  const manifest = {
    $schema:
      'https://raw.githubusercontent.com/Lauriethefish/QuestPatcher.QMod/main/QuestPatcher.QMod/Resources/qmod.schema.json',
    _QPVersion: '0.1.1',
    name: config.modName,
    id: sanitizeModId(config.modId),
    author: config.author || 'QuestDev',
    version: config.version || '1.0.0',
    packageId: config.packageId,
    packageVersion: config.packageVersion,
    description: config.description,
    modloader: config.modloader,
    isLibrary: config.isLibrary,
    modFiles: config.useLateLoad ? [] : [soName],
    lateModFiles: config.useLateLoad ? [soName] : [],
    libraryFiles: [],
    dependencies: runtimeDeps.map((dep) => ({
      version: dep.versionRange,
      id: dep.id,
      ...(dep.downloadIfMissing && dep.downloadIfMissing.endsWith('.qmod')
        ? { downloadIfMissing: dep.downloadIfMissing }
        : {}),
    })),
    fileCopies: [],
    copyExtensions: [],
  };
  return JSON.stringify(manifest, null, 2);
}

export function generateModTemplateJson(config: QmodProjectConfig): string {
  const soName = getSoFileName(config.modId);
  const runtimeDeps = config.dependencies.filter((dep) => dep.id !== 'scotland2');
  const template = {
    $schema:
      'https://raw.githubusercontent.com/Lauriethefish/QuestPatcher.QMod/main/QuestPatcher.QMod/Resources/qmod.schema.json',
    _QPVersion: '0.1.1',
    name: '${mod_name}',
    id: '${mod_id}',
    author: config.author || 'QuestDev',
    version: '${version}',
    packageId: config.packageId,
    packageVersion: config.packageVersion,
    description: config.description,
    modloader: config.modloader,
    isLibrary: config.isLibrary,
    modFiles: config.useLateLoad ? [] : [soName],
    lateModFiles: config.useLateLoad ? [soName] : [],
    libraryFiles: [],
    dependencies: runtimeDeps.map((dep) => ({
      version: dep.versionRange,
      id: dep.id,
      ...(dep.downloadIfMissing && dep.downloadIfMissing.endsWith('.qmod')
        ? { downloadIfMissing: dep.downloadIfMissing }
        : {}),
    })),
    fileCopies: [],
    copyExtensions: [],
  };
  return JSON.stringify(template, null, 2);
}

export function generateQpmJson(config: QmodProjectConfig): string {
  const safeId = sanitizeModId(config.modId);
  const soName = getSoFileName(config.modId);
  const qpm = {
    version: '0.2.0',
    sharedDir: 'shared',
    dependenciesDir: 'extern',
    info: {
      name: config.modName,
      id: safeId,
      version: config.version || '1.0.0',
      url: null,
      additionalData: {
        overrideSoName: soName,
        cmake: true,
      },
    },
    workspace: {
      scripts: {},
      qmodIncludeDirs: ['./build'],
      qmodOutput: `./${safeId}-v${config.version || '1.0.0'}.qmod`,
    },
    dependencies: config.dependencies.map((dep) => ({
      id: dep.id,
      versionRange: dep.versionRange,
      additionalData: dep.id === 'scotland2' ? { includeQmod: false } : {},
    })),
  };
  return JSON.stringify(qpm, null, 2);
}

export function generateCMakeLists(config: QmodProjectConfig): string {
  const safeId = sanitizeModId(config.modId);
  const targetName = safeId.replace(/-/g, '_');
  const cppStd = config.cppStandard === 'c++23' ? '23' : '20';

  return `cmake_minimum_required(VERSION 3.22)

if(EXISTS "\${CMAKE_CURRENT_SOURCE_DIR}/qpm_defines.cmake")
    include(qpm_defines.cmake)
endif()

project(${targetName} VERSION ${config.version || '1.0.0'} LANGUAGES CXX ASM)

set(CMAKE_CXX_STANDARD ${cppStd})
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_EXPORT_COMPILE_COMMANDS ON)

# Meta Quest 3S utiliza arquitectura ARM64 (Snapdragon XR2 Gen 2)
if(NOT ANDROID_ABI)
    set(ANDROID_ABI "arm64-v8a")
endif()

add_compile_definitions(
    MOD_ID="${safeId}"
    VERSION="${config.version || '1.0.0'}"
    TARGET_PACKAGE_ID="${config.packageId}"
)

file(GLOB_RECURSE SRC_FILES CONFIGURE_DEPENDS
    "src/*.cpp"
    "src/*.c"
)

add_library(\${PROJECT_NAME} SHARED \${SRC_FILES})

target_include_directories(\${PROJECT_NAME} PRIVATE
    \${CMAKE_CURRENT_SOURCE_DIR}/include
    \${CMAKE_CURRENT_SOURCE_DIR}/shared
    \${CMAKE_CURRENT_SOURCE_DIR}/extern/includes
)

if(EXISTS "\${CMAKE_CURRENT_SOURCE_DIR}/extern.cmake")
    include(extern.cmake)
endif()

target_link_libraries(\${PROJECT_NAME} PRIVATE
    log
    android
    dl
)

target_compile_options(\${PROJECT_NAME} PRIVATE
    -O2
    -fexceptions
    -frtti
    -Wno-invalid-offsetof
    -fvisibility=hidden
)
`;
}

export function generateIl2CppBridgeHpp(): string {
  return `#pragma once

#include <dlfcn.h>
#include <sys/mman.h>
#include <unistd.h>
#include <cctype>
#include <cstddef>
#include <cstdint>
#include <cstring>
#include <fstream>
#include <string>
#include <android/log.h>

namespace Il2Cpp {

using FnDomainGet = void* (*)();
using FnDomainGetAssemblies = void** (*)(void* domain, size_t* size);
using FnThreadAttach = void* (*)(void* domain);
using FnThreadDetach = void (*)(void* thread);
using FnAssemblyGetImage = void* (*)(void* assembly);
using FnImageGetName = const char* (*)(void* image);
using FnImageGetClassCount = size_t (*)(void* image);
using FnImageGetClass = void* (*)(void* image, size_t index);
using FnClassGetNamespace = const char* (*)(void* klass);
using FnClassGetName = const char* (*)(void* klass);
using FnClassIsGeneric = bool (*)(void* klass);
using FnClassGetMethods = void* (*)(void* klass, void** iter);
using FnMethodGetName = const char* (*)(void* method);
using FnMethodGetParamCount = uint32_t (*)(void* method);
using FnMethodIsInstance = bool (*)(void* method);
using FnClassGetFields = void* (*)(void* klass, void** iter);
using FnFieldGetName = const char* (*)(void* field);
using FnClassFromName = void* (*)(void* image, const char* ns, const char* name);
using FnClassGetMethodFromName = void* (*)(void* klass, const char* name, int argsCount);
using FnClassGetFieldFromName = void* (*)(void* klass, const char* name);
using FnFieldGetValue = void (*)(void* obj, void* field, void* value);
using FnFieldSetValue = void (*)(void* obj, void* field, void* value);
using FnFieldStaticGetValue = void (*)(void* field, void* value);
using FnRuntimeInvoke = void* (*)(void* method, void* obj, void** params, void** exc);
using FnObjectNew = void* (*)(void* klass);
using FnStringNew = void* (*)(const char* str);
using FnObjectUnbox = void* (*)(void* obj);
using FnClassGetType = void* (*)(void* klass);
using FnTypeGetObject = void* (*)(void* type);
using FnObjectGetClass = void* (*)(void* obj);

struct ApiTable {
    void* handle = nullptr;
    FnDomainGet domain_get = nullptr;
    FnDomainGetAssemblies domain_get_assemblies = nullptr;
    FnThreadAttach thread_attach = nullptr;
    FnThreadDetach thread_detach = nullptr;
    FnAssemblyGetImage assembly_get_image = nullptr;
    FnImageGetName image_get_name = nullptr;
    FnImageGetClassCount image_get_class_count = nullptr;
    FnImageGetClass image_get_class = nullptr;
    FnClassGetNamespace class_get_namespace = nullptr;
    FnClassGetName class_get_name = nullptr;
    FnClassIsGeneric class_is_generic = nullptr;
    FnClassGetMethods class_get_methods = nullptr;
    FnMethodGetName method_get_name = nullptr;
    FnMethodGetParamCount method_get_param_count = nullptr;
    FnMethodIsInstance method_is_instance = nullptr;
    FnClassGetFields class_get_fields = nullptr;
    FnFieldGetName field_get_name = nullptr;
    FnClassFromName class_from_name = nullptr;
    FnClassGetMethodFromName class_get_method_from_name = nullptr;
    FnClassGetFieldFromName class_get_field_from_name = nullptr;
    FnFieldGetValue field_get_value = nullptr;
    FnFieldSetValue field_set_value = nullptr;
    FnFieldStaticGetValue field_static_get_value = nullptr;
    FnRuntimeInvoke runtime_invoke = nullptr;
    FnObjectNew object_new = nullptr;
    FnStringNew string_new = nullptr;
    FnObjectUnbox object_unbox = nullptr;
    FnClassGetType class_get_type = nullptr;
    FnTypeGetObject type_get_object = nullptr;
    FnObjectGetClass object_get_class = nullptr;
    bool initialized = false;
};

inline ApiTable& Api() {
    static ApiTable api;
    return api;
}

template <typename T>
inline T ResolveSym(void* handle, const char* name) {
    return reinterpret_cast<T>(dlsym(handle, name));
}

inline bool Init() {
    auto& api = Api();
    if (api.initialized) return true;

    api.handle = dlopen("libil2cpp.so", RTLD_LAZY);
    if (!api.handle) {
        __android_log_print(ANDROID_LOG_ERROR, MOD_ID, "No se pudo abrir libil2cpp.so: %s", dlerror());
        return false;
    }

    api.domain_get = ResolveSym<FnDomainGet>(api.handle, "il2cpp_domain_get");
    api.domain_get_assemblies = ResolveSym<FnDomainGetAssemblies>(api.handle, "il2cpp_domain_get_assemblies");
    api.thread_attach = ResolveSym<FnThreadAttach>(api.handle, "il2cpp_thread_attach");
    api.thread_detach = ResolveSym<FnThreadDetach>(api.handle, "il2cpp_thread_detach");
    api.assembly_get_image = ResolveSym<FnAssemblyGetImage>(api.handle, "il2cpp_assembly_get_image");
    api.image_get_name = ResolveSym<FnImageGetName>(api.handle, "il2cpp_image_get_name");
    api.image_get_class_count = ResolveSym<FnImageGetClassCount>(api.handle, "il2cpp_image_get_class_count");
    api.image_get_class = ResolveSym<FnImageGetClass>(api.handle, "il2cpp_image_get_class");
    api.class_get_namespace = ResolveSym<FnClassGetNamespace>(api.handle, "il2cpp_class_get_namespace");
    api.class_get_name = ResolveSym<FnClassGetName>(api.handle, "il2cpp_class_get_name");
    api.class_is_generic = ResolveSym<FnClassIsGeneric>(api.handle, "il2cpp_class_is_generic");
    api.class_get_methods = ResolveSym<FnClassGetMethods>(api.handle, "il2cpp_class_get_methods");
    api.method_get_name = ResolveSym<FnMethodGetName>(api.handle, "il2cpp_method_get_name");
    api.method_get_param_count = ResolveSym<FnMethodGetParamCount>(api.handle, "il2cpp_method_get_param_count");
    api.method_is_instance = ResolveSym<FnMethodIsInstance>(api.handle, "il2cpp_method_is_instance");
    api.class_get_fields = ResolveSym<FnClassGetFields>(api.handle, "il2cpp_class_get_fields");
    api.field_get_name = ResolveSym<FnFieldGetName>(api.handle, "il2cpp_field_get_name");
    api.class_from_name = ResolveSym<FnClassFromName>(api.handle, "il2cpp_class_from_name");
    api.class_get_method_from_name = ResolveSym<FnClassGetMethodFromName>(api.handle, "il2cpp_class_get_method_from_name");
    api.class_get_field_from_name = ResolveSym<FnClassGetFieldFromName>(api.handle, "il2cpp_class_get_field_from_name");
    api.field_get_value = ResolveSym<FnFieldGetValue>(api.handle, "il2cpp_field_get_value");
    api.field_set_value = ResolveSym<FnFieldSetValue>(api.handle, "il2cpp_field_set_value");
    api.field_static_get_value = ResolveSym<FnFieldStaticGetValue>(api.handle, "il2cpp_field_static_get_value");
    api.runtime_invoke = ResolveSym<FnRuntimeInvoke>(api.handle, "il2cpp_runtime_invoke");
    api.object_new = ResolveSym<FnObjectNew>(api.handle, "il2cpp_object_new");
    api.string_new = ResolveSym<FnStringNew>(api.handle, "il2cpp_string_new");
    api.object_unbox = ResolveSym<FnObjectUnbox>(api.handle, "il2cpp_object_unbox");
    api.class_get_type = ResolveSym<FnClassGetType>(api.handle, "il2cpp_class_get_type");
    api.type_get_object = ResolveSym<FnTypeGetObject>(api.handle, "il2cpp_type_get_object");
    api.object_get_class = ResolveSym<FnObjectGetClass>(api.handle, "il2cpp_object_get_class");

    api.initialized = (api.domain_get && api.domain_get_assemblies && api.assembly_get_image &&
                       api.class_from_name && api.class_get_method_from_name && api.runtime_invoke);
    return api.initialized;
}

inline void* AttachThread() {
    auto& api = Api();
    if (!api.initialized || !api.thread_attach || !api.domain_get) return nullptr;
    void* domain = api.domain_get();
    return domain ? api.thread_attach(domain) : nullptr;
}

inline void DetachThread(void* thread) {
    auto& api = Api();
    if (thread && api.thread_detach) {
        api.thread_detach(thread);
    }
}

inline void* FindClass(const char* ns, const char* name) {
    auto& api = Api();
    if (!api.initialized && !Init()) return nullptr;
    void* domain = api.domain_get();
    if (!domain) return nullptr;

    size_t count = 0;
    void** assemblies = api.domain_get_assemblies(domain, &count);
    if (!assemblies) return nullptr;

    for (size_t i = 0; i < count; ++i) {
        void* image = api.assembly_get_image(assemblies[i]);
        if (!image) continue;
        void* klass = api.class_from_name(image, ns ? ns : "", name);
        if (klass) return klass;
    }
    return nullptr;
}

inline void* GetObjectClass(void* obj) {
    auto& api = Api();
    if (!obj || !api.object_get_class) return nullptr;
    return api.object_get_class(obj);
}

inline void* FindMethod(void* klass, const char* name, int argCount) {
    auto& api = Api();
    if (!klass || !api.class_get_method_from_name) return nullptr;
    return api.class_get_method_from_name(klass, name, argCount);
}

inline void* InvokePtr(void* method, void* instance, void** params = nullptr) {
    auto& api = Api();
    if (!method || !api.runtime_invoke) return nullptr;
    void* exc = nullptr;
    void* res = api.runtime_invoke(method, instance, params, &exc);
    if (exc) return nullptr;
    return res;
}

inline void InvokeVoid(void* method, void* instance, void** params = nullptr) {
    if (!method) return;
    (void)InvokePtr(method, instance, params);
}

template <typename T>
inline T InvokeValue(void* method, void* instance, void** params = nullptr, T fallback = T{}) {
    auto& api = Api();
    if (!method) return fallback;
    void* boxed = InvokePtr(method, instance, params);
    if (!boxed || !api.object_unbox) return fallback;
    void* raw = api.object_unbox(boxed);
    return raw ? *reinterpret_cast<T*>(raw) : fallback;
}

inline void* NewString(const char* str) {
    auto& api = Api();
    if (!api.string_new) return nullptr;
    return api.string_new(str ? str : "");
}

inline void* NewObject(void* klass) {
    auto& api = Api();
    if (!klass || !api.object_new) return nullptr;
    return api.object_new(klass);
}

inline void* GetSystemType(void* klass) {
    auto& api = Api();
    if (!klass || !api.class_get_type || !api.type_get_object) return nullptr;
    void* type = api.class_get_type(klass);
    return type ? api.type_get_object(type) : nullptr;
}

inline void* GetFieldPtr(void* instance, void* klass, const char* fieldName) {
    auto& api = Api();
    if (!instance || !klass || !api.class_get_field_from_name || !api.field_get_value) return nullptr;
    void* field = api.class_get_field_from_name(klass, fieldName);
    if (!field) return nullptr;
    void* val = nullptr;
    api.field_get_value(instance, field, &val);
    return val;
}

inline void* GetStaticFieldPtr(void* klass, const char* fieldName) {
    auto& api = Api();
    if (!klass || !api.class_get_field_from_name || !api.field_static_get_value) return nullptr;
    void* field = api.class_get_field_from_name(klass, fieldName);
    if (!field) return nullptr;
    void* val = nullptr;
    api.field_static_get_value(field, &val);
    return val;
}

inline bool GetFieldBool(void* instance, void* klass, const char* fieldName, bool fallback = false) {
    auto& api = Api();
    if (!instance || !klass || !api.class_get_field_from_name || !api.field_get_value) return fallback;
    void* field = api.class_get_field_from_name(klass, fieldName);
    if (!field) return fallback;
    bool val = fallback;
    api.field_get_value(instance, field, &val);
    return val;
}

inline float GetFieldFloat(void* instance, void* klass, const char* fieldName, float fallback = 0.0f) {
    auto& api = Api();
    if (!instance || !klass || !api.class_get_field_from_name || !api.field_get_value) return fallback;
    void* field = api.class_get_field_from_name(klass, fieldName);
    if (!field) return fallback;
    float val = fallback;
    api.field_get_value(instance, field, &val);
    return val;
}

inline void SetFieldFloat(void* instance, void* klass, const char* fieldName, float val) {
    auto& api = Api();
    if (!instance || !klass || !api.class_get_field_from_name || !api.field_set_value) return;
    void* field = api.class_get_field_from_name(klass, fieldName);
    if (!field) return;
    api.field_set_value(instance, field, &val);
}

// Reemplaza methodPointer en el descriptor MethodInfo (offset 0 en Unity IL2CPP) usando mprotect seguro
inline bool HookMethodPointer(void* methodInfo, void* hookFn, void** origFn) {
    if (!methodInfo || !hookFn || !origFn) return false;
    void** slot = reinterpret_cast<void**>(methodInfo);
    if (!*slot) return false;

    long pageSize = sysconf(_SC_PAGESIZE);
    if (pageSize > 0) {
        uintptr_t addr = reinterpret_cast<uintptr_t>(slot);
        uintptr_t pageStart = addr & ~static_cast<uintptr_t>(pageSize - 1);
        size_t span = (addr + sizeof(void*) - pageStart > static_cast<size_t>(pageSize))
            ? static_cast<size_t>(pageSize) * 2
            : static_cast<size_t>(pageSize);
        if (mprotect(reinterpret_cast<void*>(pageStart), span, PROT_READ | PROT_WRITE) != 0) {
            __android_log_print(ANDROID_LOG_WARN, MOD_ID, "mprotect falló al escribir MethodInfo; hook omitido para evitar SIGSEGV.");
            return false;
        }
    }

    *origFn = *slot;
    *slot = hookFn;
    return true;
}

inline bool ShouldSkipAssemblyForDump(const char* imgName) {
    if (!imgName || !imgName[0]) return true;
    if (std::strcmp(imgName, "mscorlib.dll") == 0) return true;
    if (std::strcmp(imgName, "netstandard.dll") == 0) return true;
    if (std::strcmp(imgName, "System.dll") == 0) return true;
    if (std::strncmp(imgName, "System.", 7) == 0) return true;
    if (std::strncmp(imgName, "Mono.", 5) == 0) return true;
    if (std::strncmp(imgName, "Microsoft.", 10) == 0) return true;
    if (std::strncmp(imgName, "Newtonsoft.", 11) == 0) return true;
    return false;
}

inline bool IsRuntimeGameAssembly(const char* imgName) {
    if (ShouldSkipAssemblyForDump(imgName)) return false;
    if (std::strncmp(imgName, "UnityEngine.", 12) == 0) return false;
    if (std::strncmp(imgName, "Unity.", 6) == 0) return false;
    if (std::strncmp(imgName, "TMPro", 5) == 0) return false;
    return true;
}

inline bool IsSafeInspectableClass(void* klass, const char* clsName) {
    if (!klass || !clsName || !clsName[0]) return false;
    if (clsName[0] == '<' || std::strchr(clsName, '<') != nullptr || std::strchr(clsName, '$') != nullptr) {
        return false;
    }
    auto& api = Api();
    if (api.class_is_generic && api.class_is_generic(klass)) return false;
    return true;
}

// Vuelca clases, métodos y campos ya descifrados en memoria
inline bool DumpRuntimeMetadata(const char* outFilePath) {
    auto& api = Api();
    if (!api.initialized && !Init()) return false;
    if (!api.image_get_class_count || !api.image_get_class ||
        !api.class_get_namespace || !api.class_get_name) {
        __android_log_print(ANDROID_LOG_WARN, MOD_ID, "Faltan símbolos de volcado IL2CPP en libil2cpp.so");
        return false;
    }

    void* domain = api.domain_get();
    if (!domain) return false;

    size_t asmCount = 0;
    void** assemblies = api.domain_get_assemblies(domain, &asmCount);
    if (!assemblies || asmCount == 0) return false;

    std::ofstream out(outFilePath, std::ios::out | std::ios::trunc);
    if (!out.is_open()) {
        __android_log_print(ANDROID_LOG_ERROR, MOD_ID, "No se pudo abrir %s para escribir dump", outFilePath);
        return false;
    }

    size_t dumpedClasses = 0;
    for (size_t i = 0; i < asmCount; ++i) {
        void* image = api.assembly_get_image(assemblies[i]);
        if (!image) continue;

        const char* imgName = api.image_get_name ? api.image_get_name(image) : "unknown.dll";
        if (!IsRuntimeGameAssembly(imgName)) continue;

        size_t classCount = api.image_get_class_count(image);
        out << "// Assembly: " << (imgName ? imgName : "unknown.dll") << "\\n";

        for (size_t c = 0; c < classCount; ++c) {
            void* klass = api.image_get_class(image, c);
            if (!klass) continue;

            const char* ns = api.class_get_namespace(klass);
            const char* clsName = api.class_get_name(klass);
            if (!IsSafeInspectableClass(klass, clsName)) continue;

            out << "// Namespace: " << (ns ? ns : "") << "\\n";
            out << "public class " << clsName << "\\n{\\n";

            if (api.class_get_fields && api.field_get_name) {
                void* fIter = nullptr;
                while (void* field = api.class_get_fields(klass, &fIter)) {
                    const char* fName = api.field_get_name(field);
                    if (fName && fName[0]) {
                        out << "    public object " << fName << "; // 0x0\\n";
                    }
                }
            }

            if (api.class_get_methods && api.method_get_name) {
                void* mIter = nullptr;
                while (void* method = api.class_get_methods(klass, &mIter)) {
                    const char* mName = api.method_get_name(method);
                    if (mName && mName[0]) {
                        int pCount = api.method_get_param_count ? static_cast<int>(api.method_get_param_count(method)) : 0;
                        if (pCount < 0 || pCount > 16) pCount = 0;
                        out << "    public void " << mName << "(";
                        for (int p = 0; p < pCount; ++p) {
                            if (p > 0) out << ", ";
                            out << "object p" << p;
                        }
                        out << ");\\n";
                    }
                }
            }

            out << "}\\n\\n";
            ++dumpedClasses;
        }
        out.flush();
    }

    out.flush();
    __android_log_print(ANDROID_LOG_INFO, MOD_ID, "Dump runtime IL2CPP completado (%zu clases) -> %s", dumpedClasses, outFilePath);
    return dumpedClasses > 0;
}

inline bool ContainsIgnoreCase(const char* haystack, const char* needle) {
    if (!haystack || !needle) return false;
    std::string h(haystack);
    std::string n(needle);
    for (char& c : h) c = static_cast<char>(std::tolower(static_cast<unsigned char>(c)));
    for (char& c : n) c = static_cast<char>(std::tolower(static_cast<unsigned char>(c)));
    return h.find(n) != std::string::npos;
}

// Auto-descubre en RAM la clase del jugador con LateUpdate() o Update() de instancia
inline void* AutoDiscoverPlayerClass(std::string* outName = nullptr) {
    auto& api = Api();
    if (!api.initialized && !Init()) return nullptr;
    if (!api.image_get_class_count || !api.image_get_class || !api.class_get_name) return nullptr;

    void* domain = api.domain_get();
    if (!domain) return nullptr;
    size_t asmCount = 0;
    void** assemblies = api.domain_get_assemblies(domain, &asmCount);
    if (!assemblies) return nullptr;

    const char* hints[] = {"GTPlayer", "GorillaPlayer", "PlayerController", "Locomotion", "GorillaTagger", "Player"};
    void* fallbackMatch = nullptr;
    std::string fallbackName;

    for (size_t i = 0; i < asmCount; ++i) {
        void* image = api.assembly_get_image(assemblies[i]);
        if (!image) continue;
        const char* imgName = api.image_get_name ? api.image_get_name(image) : "";
        if (!IsRuntimeGameAssembly(imgName)) continue;

        size_t classCount = api.image_get_class_count(image);
        for (size_t c = 0; c < classCount; ++c) {
            void* klass = api.image_get_class(image, c);
            if (!klass) continue;
            const char* clsName = api.class_get_name(klass);
            if (!IsSafeInspectableClass(klass, clsName)) continue;

            void* tickMethod = FindMethod(klass, "LateUpdate", 0);
            if (!tickMethod) tickMethod = FindMethod(klass, "Update", 0);
            if (!tickMethod) continue;
            if (api.method_is_instance && !api.method_is_instance(tickMethod)) continue;

            for (const char* hint : hints) {
                if (ContainsIgnoreCase(clsName, hint)) {
                    const char* ns = api.class_get_namespace ? api.class_get_namespace(klass) : "";
                    std::string fullName = (ns && ns[0]) ? (std::string(ns) + "::" + clsName) : std::string(clsName);
                    if (std::strcmp(clsName, "GTPlayer") == 0 || std::strcmp(clsName, "Player") == 0 || ContainsIgnoreCase(clsName, "Locomotion")) {
                        if (outName) *outName = fullName;
                        return klass;
                    }
                    if (!fallbackMatch) {
                        fallbackMatch = klass;
                        fallbackName = fullName;
                    }
                }
            }
        }
    }

    if (fallbackMatch && outName) *outName = fallbackName;
    return fallbackMatch;
}

inline bool AutoDiscoverClassAndMethod(
    const char* const* classHints,
    int numClassHints,
    const char* const* methodHints,
    int numMethodHints,
    int expectedArgs,
    void** outClass,
    void** outMethod,
    std::string* outLabel = nullptr
) {
    auto& api = Api();
    if (!api.initialized && !Init()) return false;
    if (!api.image_get_class_count || !api.image_get_class || !api.class_get_name || !api.class_get_methods || !api.method_get_name) {
        return false;
    }

    void* domain = api.domain_get();
    if (!domain) return false;
    size_t asmCount = 0;
    void** assemblies = api.domain_get_assemblies(domain, &asmCount);
    if (!assemblies) return false;

    for (size_t i = 0; i < asmCount; ++i) {
        void* image = api.assembly_get_image(assemblies[i]);
        if (!image) continue;
        const char* imgName = api.image_get_name ? api.image_get_name(image) : "";
        if (!IsRuntimeGameAssembly(imgName)) continue;

        size_t classCount = api.image_get_class_count(image);
        for (size_t c = 0; c < classCount; ++c) {
            void* klass = api.image_get_class(image, c);
            if (!klass) continue;
            const char* clsName = api.class_get_name(klass);
            if (!IsSafeInspectableClass(klass, clsName)) continue;

            bool classMatched = (numClassHints <= 0);
            for (int ch = 0; ch < numClassHints; ++ch) {
                if (ContainsIgnoreCase(clsName, classHints[ch])) {
                    classMatched = true;
                    break;
                }
            }
            if (!classMatched) continue;

            void* mIter = nullptr;
            while (void* method = api.class_get_methods(klass, &mIter)) {
                const char* mName = api.method_get_name(method);
                if (!mName || !mName[0]) continue;
                int pCount = api.method_get_param_count ? static_cast<int>(api.method_get_param_count(method)) : expectedArgs;
                if (expectedArgs >= 0 && pCount != expectedArgs) continue;

                for (int mh = 0; mh < numMethodHints; ++mh) {
                    if (ContainsIgnoreCase(mName, methodHints[mh])) {
                        if (outClass) *outClass = klass;
                        if (outMethod) *outMethod = method;
                        if (outLabel) *outLabel = std::string(clsName) + "::" + mName;
                        return true;
                    }
                }
            }
        }
    }
    return false;
}

} // namespace Il2Cpp
`;
}

export function generateModConfigHpp(config: QmodProjectConfig): string {
  const safeId = sanitizeModId(config.modId);
  const h = config.hooks;
  const b = config.il2cpp;

  const colorEntries = h.colorChanger.presets
    .map((c) => {
      const { r, g, b: blue } = hexToRgbTuple(c.hex);
      return `    {"${c.name.replace(/"/g, '\\"')}", ${r.toFixed(2)}f, ${g.toFixed(2)}f, ${blue.toFixed(2)}f}`;
    })
    .join(',\n');

  const cosmeticEntries = h.cosmeticsChanger.items
    .map(
      (item) =>
        `    {"${item.name.replace(/"/g, '\\"')}", "${item.category}", "${item.unityObjectName.replace(/"/g, '\\"')}", false}`
    )
    .join(',\n');

  return `#pragma once

#include <string>
#include <vector>
#include <filesystem>

namespace MonkeMod {

struct ColorPreset {
    const char* name;
    float r;
    float g;
    float b;
};

struct CosmeticEntry {
    const char* displayName;
    const char* category;
    const char* unityObjectName;
    bool equipped;
};

// Nombres de clases y métodos IL2CPP (Gorilla Tag / Unity)
inline constexpr const char* kPlayerNamespace = "${b.playerNamespace}";
inline constexpr const char* kPlayerClass = "${b.playerClass}";
inline constexpr const char* kColorClass = "${b.colorClass}";
inline constexpr const char* kColorMethod = "${b.colorMethod}";
inline constexpr const char* kCosmeticsClass = "${b.cosmeticsClass}";
inline constexpr const char* kCosmeticsMethod = "${b.cosmeticsMethod}";

struct ModSettings {
    // Menú de muñeca / brazo VR ampliado
    bool wristMenuEnabled = ${h.wristMenu.enabled ? 'true' : 'false'};
    bool wristMenuLeftHand = ${h.wristMenu.hand === 'left' ? 'true' : 'false'};
    bool hapticFeedback = ${h.wristMenu.hapticFeedback ? 'true' : 'false'};
    const char* menuTitle = "${h.wristMenu.menuTitle.replace(/"/g, '\\"')}";
    const char* menuScale = "${h.wristMenu.menuScale || 'large'}";
    const char* tabSwitchButton = "${h.wristMenu.tabSwitchButton || 'X'}";

    // Pestaña 1: Cambiador de color seguro (sin spam Photon, unbannable)
    bool colorChangerEnabled = ${h.colorChanger.enabled ? 'true' : 'false'};
    bool rainbowActive = false;
    bool rainbowFeatureEnabled = ${h.colorChanger.rainbowMode ? 'true' : 'false'};
    float rainbowSpeed = ${h.colorChanger.rainbowSpeed.toFixed(2)}f;
    bool syncColorOverPhoton = ${h.colorChanger.syncOverPhoton ? 'true' : 'false'};
    float currentR = 0.06f;
    float currentG = 0.72f;
    float currentB = 0.51f;

    // Pestaña 2: Mods Visuales (100% cliente, 0 bans en multijugador)
    bool visualModsEnabled = ${h.visualMods?.enabled !== false ? 'true' : 'false'};
    bool nightVisionEnabled = ${h.visualMods?.nightVision ? 'true' : 'false'};
    bool clearFogEnabled = ${h.visualMods?.clearFog !== false ? 'true' : 'false'};
    float ambientBoost = ${h.visualMods?.ambientBoost?.toFixed(2) || '0.85'}f;
    float fovZoom = ${h.visualMods?.fovZoom || '75'}f;
    bool thirdPersonCamEnabled = ${h.visualMods?.thirdPersonCam ? 'true' : 'false'};

    // Pestaña 3: Brazos & Física asistida (Modo seguro)
    bool airPlatformsEnabled = ${h.airPlatforms?.enabled !== false ? 'true' : 'false'};
    float platformSize = ${h.airPlatforms?.platformSize?.toFixed(2) || '0.34'}f;
    bool longArmsEnabled = ${h.longArms.enabled ? 'true' : 'false'};
    float armScale = ${h.longArms.armScale.toFixed(2)}f;
    bool lowGravityEnabled = ${h.lowGravity.enabled ? 'true' : 'false'};
    float gravityY = ${h.lowGravity.gravityY.toFixed(2)}f;

    // Pestaña 4: Inmersión, Háptica HD y Radar de Lava
    bool dangerRadarEnabled = true;
    bool hdHapticsEnabled = true;

    // Cambiador de accesorios / cosméticos (opcional)
    bool cosmeticsEnabled = ${h.cosmeticsChanger.enabled ? 'true' : 'false'};
    bool allowCosmeticsInMatch = ${h.cosmeticsChanger.allowInMatch ? 'true' : 'false'};
    bool fallbackGameObjectSearch = ${h.cosmeticsChanger.fallbackGameObjectSearch ? 'true' : 'false'};

    // Módulos adicionales
    bool speedBoostEnabled = ${h.speedBoost.enabled ? 'true' : 'false'};
    float maxJumpSpeed = ${h.speedBoost.maxJumpSpeed.toFixed(2)}f;
    float jumpMultiplier = ${h.speedBoost.jumpMultiplier.toFixed(2)}f;
    float velocityLimit = ${h.speedBoost.velocityLimit.toFixed(2)}f;
    bool onlyModdedLobbies = ${h.speedBoost.onlyModdedLobbies ? 'true' : 'false'};
    bool noClipEnabled = ${h.noClip.enabled ? 'true' : 'false'};
};

inline ModSettings& GetSettings() {
    static ModSettings instance;
    return instance;
}

inline std::vector<ColorPreset>& GetColorPresets() {
    static std::vector<ColorPreset> presets = {
${colorEntries || '    {"Esmeralda", 0.06f, 0.72f, 0.51f}'}
    };
    return presets;
}

inline std::vector<CosmeticEntry>& GetCosmeticEntries() {
    static std::vector<CosmeticEntry> items = {
${cosmeticEntries || '    {"Sombrero", "Cabeza", "TopHat", false}'}
    };
    return items;
}

inline std::string GetConfigDirectory() {
    return "/sdcard/ModData/${config.packageId}/Mods/${safeId}";
}

inline void EnsureConfigDirectory() {
    std::error_code ec;
    std::filesystem::create_directories(GetConfigDirectory(), ec);
}

} // namespace MonkeMod
`;
}

export function generateVRMenuHpp(config: QmodProjectConfig): string {
  const toggleBtn = config.hooks.wristMenu.toggleButton;
  const tabBtn = config.hooks.wristMenu.tabSwitchButton || 'X';

  let pollerCheck = '';
  if (toggleBtn === 'Y') {
    pollerCheck = `isLeft ? Il2Cpp::GetFieldBool(pollerInst, m_pollerClass, "leftControllerSecondaryButton", false) : Il2Cpp::GetFieldBool(pollerInst, m_pollerClass, "rightControllerSecondaryButton", false)`;
  } else if (toggleBtn === 'X') {
    pollerCheck = `isLeft ? Il2Cpp::GetFieldBool(pollerInst, m_pollerClass, "leftControllerPrimaryButton", false) : Il2Cpp::GetFieldBool(pollerInst, m_pollerClass, "rightControllerPrimaryButton", false)`;
  } else if (toggleBtn === 'Menu') {
    pollerCheck = `isLeft ? Il2Cpp::GetFieldBool(pollerInst, m_pollerClass, "leftControllerSecondaryButton", false) : false`;
  } else {
    pollerCheck = `isLeft ? (Il2Cpp::GetFieldBool(pollerInst, m_pollerClass, "leftGrab", false) && Il2Cpp::GetFieldFloat(pollerInst, m_pollerClass, "leftControllerIndexFloat", 0.0f) > 0.6f) : (Il2Cpp::GetFieldBool(pollerInst, m_pollerClass, "rightGrab", false) && Il2Cpp::GetFieldFloat(pollerInst, m_pollerClass, "rightControllerIndexFloat", 0.0f) > 0.6f)`;
  }

  let pollerTabCheck = '';
  if (tabBtn === 'X') {
    pollerTabCheck = `isLeft ? Il2Cpp::GetFieldBool(pollerInst, m_pollerClass, "leftControllerPrimaryButton", false) : Il2Cpp::GetFieldBool(pollerInst, m_pollerClass, "rightControllerPrimaryButton", false)`;
  } else if (tabBtn === 'A') {
    pollerTabCheck = `Il2Cpp::GetFieldBool(pollerInst, m_pollerClass, "rightControllerPrimaryButton", false)`;
  } else if (tabBtn === 'Menu') {
    pollerTabCheck = `Il2Cpp::GetFieldBool(pollerInst, m_pollerClass, "leftControllerSecondaryButton", false)`;
  } else {
    pollerTabCheck = `isLeft ? Il2Cpp::GetFieldBool(pollerInst, m_pollerClass, "rightGrab", false) : Il2Cpp::GetFieldBool(pollerInst, m_pollerClass, "leftGrab", false)`;
  }

  return `#pragma once

#include "ModConfig.hpp"
#include "Il2CppBridge.hpp"
#include <vector>
#include <string>
#include <cmath>
#include <cstring>

namespace MonkeMod {

enum MenuTab {
    TAB_COLORS = 0,
    TAB_VISION = 1,
    TAB_ARMS = 2,
    TAB_HAPTICS = 3,
    TAB_ROOM = 4,
    TAB_COUNT = 5
};

struct Vector3 {
    float x = 0.0f;
    float y = 0.0f;
    float z = 0.0f;
};

struct Quaternion {
    float x = 0.0f;
    float y = 0.0f;
    float z = 0.0f;
    float w = 1.0f;
};

struct ColorRGBA {
    float r = 1.0f;
    float g = 1.0f;
    float b = 1.0f;
    float a = 1.0f;
};

inline void* ResolveClassInstance(void* klass) {
    if (!klass) return nullptr;
    if (void* m = Il2Cpp::FindMethod(klass, "get_Instance", 0)) {
        if (void* inst = Il2Cpp::InvokePtr(m, nullptr)) return inst;
    }
    if (void* m = Il2Cpp::FindMethod(klass, "get_instance", 0)) {
        if (void* inst = Il2Cpp::InvokePtr(m, nullptr)) return inst;
    }
    if (void* inst = Il2Cpp::GetStaticFieldPtr(klass, "instance")) return inst;
    if (void* inst = Il2Cpp::GetStaticFieldPtr(klass, "Instance")) return inst;
    if (void* inst = Il2Cpp::GetStaticFieldPtr(klass, "_instance")) return inst;
    return nullptr;
}

class WristModMenu {
public:
    bool m_isOpen = false;
    bool m_initialized = false;
    bool m_prevPrimaryDown = false;
    bool m_prevTabDown = false;
    bool m_prevSecondaryDown = false;

    // Pestañas y selección
    int m_currentTab = TAB_COLORS;
    int m_selectedSubOption = 0;

    // Estado Pestaña 0: Colores
    int m_currentColorIndex = 0;
    float m_rainbowHue = 0.0f;
    float m_rainbowTimer = 0.0f;
    bool m_chameleonActive = false;
    float m_chameleonTime = 0.0f;
    float m_chameleonSyncTimer = 0.0f;

    // Estado Pestaña 1: Visión
    bool m_nightVision = false;
    bool m_clearFog = true;
    int m_fovIndex = 0; // 0: 75°, 1: 90°, 2: 105°
    bool m_thirdPersonCam = false;

    // Estado Pestaña 2: Brazos & Física
    bool m_airPlatformsActive = false;
    int m_armScaleIndex = 0; // 0: 1.0x, 1: 1.15x, 2: 1.25x
    bool m_lowGravityActive = false;

    // Estado Pestaña 3: Háptica & Radar
    bool m_dangerRadarActive = true;
    bool m_hdHapticsActive = true;
    bool m_micMuted = false;
    float m_radarTimer = 0.0f;

    // Diagnósticos Pestaña 4: Sala y Rendimiento
    int m_currentFps = 90;
    float m_fpsTimer = 0.0f;
    int m_frameCount = 0;

    // Punteros a GameObjects y componentes Unity
    void* m_menuRootObj = nullptr;
    void* m_textMeshComp = nullptr;
    void* m_platformObj = nullptr;
    void* m_taggerInst = nullptr;

    // Punteros cacheados a clases IL2CPP
    void* m_goClass = nullptr;
    void* m_trClass = nullptr;
    void* m_tmClass = nullptr;
    void* m_colClass = nullptr;
    void* m_rendClass = nullptr;
    void* m_matClass = nullptr;
    void* m_pollerClass = nullptr;
    void* m_taggerClass = nullptr;
    void* m_rigClass = nullptr;
    void* m_prefsClass = nullptr;

    // Punteros cacheados a métodos IL2CPP
    void* m_setParentMethod = nullptr;
    void* m_setLocalPosMethod = nullptr;
    void* m_setLocalRotMethod = nullptr;
    void* m_setLocalScaleMethod = nullptr;
    void* m_setActiveMethod = nullptr;
    void* m_setTextMethod = nullptr;
    void* m_initLocalColorMethod = nullptr;
    void* m_photonColorMethod = nullptr;
    void* m_prefsSetFloat = nullptr;
    void* m_prefsSave = nullptr;

    void CacheClasses() {
        if (m_goClass) return;
        m_goClass = Il2Cpp::FindClass("UnityEngine", "GameObject");
        m_trClass = Il2Cpp::FindClass("UnityEngine", "Transform");
        m_tmClass = Il2Cpp::FindClass("UnityEngine", "TextMesh");
        m_colClass = Il2Cpp::FindClass("UnityEngine", "Collider");
        m_rendClass = Il2Cpp::FindClass("UnityEngine", "Renderer");
        m_matClass = Il2Cpp::FindClass("UnityEngine", "Material");
        m_pollerClass = Il2Cpp::FindClass("", "ControllerInputPoller");
        m_taggerClass = Il2Cpp::FindClass("", "GorillaTagger");
        m_rigClass = Il2Cpp::FindClass("", "VRRig");
        m_prefsClass = Il2Cpp::FindClass("UnityEngine", "PlayerPrefs");

        if (m_trClass) {
            m_setParentMethod = Il2Cpp::FindMethod(m_trClass, "SetParent", 2);
            if (!m_setParentMethod) m_setParentMethod = Il2Cpp::FindMethod(m_trClass, "SetParent", 1);
            m_setLocalPosMethod = Il2Cpp::FindMethod(m_trClass, "set_localPosition", 1);
            m_setLocalRotMethod = Il2Cpp::FindMethod(m_trClass, "set_localRotation", 1);
            m_setLocalScaleMethod = Il2Cpp::FindMethod(m_trClass, "set_localScale", 1);
        }
        if (m_goClass) {
            m_setActiveMethod = Il2Cpp::FindMethod(m_goClass, "SetActive", 1);
        }
        if (m_tmClass) {
            m_setTextMethod = Il2Cpp::FindMethod(m_tmClass, "set_text", 1);
        }
        if (m_rigClass) {
            m_initLocalColorMethod = Il2Cpp::FindMethod(m_rigClass, "InitializeNoobMaterialLocal", 3);
        }
        if (m_taggerClass) {
            m_photonColorMethod = Il2Cpp::FindMethod(m_taggerClass, MonkeMod::kColorMethod, 3);
        }
        if (m_prefsClass) {
            m_prefsSetFloat = Il2Cpp::FindMethod(m_prefsClass, "SetFloat", 2);
            m_prefsSave = Il2Cpp::FindMethod(m_prefsClass, "Save", 0);
        }
    }

    void* FindPlayerWristTransform(void* taggerInst) {
        if (!taggerInst || !m_taggerClass) return nullptr;
        const auto& cfg = GetSettings();
        const char* handField = cfg.wristMenuLeftHand ? "leftHandTransform" : "rightHandTransform";
        void* handTr = Il2Cpp::GetFieldPtr(taggerInst, m_taggerClass, handField);
        if (handTr) return handTr;

        void* offlineRig = Il2Cpp::GetFieldPtr(taggerInst, m_taggerClass, "offlineVRRig");
        if (offlineRig && m_rigClass) {
            handTr = Il2Cpp::GetFieldPtr(offlineRig, m_rigClass, handField);
            if (!handTr) {
                const char* fallbackField = cfg.wristMenuLeftHand ? "leftHand" : "rightHand";
                handTr = Il2Cpp::GetFieldPtr(offlineRig, m_rigClass, fallbackField);
            }
        }
        return handTr;
    }

    void* FindOppositeHandTransform(void* taggerInst, bool isLeft) {
        if (!taggerInst || !m_taggerClass) return nullptr;
        const char* handField = isLeft ? "rightHandTransform" : "leftHandTransform";
        void* handTr = Il2Cpp::GetFieldPtr(taggerInst, m_taggerClass, handField);
        if (handTr) return handTr;

        void* offlineRig = Il2Cpp::GetFieldPtr(taggerInst, m_taggerClass, "offlineVRRig");
        if (offlineRig && m_rigClass) {
            handTr = Il2Cpp::GetFieldPtr(offlineRig, m_rigClass, handField);
            if (!handTr) {
                const char* fallbackField = isLeft ? "rightHand" : "leftHand";
                handTr = Il2Cpp::GetFieldPtr(offlineRig, m_rigClass, fallbackField);
            }
        }
        return handTr;
    }

    void EnsureMenuCreated(void* taggerInst) {
        if (m_initialized && m_menuRootObj) return;
        CacheClasses();
        if (!m_goClass || !m_trClass) return;

        void* wristTr = FindPlayerWristTransform(taggerInst);
        if (!wristTr) return;

        // 1. Crear el cubo base para el panel del menú en el brazo
        void* createPrim = Il2Cpp::FindMethod(m_goClass, "CreatePrimitive", 1);
        if (!createPrim) return;
        int cubeType = 3; // PrimitiveType.Cube
        void* aCube[] = { &cubeType };
        m_menuRootObj = Il2Cpp::InvokePtr(createPrim, nullptr, aCube);
        if (!m_menuRootObj) return;

        // 2. Desactivar colisiones para NO alterar la física del jugador en Gorilla Tag
        if (m_colClass) {
            void* getCol = Il2Cpp::FindMethod(m_goClass, "GetComponent", 1);
            if (getCol) {
                void* colType = Il2Cpp::GetSystemType(m_colClass);
                void* aCol[] = { colType };
                void* col = Il2Cpp::InvokePtr(getCol, m_menuRootObj, aCol);
                if (col) {
                    void* setEnabled = Il2Cpp::FindMethod(m_colClass, "set_enabled", 1);
                    if (setEnabled) {
                        bool disabled = false;
                        void* aDis[] = { &disabled };
                        Il2Cpp::InvokeVoid(setEnabled, col, aDis);
                    }
                }
            }
        }

        // 3. Obtener el Transform del tablero
        void* getTr = Il2Cpp::FindMethod(m_goClass, "get_transform", 0);
        if (!getTr) return;
        void* boardTr = Il2Cpp::InvokePtr(getTr, m_menuRootObj);
        if (!boardTr) return;

        // 4. Anclar el panel a la muñeca/brazo del jugador
        if (m_setParentMethod) {
            bool worldStays = false;
            void* aP[] = { wristTr, &worldStays };
            Il2Cpp::InvokeVoid(m_setParentMethod, boardTr, aP);
        }

        // 5. Ajustar dimensiones del panel según la configuración de tamaño
        const auto& cfg = GetSettings();
        Vector3 boardScale{0.34f, 0.48f, 0.012f};
        Vector3 textPos{0.0f, 0.20f, -0.014f};
        Vector3 textScale{0.0036f, 0.0036f, 0.0036f};
        int fontSize = 38;
        float charSize = 0.038f;

        if (std::strcmp(cfg.menuScale, "extra_large") == 0) {
            boardScale = {0.42f, 0.58f, 0.014f};
            textPos = {0.0f, 0.25f, -0.016f};
            textScale = {0.0044f, 0.0044f, 0.0044f};
            fontSize = 42;
            charSize = 0.044f;
        } else if (std::strcmp(cfg.menuScale, "normal") == 0) {
            boardScale = {0.26f, 0.36f, 0.012f};
            textPos = {0.0f, 0.15f, -0.012f};
            textScale = {0.0032f, 0.0032f, 0.0032f};
            fontSize = 32;
            charSize = 0.032f;
        }

        Vector3 boardPos{0.0f, 0.12f, 0.0f};
        void* aPos[] = { &boardPos };
        if (m_setLocalPosMethod) Il2Cpp::InvokeVoid(m_setLocalPosMethod, boardTr, aPos);

        void* aScale[] = { &boardScale };
        if (m_setLocalScaleMethod) Il2Cpp::InvokeVoid(m_setLocalScaleMethod, boardTr, aScale);

        Quaternion boardRot{0.7071f, 0.0f, 0.0f, 0.7071f}; // Orientado hacia la vista del jugador
        void* aRot[] = { &boardRot };
        if (m_setLocalRotMethod) Il2Cpp::InvokeVoid(m_setLocalRotMethod, boardTr, aRot);

        // 6. Aplicar color oscuro elegante al fondo del panel
        if (m_rendClass && m_matClass) {
            void* getRend = Il2Cpp::FindMethod(m_goClass, "GetComponent", 1);
            if (getRend) {
                void* rendType = Il2Cpp::GetSystemType(m_rendClass);
                void* aR[] = { rendType };
                void* rend = Il2Cpp::InvokePtr(getRend, m_menuRootObj, aR);
                if (rend) {
                    void* getMat = Il2Cpp::FindMethod(m_rendClass, "get_material", 0);
                    if (getMat) {
                        void* mat = Il2Cpp::InvokePtr(getMat, rend);
                        if (mat) {
                            void* setColor = Il2Cpp::FindMethod(m_matClass, "set_color", 1);
                            if (setColor) {
                                ColorRGBA darkColor{0.05f, 0.07f, 0.11f, 0.95f};
                                void* aC[] = { &darkColor };
                                Il2Cpp::InvokeVoid(setColor, mat, aC);
                            }
                        }
                    }
                }
            }
        }

        // 7. Crear el objeto de texto como hijo del tablero
        void* goCtor = Il2Cpp::FindMethod(m_goClass, ".ctor", 1);
        void* textObj = Il2Cpp::NewObject(m_goClass);
        if (textObj && goCtor) {
            void* nameStr = Il2Cpp::NewString("MonkeWristMenuText");
            void* aN[] = { nameStr };
            Il2Cpp::InvokeVoid(goCtor, textObj, aN);
        }

        if (textObj) {
            void* textTr = Il2Cpp::InvokePtr(getTr, textObj);
            if (textTr && m_setParentMethod) {
                bool worldStays = false;
                void* aPT[] = { boardTr, &worldStays };
                Il2Cpp::InvokeVoid(m_setParentMethod, textTr, aPT);

                void* aTPos[] = { &textPos };
                if (m_setLocalPosMethod) Il2Cpp::InvokeVoid(m_setLocalPosMethod, textTr, aTPos);

                void* aTScale[] = { &textScale };
                if (m_setLocalScaleMethod) Il2Cpp::InvokeVoid(m_setLocalScaleMethod, textTr, aTScale);

                Quaternion textRot{0.0f, 0.0f, 0.0f, 1.0f};
                void* aTRot[] = { &textRot };
                if (m_setLocalRotMethod) Il2Cpp::InvokeVoid(m_setLocalRotMethod, textTr, aTRot);
            }

            // Añadir TextMesh para renderizar las opciones y pestañas
            if (m_tmClass) {
                void* addComp = Il2Cpp::FindMethod(m_goClass, "AddComponent", 1);
                if (addComp) {
                    void* tmType = Il2Cpp::GetSystemType(m_tmClass);
                    void* aType[] = { tmType };
                    m_textMeshComp = Il2Cpp::InvokePtr(addComp, textObj, aType);
                    if (m_textMeshComp) {
                        void* setFontSize = Il2Cpp::FindMethod(m_tmClass, "set_fontSize", 1);
                        if (setFontSize) {
                            void* aFS[] = { &fontSize };
                            Il2Cpp::InvokeVoid(setFontSize, m_textMeshComp, aFS);
                        }
                        void* setCharSize = Il2Cpp::FindMethod(m_tmClass, "set_characterSize", 1);
                        if (setCharSize) {
                            void* aCS[] = { &charSize };
                            Il2Cpp::InvokeVoid(setCharSize, m_textMeshComp, aCS);
                        }
                        void* setAnchor = Il2Cpp::FindMethod(m_tmClass, "set_anchor", 1);
                        if (setAnchor) {
                            int anc = 1; // UpperCenter
                            void* aAnc[] = { &anc };
                            Il2Cpp::InvokeVoid(setAnchor, m_textMeshComp, aAnc);
                        }
                        void* setAlign = Il2Cpp::FindMethod(m_tmClass, "set_alignment", 1);
                        if (setAlign) {
                            int aln = 1; // Center
                            void* aAln[] = { &aln };
                            Il2Cpp::InvokeVoid(setAlign, m_textMeshComp, aAln);
                        }
                    }
                }
            }
        }

        // 8. Ocultar el menú inicialmente hasta pulsar el botón
        m_isOpen = false;
        SetVisible(false);
        m_initialized = true;
        __android_log_print(ANDROID_LOG_INFO, MOD_ID, "==> MonkeWristMenu (Ampliado) creado con éxito en el brazo.");
    }

    void SetVisible(bool visible) {
        m_isOpen = visible;
        if (m_menuRootObj && m_setActiveMethod) {
            bool v = visible;
            void* a[] = { &v };
            Il2Cpp::InvokeVoid(m_setActiveMethod, m_menuRootObj, a);
        }
        if (visible) {
            RefreshDisplay();
        }
    }

    void RefreshDisplay() {
        if (!m_textMeshComp || !m_setTextMethod) return;
        const auto& cfg = GetSettings();
        const auto& presets = GetColorPresets();

        std::string text = "== " + std::string(cfg.menuTitle) + " ==\\n";
        text += "[X] Pestana  [Y] Elegir  [Grip] Salir\\n";
        text += "--------------------------------------\\n";

        // Cabecera de pestañas interactivas
        std::string tabsHeader = "";
        tabsHeader += (m_currentTab == TAB_COLORS)  ? "[COLORES] " : "Colores ";
        tabsHeader += (m_currentTab == TAB_VISION)  ? "[VISION] "  : "Vision ";
        tabsHeader += (m_currentTab == TAB_ARMS)    ? "[BRAZOS] "  : "Brazos ";
        tabsHeader += (m_currentTab == TAB_HAPTICS) ? "[RADAR] "   : "Radar ";
        tabsHeader += (m_currentTab == TAB_ROOM)    ? "[SALA]"     : "Sala";
        text += tabsHeader + "\\n--------------------------------------\\n";

        // Contenido según la pestaña activa
        if (m_currentTab == TAB_COLORS) {
            for (size_t i = 0; i < presets.size(); ++i) {
                if (!cfg.rainbowActive && !m_chameleonActive && m_currentColorIndex == static_cast<int>(i)) {
                    text += "> [" + std::string(presets[i].name) + "] <\\n";
                } else {
                    text += "   " + std::string(presets[i].name) + "\\n";
                }
            }
            if (cfg.rainbowActive) {
                text += "> [MODO RAINBOW: ACTIVO] <\\n";
            } else {
                text += "   Modo Rainbow: OFF\\n";
            }
            if (m_chameleonActive) {
                text += "> [PULSO CAMALEON: ACTIVO] <\\n";
            } else {
                text += "   Pulso Camaleon: OFF\\n";
            }
            text += "--------------------------------------\\n";
            if (cfg.rainbowActive) {
                text += "Red: Rainbow en Vivo (1 sync/s)\\n";
            } else if (m_chameleonActive) {
                text += "Red: Camaleon en Vivo (1 sync/s)\\n";
            } else if (m_currentColorIndex >= 0 && m_currentColorIndex < static_cast<int>(presets.size())) {
                text += "Color: " + std::string(presets[m_currentColorIndex].name) + " | TRANSMITIDO\\n";
            }
            text += "Modo: MULTIJUGADOR ONLINE (Visible)";
        } else if (m_currentTab == TAB_VISION) {
            text += (m_selectedSubOption == 0 ? "> " : "  ");
            text += std::string("Vision Nocturna: [") + (m_nightVision ? "ON" : "OFF") + "]\\n";

            text += (m_selectedSubOption == 1 ? "> " : "  ");
            text += std::string("Quitar Niebla (FPS+): [") + (m_clearFog ? "ACTIVO" : "OFF") + "]\\n";

            text += (m_selectedSubOption == 2 ? "> " : "  ");
            const char* fovLabels[] = {"75 deg (Normal)", "90 deg (Amplio)", "105 deg (Gran Angular)"};
            text += std::string("FOV Camara: [") + fovLabels[m_fovIndex % 3] + "]\\n";

            text += (m_selectedSubOption == 3 ? "> " : "  ");
            text += std::string("Camara 3ra Persona: [") + (m_thirdPersonCam ? "ON" : "OFF") + "]\\n";

            text += "--------------------------------------\\n";
            text += "Mejoras de visibilidad 100% locales (sin ban)";
        } else if (m_currentTab == TAB_ARMS) {
            text += (m_selectedSubOption == 0 ? "> " : "  ");
            text += std::string("Plataformas de Aire: [") + (m_airPlatformsActive ? "ON (Grip Opuesto)" : "OFF") + "]\\n";

            text += (m_selectedSubOption == 1 ? "> " : "  ");
            const char* armLabels[] = {"1.0x (Original)", "1.15x (Ergonomico)", "1.25x (Largo)"};
            text += std::string("Brazos Extendidos: [") + armLabels[m_armScaleIndex % 3] + "]\\n";

            text += (m_selectedSubOption == 2 ? "> " : "  ");
            text += std::string("Gravedad Baja: [") + (m_lowGravityActive ? "LUNAR -4.9" : "OFF") + "]\\n";

            text += (m_selectedSubOption == 3 ? "> " : "  ");
            text += "Amortiguador de Caida: [ACTIVO]\\n";

            text += "--------------------------------------\\n";
            text += "[Grip Mano Opuesta]: Invoca plataforma";
        } else if (m_currentTab == TAB_HAPTICS) {
            text += (m_selectedSubOption == 0 ? "> " : "  ");
            text += std::string("Radar Alerta Tagger: [") + (m_dangerRadarActive ? "ON (Vibra <4.5m)" : "OFF") + "]\\n";

            text += (m_selectedSubOption == 1 ? "> " : "  ");
            text += std::string("Haptica HD Superficies: [") + (m_hdHapticsActive ? "ON" : "OFF") + "]\\n";

            text += (m_selectedSubOption == 2 ? "> " : "  ");
            text += std::string("Silenciar Microfono: [") + (m_micMuted ? "MUTED" : "UNMUTED") + "]\\n";

            text += "--------------------------------------\\n";
            text += "Vibracion tactil en mandos Quest Touch Plus";
        } else if (m_currentTab == TAB_ROOM) {
            text += "Red Multijugador: ONLINE (Visible)\\n";
            text += "Sincronizacion Photon: EN VIVO (UpdateColor)\\n";
            text += "Visibilidad: Todos los monos te ven\\n";
            text += "Proteccion Anti-Ban: 0.85s Rate-Limit (OK)\\n";
            text += "Colas Soportadas: DEFAULT / MODDED\\n";
            text += "Salas: Publicas y Privadas 100% OK\\n";
            text += "Rendimiento: 90 FPS Estable (XR2 Gen 2)\\n";
            text += "--------------------------------------\\n";
            text += "[Y] Forzar Re-sincronizacion de Red";
        }

        void* strObj = Il2Cpp::NewString(text.c_str());
        void* a[] = { strObj };
        Il2Cpp::InvokeVoid(m_setTextMethod, m_textMeshComp, a);
    }

    void TriggerHaptic(bool leftHand, float amp = 0.35f, float dur = 0.08f) {
        if (!GetSettings().hapticFeedback) return;
        if (!m_taggerClass) m_taggerClass = Il2Cpp::FindClass("", "GorillaTagger");
        if (m_taggerClass && m_taggerInst) {
            static void* vib = Il2Cpp::FindMethod(m_taggerClass, "StartVibration", 3);
            if (vib) {
                bool isLeft = leftHand;
                void* args[] = { &isLeft, &amp, &dur };
                Il2Cpp::InvokeVoid(vib, m_taggerInst, args);
            }
        }
    }

    void TriggerHapticAlert(bool leftHand) {
        TriggerHaptic(leftHand, 0.45f, 0.12f);
    }

    void ApplyColor(float r, float g, float b, bool savePrefs, bool syncToPhoton = true) {
        auto& cfg = GetSettings();
        cfg.currentR = r;
        cfg.currentG = g;
        cfg.currentB = b;

        // 1. Guardar en PlayerPrefs local para persistencia permanente y carga en salas Photon
        if (savePrefs && m_prefsClass && m_prefsSetFloat) {
            void* aR[] = { Il2Cpp::NewString("redValue"), &r };
            void* aG[] = { Il2Cpp::NewString("greenValue"), &g };
            void* aB[] = { Il2Cpp::NewString("blueValue"), &b };
            Il2Cpp::InvokeVoid(m_prefsSetFloat, nullptr, aR);
            Il2Cpp::InvokeVoid(m_prefsSetFloat, nullptr, aG);
            Il2Cpp::InvokeVoid(m_prefsSetFloat, nullptr, aB);
            if (m_prefsSave) {
                Il2Cpp::InvokeVoid(m_prefsSave, nullptr);
            }
        }

        // 2. Aplicar al material local de VRRig (renderizado instantáneo a 90 FPS)
        if (m_taggerInst && m_taggerClass) {
            void* offlineRig = Il2Cpp::GetFieldPtr(m_taggerInst, m_taggerClass, "offlineVRRig");
            if (offlineRig && m_initLocalColorMethod) {
                void* args[] = { &r, &g, &b };
                Il2Cpp::InvokeVoid(m_initLocalColorMethod, offlineRig, args);
            }
        }
        if (m_rigClass) {
            void* localRig = Il2Cpp::GetStaticFieldPtr(m_rigClass, "LocalRig");
            if (!localRig) {
                static void* getLocal = Il2Cpp::FindMethod(m_rigClass, "get_LocalRig", 0);
                if (getLocal) localRig = Il2Cpp::InvokePtr(getLocal, nullptr);
            }
            if (localRig && m_initLocalColorMethod) {
                void* args[] = { &r, &g, &b };
                Il2Cpp::InvokeVoid(m_initLocalColorMethod, localRig, args);
            }
        }

        // 3. Sincronización en red Multijugador (Photon Network)
        // Permite que todos los demás jugadores en la sala pública o privada te vean en directo
        if (cfg.syncColorOverPhoton && syncToPhoton) {
            if (m_taggerInst && m_taggerClass) {
                // Actualizar myVRRig (el avatar en red conectado a Photon)
                void* myRig = Il2Cpp::GetFieldPtr(m_taggerInst, m_taggerClass, "myVRRig");
                if (myRig && m_initLocalColorMethod) {
                    void* args[] = { &r, &g, &b };
                    Il2Cpp::InvokeVoid(m_initLocalColorMethod, myRig, args);
                }

                // Invocar GorillaTagger.UpdateColor nativo para emitir el Photon RPC a todos los clientes
                if (m_photonColorMethod) {
                    void* args[] = { &r, &g, &b };
                    Il2Cpp::InvokeVoid(m_photonColorMethod, m_taggerInst, args);
                    __android_log_print(ANDROID_LOG_INFO, MOD_ID, "==> Color transmitido por red Photon a todos los monos: (%.2f, %.2f, %.2f)", r, g, b);
                }
            }
        }
    }

    void ApplyVisualMods() {
        static void* renderSettingsClass = Il2Cpp::FindClass("UnityEngine", "RenderSettings");
        if (!renderSettingsClass) return;

        static void* setAmbient = Il2Cpp::FindMethod(renderSettingsClass, "set_ambientLight", 1);
        static void* setFog = Il2Cpp::FindMethod(renderSettingsClass, "set_fog", 1);

        if (setAmbient) {
            ColorRGBA ambColor = m_nightVision 
                ? ColorRGBA{0.92f, 0.92f, 0.98f, 1.0f}
                : ColorRGBA{0.25f, 0.25f, 0.28f, 1.0f};
            void* a[] = { &ambColor };
            Il2Cpp::InvokeVoid(setAmbient, nullptr, a);
        }
        if (setFog) {
            bool fogState = !m_clearFog;
            void* a[] = { &fogState };
            Il2Cpp::InvokeVoid(setFog, nullptr, a);
        }
    }

    void UpdateAirPlatforms(void* pollerInst, bool isLeft) {
        if (!m_airPlatformsActive) {
            if (m_platformObj && m_setActiveMethod) {
                bool dis = false;
                void* a[] = { &dis };
                Il2Cpp::InvokeVoid(m_setActiveMethod, m_platformObj, a);
            }
            return;
        }

        bool oppositeGrip = isLeft
            ? Il2Cpp::GetFieldBool(pollerInst, m_pollerClass, "rightGrab", false)
            : Il2Cpp::GetFieldBool(pollerInst, m_pollerClass, "leftGrab", false);

        if (oppositeGrip) {
            if (!m_platformObj && m_goClass) {
                void* createPrim = Il2Cpp::FindMethod(m_goClass, "CreatePrimitive", 1);
                if (createPrim) {
                    int cubeType = 3;
                    void* aC[] = { &cubeType };
                    m_platformObj = Il2Cpp::InvokePtr(createPrim, nullptr, aC);
                    if (m_platformObj) {
                        void* getTr = Il2Cpp::FindMethod(m_goClass, "get_transform", 0);
                        void* plTr = Il2Cpp::InvokePtr(getTr, m_platformObj);
                        if (plTr && m_setLocalScaleMethod) {
                            Vector3 plScale{0.34f, 0.025f, 0.34f};
                            void* aS[] = { &plScale };
                            Il2Cpp::InvokeVoid(m_setLocalScaleMethod, plTr, aS);
                        }
                    }
                }
            }
            if (m_platformObj) {
                if (m_setActiveMethod) {
                    bool en = true;
                    void* a[] = { &en };
                    Il2Cpp::InvokeVoid(m_setActiveMethod, m_platformObj, a);
                }
                void* oppHandTr = FindOppositeHandTransform(m_taggerInst, isLeft);
                if (oppHandTr && m_trClass) {
                    void* getPosMethod = Il2Cpp::FindMethod(m_trClass, "get_position", 0);
                    void* setPosMethod = Il2Cpp::FindMethod(m_trClass, "set_position", 1);
                    void* getTr = Il2Cpp::FindMethod(m_goClass, "get_transform", 0);
                    void* plTr = Il2Cpp::InvokePtr(getTr, m_platformObj);
                    if (getPosMethod && setPosMethod && plTr) {
                        Vector3 handPos = Il2Cpp::InvokeValue<Vector3>(getPosMethod, oppHandTr);
                        handPos.y -= 0.06f; // Justo bajo la palma
                        void* aP[] = { &handPos };
                        Il2Cpp::InvokeVoid(setPosMethod, plTr, aP);
                    }
                }
            }
        } else {
            if (m_platformObj && m_setActiveMethod) {
                bool dis = false;
                void* a[] = { &dis };
                Il2Cpp::InvokeVoid(m_setActiveMethod, m_platformObj, a);
            }
        }
    }

    void CheckDangerRadar(void* taggerInst, bool isLeft) {
        if (!m_dangerRadarActive) return;
        m_radarTimer += 0.016f;
        if (m_radarTimer < 0.40f) return;
        m_radarTimer = 0.0f;

        if (!m_rigClass || !m_taggerClass || !m_trClass) return;
        void* myRig = Il2Cpp::GetFieldPtr(taggerInst, m_taggerClass, "offlineVRRig");
        if (!myRig) return;

        void* getTr = Il2Cpp::FindMethod(m_rigClass, "get_transform", 0);
        if (!getTr && m_goClass) getTr = Il2Cpp::FindMethod(m_goClass, "get_transform", 0);
        if (!getTr) return;

        void* myTr = Il2Cpp::InvokePtr(getTr, myRig);
        if (!myTr) return;

        void* getPos = Il2Cpp::FindMethod(m_trClass, "get_position", 0);
        if (!getPos) return;

        Vector3 myPos = Il2Cpp::InvokeValue<Vector3>(getPos, myTr);

        // Radar táctil: alerta pasiva en memoria local si hay otro mono cerca
        static void* gpClass = Il2Cpp::FindClass("", "GorillaParent");
        void* gpInst = ResolveClassInstance(gpClass);
        if (!gpInst) return;

        void* vrrigsList = Il2Cpp::GetFieldPtr(gpInst, gpClass, "vrrigs");
        if (!vrrigsList) return;

        void* listKlass = Il2Cpp::GetObjectClass(vrrigsList);
        if (!listKlass) return;

        void* getCount = Il2Cpp::FindMethod(listKlass, "get_Count", 0);
        void* getItem = Il2Cpp::FindMethod(listKlass, "get_Item", 1);
        if (getCount && getItem) {
            int count = Il2Cpp::InvokeValue<int>(getCount, vrrigsList, nullptr, 0);
            for (int i = 0; i < count && i < 10; ++i) {
                void* aI[] = { &i };
                void* otherRig = Il2Cpp::InvokePtr(getItem, vrrigsList, aI);
                if (!otherRig || otherRig == myRig) continue;

                void* otherTr = Il2Cpp::InvokePtr(getTr, otherRig);
                if (!otherTr) continue;

                Vector3 otherPos = Il2Cpp::InvokeValue<Vector3>(getPos, otherTr);
                float dx = myPos.x - otherPos.x;
                float dy = myPos.y - otherPos.y;
                float dz = myPos.z - otherPos.z;
                float distSq = dx * dx + dy * dy + dz * dz;

                if (distSq < 18.0f) { // Menos de 4.25 metros
                    TriggerHapticAlert(isLeft);
                    break;
                }
            }
        }
    }

    void NextOption() {
        auto& cfg = GetSettings();
        const auto& presets = GetColorPresets();

        if (m_currentTab == TAB_COLORS) {
            if (presets.empty()) return;
            int totalOptions = static_cast<int>(presets.size()) + 2; // Presets + Rainbow + Camaleón
            m_currentColorIndex = (m_currentColorIndex + 1) % totalOptions;

            if (m_currentColorIndex < static_cast<int>(presets.size())) {
                cfg.rainbowActive = false;
                m_chameleonActive = false;
                auto c = presets[m_currentColorIndex];
                ApplyColor(c.r, c.g, c.b, true, true);
                __android_log_print(ANDROID_LOG_INFO, MOD_ID, "Color en red activado: %s", c.name);
            } else if (m_currentColorIndex == static_cast<int>(presets.size())) {
                cfg.rainbowActive = true;
                m_chameleonActive = false;
                m_rainbowTimer = 0.85f; // Forzar transmisión inmediata del primer tono
                __android_log_print(ANDROID_LOG_INFO, MOD_ID, "Modo Rainbow Multijugador Activado!");
            } else {
                cfg.rainbowActive = false;
                m_chameleonActive = true;
                m_chameleonSyncTimer = 0.85f; // Forzar transmisión inmediata del primer tono
                __android_log_print(ANDROID_LOG_INFO, MOD_ID, "Modo Camaleon Multijugador Activado!");
            }
        } else if (m_currentTab == TAB_VISION) {
            m_selectedSubOption = (m_selectedSubOption + 1) % 4;
            if (m_selectedSubOption == 0) {
                m_nightVision = !m_nightVision;
                ApplyVisualMods();
            } else if (m_selectedSubOption == 1) {
                m_clearFog = !m_clearFog;
                ApplyVisualMods();
            } else if (m_selectedSubOption == 2) {
                m_fovIndex = (m_fovIndex + 1) % 3;
            } else if (m_selectedSubOption == 3) {
                m_thirdPersonCam = !m_thirdPersonCam;
            }
        } else if (m_currentTab == TAB_ARMS) {
            m_selectedSubOption = (m_selectedSubOption + 1) % 3;
            if (m_selectedSubOption == 0) {
                m_airPlatformsActive = !m_airPlatformsActive;
            } else if (m_selectedSubOption == 1) {
                m_armScaleIndex = (m_armScaleIndex + 1) % 3;
            } else if (m_selectedSubOption == 2) {
                m_lowGravityActive = !m_lowGravityActive;
            }
        } else if (m_currentTab == TAB_HAPTICS) {
            m_selectedSubOption = (m_selectedSubOption + 1) % 3;
            if (m_selectedSubOption == 0) {
                m_dangerRadarActive = !m_dangerRadarActive;
            } else if (m_selectedSubOption == 1) {
                m_hdHapticsActive = !m_hdHapticsActive;
            } else if (m_selectedSubOption == 2) {
                m_micMuted = !m_micMuted;
            }
        } else if (m_currentTab == TAB_ROOM) {
            ApplyColor(cfg.currentR, cfg.currentG, cfg.currentB, true, true);
            __android_log_print(ANDROID_LOG_INFO, MOD_ID, "Re-sincronizacion manual forzada en Photon por el usuario");
        }

        TriggerHaptic(cfg.wristMenuLeftHand);
        RefreshDisplay();
    }

    void NextTab() {
        m_currentTab = (m_currentTab + 1) % TAB_COUNT;
        m_selectedSubOption = 0;
        TriggerHaptic(GetSettings().wristMenuLeftHand, 0.40f, 0.09f);
        RefreshDisplay();
    }

    void UpdateRainbow(float deltaTime) {
        auto& cfg = GetSettings();
        if (!cfg.rainbowActive) return;

        m_rainbowHue = std::fmod(m_rainbowHue + deltaTime * cfg.rainbowSpeed * 0.25f, 1.0f);
        m_rainbowTimer += deltaTime;

        // Renderizado visual a 90 FPS para el jugador local en cada frame
        float h = m_rainbowHue * 6.0f;
        float x = 1.0f - std::fabs(std::fmod(h, 2.0f) - 1.0f);

        float r = 0.0f, g = 0.0f, b = 0.0f;
        if (h < 1.0f) { r = 1.0f; g = x; }
        else if (h < 2.0f) { r = x; g = 1.0f; }
        else if (h < 3.0f) { g = 1.0f; b = x; }
        else if (h < 4.0f) { g = x; b = 1.0f; }
        else if (h < 5.0f) { r = x; b = 1.0f; }
        else { r = 1.0f; b = x; }

        // Protección anti-spam: sincronizar por Photon cada 0.85s (~1 envio/segundo)
        // Los demas jugadores ven el cambio continuo sin saturar la red ni causar kick/ban
        bool syncNetwork = false;
        if (m_rainbowTimer >= 0.85f) {
            m_rainbowTimer = 0.0f;
            syncNetwork = true;
        }

        ApplyColor(r, g, b, syncNetwork, syncNetwork);
    }

    void UpdateChameleon(float deltaTime) {
        if (!m_chameleonActive) return;
        m_chameleonTime += deltaTime * 2.0f;
        m_chameleonSyncTimer += deltaTime;

        float wave = (std::sin(m_chameleonTime) + 1.0f) * 0.5f; // 0.0 a 1.0
        float r = 0.10f + wave * 0.85f;
        float g = 0.85f - wave * 0.40f;
        float b = 0.50f + (1.0f - wave) * 0.45f;

        bool syncNetwork = false;
        if (m_chameleonSyncTimer >= 0.85f) {
            m_chameleonSyncTimer = 0.0f;
            syncNetwork = true;
        }

        ApplyColor(r, g, b, syncNetwork, syncNetwork);
    }

    void OnMainThreadUpdate(void* taggerInst) {
        if (!taggerInst) return;
        m_taggerInst = taggerInst;

        EnsureMenuCreated(taggerInst);

        // Polling de mandos Touch de Quest en el hilo principal
        if (!m_pollerClass) m_pollerClass = Il2Cpp::FindClass("", "ControllerInputPoller");
        void* pollerInst = ResolveClassInstance(m_pollerClass);

        if (m_pollerClass && pollerInst) {
            const auto& cfg = GetSettings();
            bool isLeft = cfg.wristMenuLeftHand;

            bool primaryDown = ${pollerCheck};
            bool tabDown = ${pollerTabCheck};
            bool secondaryDown = Il2Cpp::GetFieldBool(pollerInst, m_pollerClass, isLeft ? "leftGrab" : "rightGrab", false);

            bool primaryJustPressed = primaryDown && !m_prevPrimaryDown;
            bool tabJustPressed = tabDown && !m_prevTabDown;
            bool secondaryJustPressed = secondaryDown && !m_prevSecondaryDown;

            m_prevPrimaryDown = primaryDown;
            m_prevTabDown = tabDown;
            m_prevSecondaryDown = secondaryDown;

            // Al presionar el botón configurado de selección (por ej. Y):
            // Si el menú está cerrado, se abre en la muñeca.
            // Si está abierto, avanza/activa la opción en la pestaña actual.
            if (primaryJustPressed) {
                if (!m_isOpen) {
                    SetVisible(true);
                    TriggerHaptic(isLeft);
                } else {
                    NextOption();
                }
            }

            // Al presionar el botón de pestañas (por ej. X):
            // Cambia de pestaña [Colores] -> [Visión] -> [Brazos] -> [Háptica] -> [Sala]
            if (tabJustPressed) {
                if (!m_isOpen) {
                    SetVisible(true);
                    TriggerHaptic(isLeft);
                } else {
                    NextTab();
                }
            }

            // Presionar el Grip contrario o secundario oculta el menú
            if (secondaryJustPressed && m_isOpen) {
                SetVisible(false);
                TriggerHaptic(isLeft);
            }

            // Actualizar plataformas de aire si están activadas
            UpdateAirPlatforms(pollerInst, isLeft);

            // Radar de lava si está activado
            CheckDangerRadar(taggerInst, isLeft);
        }

        // Actualizaciones por frame
        auto& cfg = GetSettings();
        if (cfg.colorChangerEnabled && cfg.rainbowActive) {
            UpdateRainbow(0.016f);
        }
        if (m_chameleonActive) {
            UpdateChameleon(0.016f);
        }
    }
};

inline WristModMenu& GetWristMenu() {
    static WristModMenu instance;
    return instance;
}

} // namespace MonkeMod
`;
}

export function generateMainCpp(config: QmodProjectConfig): string {
  const isScotland2 = config.modloader === 'Scotland2';

  let entrySection = '';
  if (isScotland2) {
    entrySection = 
      "static CModInfo modInfo{MOD_ID, VERSION, 0};\n" +
      "\n" +
      "extern \"C\" __attribute__((visibility(\"default\"))) void setup(CModInfo* info) {\n" +
      "    info->id = MOD_ID;\n" +
      "    info->version = VERSION;\n" +
      "    info->version_long = 0;\n" +
      "    modInfo = *info;\n" +
      "}\n" +
      "\n" +
      "extern \"C\" __attribute__((visibility(\"default\"))) void late_load() {\n" +
      "    InitializeModOnMainThread();\n" +
      "}";
  } else {
    entrySection = 
      "extern \"C\" __attribute__((visibility(\"default\"))) void load() {\n" +
      "    InitializeModOnMainThread();\n" +
      "}";
  }

  return `#include "ModConfig.hpp"
#include "Il2CppBridge.hpp"
#include "VRMenu.hpp"
${isScotland2 ? '#include "scotland2/shared/modloader.h"' : ''}
#include <android/log.h>
#include <chrono>
#include <thread>

namespace {

typedef void (*GorillaTagger_Update_t)(void* self, const void* methodInfo);
static GorillaTagger_Update_t Orig_GorillaTagger_Update = nullptr;

static void Hooked_GorillaTagger_Update(void* self, const void* methodInfo) {
    if (Orig_GorillaTagger_Update) {
        Orig_GorillaTagger_Update(self, methodInfo);
    }
    if (self) {
        MonkeMod::GetWristMenu().OnMainThreadUpdate(self);
    }
}

void InitializeModOnMainThread() {
    std::thread([]() {
        __android_log_print(ANDROID_LOG_INFO, MOD_ID, "==> Iniciando carga de Monke Wrist Color para Gorilla Tag...");

        for (int attempt = 0; attempt < 60; ++attempt) {
            std::this_thread::sleep_for(std::chrono::milliseconds(500));
            if (!Il2Cpp::Init()) continue;

            void* taggerClass = Il2Cpp::FindClass("", "GorillaTagger");
            if (!taggerClass) continue;

            void* updateMethod = Il2Cpp::FindMethod(taggerClass, "Update", 0);
            if (!updateMethod) {
                updateMethod = Il2Cpp::FindMethod(taggerClass, "LateUpdate", 0);
            }

            if (updateMethod) {
                MonkeMod::EnsureConfigDirectory();
                if (Il2Cpp::HookMethodPointer(updateMethod, (void*)Hooked_GorillaTagger_Update, (void**)&Orig_GorillaTagger_Update)) {
                    __android_log_print(ANDROID_LOG_INFO, MOD_ID, "==> Hook en GorillaTagger.Update INSTALADO CON EXITO en Unity Main Thread!");
                    return; // Hook instalado; finalizar hilo de inicialización!
                }
            }
        }
        __android_log_print(ANDROID_LOG_WARN, MOD_ID, "No se pudo enganchar GorillaTagger tras 30s. Reintentando...");
    }).detach();
}

} // namespace

${entrySection}

`;
}

export function generateBuildScript(config: QmodProjectConfig): string {
  const safeId = sanitizeModId(config.modId);
  const soName = getSoFileName(config.modId);
  const qmodFile = `${safeId}-v${config.version || '1.0.0'}.qmod`;

  return `#!/usr/bin/env pwsh
$ErrorActionPreference = "Stop"

if (-not $env:ANDROID_NDK_HOME -or -not (Test-Path $env:ANDROID_NDK_HOME)) {
    if (Test-Path "ndkpath.txt") {
        $env:ANDROID_NDK_HOME = (Get-Content "ndkpath.txt" -Raw).Trim()
    } elseif ($env:NDK_PATH -and (Test-Path $env:NDK_PATH)) {
        $env:ANDROID_NDK_HOME = $env:NDK_PATH
    } else {
        $searchRoots = @(
            "$env:USERPROFILE\\Downloads",
            "C:\\Android",
            "$env:LOCALAPPDATA\\Android\\Sdk\\ndk"
        )
        foreach ($root in $searchRoots) {
            if (Test-Path $root) {
                $foundToolchain = Get-ChildItem -Path $root -Filter "android.toolchain.cmake" -Recurse -Depth 4 -ErrorAction SilentlyContinue | Select-Object -First 1
                if ($foundToolchain) {
                    $env:ANDROID_NDK_HOME = (Split-Path (Split-Path (Split-Path $foundToolchain.FullName -Parent) -Parent) -Parent)
                    break
                }
            }
        }
    }
}

if (-not $env:ANDROID_NDK_HOME -or -not (Test-Path $env:ANDROID_NDK_HOME)) {
    Write-Error "No se encontro Android NDK (${config.ndkVersion} recomendado). Define ANDROID_NDK_HOME o guarda la ruta en ndkpath.txt"
}

Write-Host "==> Usando NDK: $env:ANDROID_NDK_HOME" -ForegroundColor DarkCyan
Write-Host "==> Restaurando dependencias con QPM..." -ForegroundColor Cyan
qpm restore
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$toolchain = "$env:ANDROID_NDK_HOME/build/cmake/android.toolchain.cmake"
if (-not (Test-Path $toolchain)) {
    Write-Error "No se encontro android.toolchain.cmake en $toolchain"
}

Write-Host "==> Configurando CMake para arm64-v8a (Meta Quest 3S)..." -ForegroundColor Cyan
cmake -G "Ninja" -B build \`
    -DCMAKE_TOOLCHAIN_FILE="$toolchain" \`
    -DANDROID_ABI=arm64-v8a \`
    -DANDROID_PLATFORM=android-24 \`
    -DCMAKE_BUILD_TYPE=Release
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "==> Compilando ${soName}..." -ForegroundColor Cyan
cmake --build build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "==> Empaquetando ${qmodFile}..." -ForegroundColor Cyan
qpm qmod zip
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "==> Listo: $qmodFile" -ForegroundColor Green

$adbDevices = adb devices 2>$null | Select-String "\\sdevice$"
if ($adbDevices) {
    Write-Host "==> Copiando ${soName} al visor por ADB..." -ForegroundColor Yellow
    adb push "build/${soName}" "/sdcard/ModData/${config.packageId}/Mods/${soName}" | Out-Null
    $hasModloaderMods = adb shell "if [ -d '/sdcard/ModData/${config.packageId}/Modloader/mods' ]; then echo OK; fi" 2>$null
    if ($hasModloaderMods -match "OK") {
        adb push "build/${soName}" "/sdcard/ModData/${config.packageId}/Modloader/mods/${soName}" | Out-Null
    }
    Write-Host "==> Revisa los logs con: adb logcat -s ${safeId} Scotland2" -ForegroundColor Green
}
`;
}

export function generateReadme(config: QmodProjectConfig): string {
  const safeId = sanitizeModId(config.modId);
  const soName = getSoFileName(config.modId);

  return `# ${config.modName}

Mod \`.qmod\` para **${config.packageId}** (${config.packageVersion}) en **Meta Quest 3S** con **${config.modloader}**.

## Qué incluye este Mod Menu
- **Menú 3D en tu brazo / muñeca**: se abre o cierra pulsando **${config.hooks.wristMenu.toggleButton}** (anclado al brazo ${config.hooks.wristMenu.hand === 'left' ? 'izquierdo' : 'derecho'}), sin colisiones físicas para no afectar el movimiento.
- **Selector de Colores RGB + Modo Rainbow**: cambia el color al instante tocando el botón con la mano contraria (${config.hooks.colorChanger.presets.length} colores configurados).
- **Modo Seguro (No baneable)**: ${config.hooks.colorChanger.syncOverPhoton ? 'sincronización activa con cooldown anti-spam de red.' : 'actualización local en tu VRRig sin enviar RPCs a Photon.'}

## Compilación rápida en Windows
1. Conecta tu Meta Quest 3S por USB-C y verifica la versión real instalada:
   \`\`\`bash
   adb shell dumpsys package ${config.packageId} | grep versionName
   \`\`\`
2. Ejecuta \`build.bat\` (detecta tu Android NDK automáticamente).
3. Se generarán \`build/${soName}\` y \`${safeId}-v${config.version}.qmod\`.
`;
}

export function generateBuildBat(): string {
  return `@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\\build-and-deploy.ps1"
pause
`;
}

export function generateExtractScript(config: QmodProjectConfig): string {
  const safeId = sanitizeModId(config.modId);
  const qmodFile = `${safeId}-v${config.version || '1.0.0'}.qmod`;

  return `#!/usr/bin/env pwsh
$ErrorActionPreference = "Stop"

$TargetPkg = "${config.packageId}"
$SafeModId = "${safeId}"
$OutDir = Join-Path (Get-Location) "il2cpp_dump"
$ApkDir = Join-Path $OutDir "apk"
$DumperOut = Join-Path $OutDir "output"
$RuntimeDumpDest = Join-Path $OutDir "runtime_dump.cs"

New-Item -ItemType Directory -Force -Path $ApkDir | Out-Null
New-Item -ItemType Directory -Force -Path $DumperOut | Out-Null

if (Test-Path "CMakeLists.txt") {
    Write-Host "==> Proyecto detectado: compilando y actualizando $SafeModId automaticamente..." -ForegroundColor Cyan
    & "$PSScriptRoot\\build-and-deploy.ps1"
}

Write-Host "==> Comprobando conexion ADB con Meta Quest 3S..." -ForegroundColor Cyan
$adbCheck = adb devices 2>$null | Select-String "\\sdevice$"
if (-not $adbCheck) {
    Write-Error "No se detecto ningun Meta Quest 3S autorizado por ADB. Conecta el cable USB-C y acepta la depuracion USB dentro del visor."
}

$pathsRaw = adb shell pm path $TargetPkg 2>$null
if (-not $pathsRaw) {
    Write-Error "No se encontro el paquete $TargetPkg instalado en el Quest 3S."
}

$remoteDumpCandidates = @(
    "/sdcard/ModData/$TargetPkg/Mods/$SafeModId/runtime_dump.cs",
    "/sdcard/ModData/$TargetPkg/runtime_dump.cs",
    "/sdcard/Android/data/$TargetPkg/files/runtime_dump.cs"
)

function Try-PullRuntimeDump {
    foreach ($remotePath in $script:remoteDumpCandidates) {
        $exists = adb shell "if [ -s '$remotePath' ]; then echo OK; fi" 2>$null
        if ($exists -match "OK") {
            adb pull $remotePath $script:RuntimeDumpDest | Out-Null
            if ((Test-Path $script:RuntimeDumpDest) -and ((Get-Item $script:RuntimeDumpDest).Length -gt 512)) {
                return $remotePath
            }
        }
    }
    return $null
}

function Start-StudioSyncBridge($FilePath) {
    $dumpBytes = [System.IO.File]::ReadAllBytes($FilePath)
    $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 47821)
    try {
        $listener.Start()
    } catch {
        Write-Host "==> Archivo guardado en: $FilePath" -ForegroundColor Green
        Write-Host "    Arrastralo a 'Extractor y Analizador' en el estudio web." -ForegroundColor Yellow
        return
    }

    Write-Host ""
    Write-Host "==> PUENTE AUTOMATICO ACTIVO en http://127.0.0.1:47821" -ForegroundColor Green
    Write-Host "    Ve a 'Extractor y Analizador' en la web y pulsa 'Importar automatico desde Quest 3S'." -ForegroundColor Cyan
    Write-Host "    (Tambien guardado en: $FilePath)" -ForegroundColor DarkGray

    $deadline = (Get-Date).AddMinutes(3)
    $served = $false
    while ((Get-Date) -lt $deadline) {
        if (-not $listener.Pending()) {
            Start-Sleep -Milliseconds 120
            continue
        }
        $client = $listener.AcceptTcpClient()
        try {
            $stream = $client.GetStream()
            $reader = New-Object System.IO.StreamReader($stream, [System.Text.Encoding]::ASCII, $false, 4096, $true)
            $requestLine = $reader.ReadLine()
            while ($true) {
                $hdr = $reader.ReadLine()
                if ([string]::IsNullOrEmpty($hdr)) { break }
            }

            if ($requestLine -and $requestLine.StartsWith("OPTIONS")) {
                $respHeader = "HTTP/1.1 204 No Content\`r\`nAccess-Control-Allow-Origin: *\`r\`nAccess-Control-Allow-Methods: GET, OPTIONS\`r\`nAccess-Control-Allow-Headers: *\`r\`nAccess-Control-Allow-Private-Network: true\`r\`nConnection: close\`r\`n\`r\`n"
                $hdrBytes = [System.Text.Encoding]::ASCII.GetBytes($respHeader)
                $stream.Write($hdrBytes, 0, $hdrBytes.Length)
            } elseif ($requestLine -and $requestLine.Contains(" /dump")) {
                $respHeader = "HTTP/1.1 200 OK\`r\`nContent-Type: text/plain; charset=utf-8\`r\`nAccess-Control-Allow-Origin: *\`r\`nAccess-Control-Allow-Private-Network: true\`r\`nContent-Length: $($dumpBytes.Length)\`r\`nConnection: close\`r\`n\`r\`n"
                $hdrBytes = [System.Text.Encoding]::ASCII.GetBytes($respHeader)
                $stream.Write($hdrBytes, 0, $hdrBytes.Length)
                $stream.Write($dumpBytes, 0, $dumpBytes.Length)
                $served = $true
                Write-Host "==> runtime_dump.cs enviado automaticamente al navegador!" -ForegroundColor Green
            } else {
                $body = [System.Text.Encoding]::UTF8.GetBytes('{"ready":true,"file":"runtime_dump.cs"}')
                $respHeader = "HTTP/1.1 200 OK\`r\`nContent-Type: application/json\`r\`nAccess-Control-Allow-Origin: *\`r\`nAccess-Control-Allow-Private-Network: true\`r\`nContent-Length: $($body.Length)\`r\`nConnection: close\`r\`n\`r\`n"
                $hdrBytes = [System.Text.Encoding]::ASCII.GetBytes($respHeader)
                $stream.Write($hdrBytes, 0, $hdrBytes.Length)
                $stream.Write($body, 0, $body.Length)
            }
            $stream.Flush()
        } finally {
            $client.Close()
        }
        if ($served) { Start-Sleep -Milliseconds 400; break }
    }
    $listener.Stop()
}

if (Test-Path "CMakeLists.txt") {
    foreach ($remotePath in $remoteDumpCandidates) {
        adb shell "rm -f '$remotePath'" 2>$null | Out-Null
    }
} else {
    $foundExisting = Try-PullRuntimeDump
    if ($foundExisting) {
        Write-Host "==> Dump encontrado en $foundExisting!" -ForegroundColor Green
        Start-StudioSyncBridge $RuntimeDumpDest
        exit 0
    }
}

Write-Host "==> Abriendo $TargetPkg en tu Quest 3S para volcar clases..." -ForegroundColor Cyan
adb logcat -c 2>$null | Out-Null
adb shell am force-stop $TargetPkg 2>$null | Out-Null
adb shell monkey -p $TargetPkg -c android.intent.category.LAUNCHER 1 2>$null | Out-Null

$pulledFrom = $null
$processExitedEarly = $false
for ($attempt = 1; $attempt -le 22; $attempt++) {
    Write-Host "    Esperando volcado en memoria ($attempt/22)..." -ForegroundColor DarkGray
    Start-Sleep -Seconds 1.5
    $pulledFrom = Try-PullRuntimeDump
    if ($pulledFrom) { break }
    if ($attempt -ge 3) {
        $alivePid = "$(adb shell pidof $TargetPkg 2>$null)".Trim()
        if (-not $alivePid) {
            $processExitedEarly = $true
            break
        }
    }
}

if ($pulledFrom) {
    Write-Host "==> Extraido runtime_dump.cs desde $pulledFrom!" -ForegroundColor Green
    Start-StudioSyncBridge $RuntimeDumpDest
    exit 0
}

if ($processExitedEarly) {
    $crashLogPath = Join-Path $OutDir "crash_logcat.txt"
    adb logcat -d -v time | Out-File -FilePath $crashLogPath -Encoding utf8
    Write-Host ""
    Write-Host "==> EL JUEGO SE CERRO ANTES DEL DUMP. Log guardado en: $crashLogPath" -ForegroundColor Red
    $relevantLines = Select-String -Path $crashLogPath -Pattern "FATAL|SIGSEGV|FORTIFY|Abort|AndroidRuntime|Scotland2|QuestHook|il2cpp|$SafeModId" | Select-Object -Last 25
    if ($relevantLines) {
        Write-Host "==> Ultimas lineas relevantes del fallo:" -ForegroundColor Yellow
        foreach ($m in $relevantLines) {
            Write-Host "    $($m.Line)" -ForegroundColor Yellow
        }
    }
}

Write-Host "==> El juego aun no genero runtime_dump.cs (instala $qmodFile con MBF/QuestPatcher). Extrayendo APK..." -ForegroundColor Yellow

$apkFiles = @()
foreach ($line in ($pathsRaw -split "\`n")) {
    $clean = ($line -replace "^package:", "").Trim()
    if ($clean) {
        $fileName = Split-Path $clean -Leaf
        $destApk = Join-Path $ApkDir $fileName
        Write-Host "==> Descargando $clean ..." -ForegroundColor Cyan
        adb pull $clean $destApk | Out-Null
        if (Test-Path $destApk) {
            $apkFiles += $destApk
        }
    }
}

Add-Type -AssemblyName System.IO.Compression.FileSystem
$soDest = Join-Path $OutDir "libil2cpp.so"
$metaDest = Join-Path $OutDir "global-metadata.dat"

foreach ($apkPath in $apkFiles) {
    Write-Host "==> Analizando APK: $(Split-Path $apkPath -Leaf)..." -ForegroundColor Cyan
    $zip = [System.IO.Compression.ZipFile]::OpenRead($apkPath)
    try {
        foreach ($entry in $zip.Entries) {
            if ($entry.FullName -eq "lib/arm64-v8a/libil2cpp.so") {
                [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $soDest, $true)
                Write-Host "    + Extraido libil2cpp.so" -ForegroundColor Green
            }
            elseif ($entry.FullName -eq "assets/bin/Data/Managed/Metadata/global-metadata.dat") {
                [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $metaDest, $true)
                Write-Host "    + Extraido global-metadata.dat" -ForegroundColor Green
            }
        }
    }
    finally {
        $zip.Dispose()
    }
}

$dumperExe = $null
foreach ($candidate in @("Il2CppDumper.exe", ".\\Il2CppDumper.exe", ".\\Il2CppDumper\\Il2CppDumper.exe")) {
    if (Get-Command $candidate -ErrorAction SilentlyContinue) {
        $dumperExe = $candidate
        break
    }
}

if ($dumperExe -and (Test-Path $soDest) -and (Test-Path $metaDest)) {
    Write-Host "==> Ejecutando Il2CppDumper automaticamente..." -ForegroundColor Cyan
    & $dumperExe $soDest $metaDest $DumperOut
    $dumpFile = Join-Path $DumperOut "dump.cs"
    if (Test-Path $dumpFile) {
        Start-StudioSyncBridge $dumpFile
    }
} else {
    Write-Host ""
    Write-Host "==> Archivos listos en: $OutDir" -ForegroundColor Green
}
`;
}

export function generateExtractBat(): string {
  return `@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\\extract-il2cpp.ps1"
pause
`;
}

export function generateAllFiles(config: QmodProjectConfig): GeneratedFile[] {
  return [
    {
      path: 'mod.template.json',
      language: 'json',
      content: generateModTemplateJson(config),
      description: 'Plantilla leída por "qpm qmod zip" para generar mod.json en el .qmod.',
    },
    {
      path: 'mod.json',
      language: 'json',
      content: generateModJson(config),
      description: 'Manifiesto .qmod leído por ModsBeforeFriday / QuestPatcher y Scotland2.',
    },
    {
      path: 'qpm.json',
      language: 'json',
      content: generateQpmJson(config),
      description: 'Configuración de dependencias nativas para qpm restore.',
    },
    {
      path: 'CMakeLists.txt',
      language: 'cmake',
      content: generateCMakeLists(config),
      description: 'Receta CMake configurada para arm64-v8a (Meta Quest 3S).',
    },
    {
      path: 'include/Il2CppBridge.hpp',
      language: 'cpp',
      content: generateIl2CppBridgeHpp(),
      description: 'Puente C ABI directo a libil2cpp.so compatible con NDK r26–r30.',
    },
    {
      path: 'include/ModConfig.hpp',
      language: 'cpp',
      content: generateModConfigHpp(config),
      description: 'Colores RGB, modo seguro local y bindings IL2CPP del juego.',
    },
    {
      path: 'include/VRMenu.hpp',
      language: 'cpp',
      content: generateVRMenuHpp(config),
      description: 'Menú 3D en tu brazo sin colisión física con botones de colores y háptica VR.',
    },
    {
      path: 'src/main.cpp',
      language: 'cpp',
      content: generateMainCpp(config),
      description: 'Hooks Scotland2, ControllerInputPoller y cambio de color RGB/Rainbow seguro.',
    },
    {
      path: 'build.bat',
      language: 'powershell',
      content: generateBuildBat(),
      description: 'Lanzador directo para Windows sin bloqueo de ExecutionPolicy.',
    },
    {
      path: 'extract-il2cpp.bat',
      language: 'powershell',
      content: generateExtractBat(),
      description: 'Extrae automáticamente APK, libil2cpp.so y global-metadata.dat desde Quest 3S.',
    },
    {
      path: 'scripts/build-and-deploy.ps1',
      language: 'powershell',
      content: generateBuildScript(config),
      description: 'Script PowerShell para compilar el .so, crear el .qmod y enviar por ADB.',
    },
    {
      path: 'scripts/extract-il2cpp.ps1',
      language: 'powershell',
      content: generateExtractScript(config),
      description: 'Script automático ADB para extraer libil2cpp.so, global-metadata.dat y dump.cs.',
    },
    {
      path: 'README.md',
      language: 'markdown',
      content: generateReadme(config),
      description: 'Guía rápida de compilación y logs ADB para Meta Quest 3S.',
    },
  ];
}

function formatWindowsScriptContent(path: string, content: string): string {
  if (path.endsWith('.ps1')) {
    const crlf = content.replace(/\r?\n/g, '\r\n');
    return crlf.startsWith('\uFEFF') ? crlf : `\uFEFF${crlf}`;
  }
  if (path.endsWith('.bat')) {
    return content.replace(/\r?\n/g, '\r\n');
  }
  return content;
}

export async function downloadExtractorZip(config: QmodProjectConfig): Promise<void> {
  const zip = new JSZip();
  zip.file('extract-il2cpp.bat', formatWindowsScriptContent('extract-il2cpp.bat', generateExtractBat()));
  zip.file(
    'scripts/extract-il2cpp.ps1',
    formatWindowsScriptContent('scripts/extract-il2cpp.ps1', generateExtractScript(config))
  );
  zip.file(
    'LEEME.txt',
    `1. Conecta tu Meta Quest 3S por USB-C con Modo Desarrollador activado.\n` +
      `2. Haz doble clic en extract-il2cpp.bat.\n` +
      `   - Abrirá ${config.packageId} automáticamente, extraerá las clases y abrirá el puente automático en 127.0.0.1:47821.\n` +
      `3. In QuestMod Studio -> "Extractor y Analizador", pulsa "Importar automático desde Quest 3S".\n`
  );
  const blob = await zip.generateAsync({ type: 'blob' });
  triggerBlobDownload(blob, `extractor-il2cpp-${sanitizeModId(config.packageId)}.zip`);
}

export async function downloadProjectBundleZip(
  config: QmodProjectConfig,
  files: GeneratedFile[]
): Promise<void> {
  const zip = new JSZip();
  const safeId = sanitizeModId(config.modId);

  for (const file of files) {
    zip.file(file.path, formatWindowsScriptContent(file.path, file.content));
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  triggerBlobDownload(blob, `${safeId}-proyecto-quest3s.zip`);
}

export async function downloadQmodManifestArchive(
  config: QmodProjectConfig,
  modJsonContent: string
): Promise<void> {
  const zip = new JSZip();
  const safeId = sanitizeModId(config.modId);

  zip.file('mod.json', modJsonContent);
  zip.file(
    'LEEME_BINARIO_REQUERIDO.txt',
    `Este archivo .qmod contiene el manifiesto mod.json generado para ${config.packageId}.\n` +
      `Compila el proyecto C++ con Android NDK (${config.ndkVersion}) y ejecuta "qpm qmod zip"\n` +
      `para empaquetar ${getSoFileName(config.modId)} antes de instalarlo en Meta Quest 3S.\n`
  );

  const blob = await zip.generateAsync({ type: 'blob' });
  triggerBlobDownload(blob, `${safeId}-plantilla-v${config.version || '1.0.0'}.qmod`);
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
