import { invoke } from "@tauri-apps/api/core";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import type {
  AppSettings,
  CompileResult,
  CompilerInfo,
  FileNode,
  TemplateInfo,
  TranslateRequest,
  TranslateResult,
} from "../types";

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export const DEFAULT_SETTINGS: AppSettings = {
  compilerEngine: "auto",
  customCompilerPath: "",
  autoCompile: false,
  fastCompile: true,
  translatorProvider: "google_free",
  geminiApiKey: "",
  geminiModel: "gemini-2.5-flash",
  openaiApiKey: "",
  openaiBaseUrl: "https://api.openai.com/v1",
  openaiModel: "gpt-4o-mini",
  ollamaBaseUrl: "http://localhost:11434",
  ollamaModel: "qwen2.5:7b",
  lastWorkspace: null,
};

export async function getDefaultWorkspace(): Promise<string> {
  if (!isTauriRuntime()) return "/demo-project";
  return invoke<string>("get_default_workspace");
}

export async function pickFolder(): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  const selected = await openDialog({
    directory: true,
    multiple: false,
    title: "Chọn thư mục dự án LaTeX",
  });
  return typeof selected === "string" ? selected : null;
}

export async function listFiles(root: string): Promise<FileNode[]> {
  if (!isTauriRuntime()) {
    return [
      { name: "main.tex", path: "/demo-project/main.tex", isDir: false, children: [] },
      { name: "references.bib", path: "/demo-project/references.bib", isDir: false, children: [] },
    ];
  }
  return invoke<FileNode[]>("list_files", { root });
}

export async function readFile(path: string): Promise<string> {
  if (!isTauriRuntime()) {
    return `\\documentclass[12pt,a4paper]{article}\n\\usepackage{amsmath}\n\\title{RustLeaf Preview}\n\\begin{document}\n\\maketitle\n\\section{Introduction}\nRun inside Tauri desktop app for full LaTeX compilation and translation.\n\\end{document}\n`;
  }
  return invoke<string>("read_file", { path });
}

export async function writeFile(path: string, content: string): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke<void>("write_file", { path, content });
}

export async function createEntry(
  path: string,
  isDir: boolean,
  initialContent?: string
): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke<void>("create_entry", {
    path,
    isDir,
    initialContent: initialContent ?? null,
  });
}

export async function renameEntry(oldPath: string, newPath: string): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke<void>("rename_entry", { oldPath, newPath });
}

export async function deleteEntry(path: string): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke<void>("delete_entry", { path });
}

export async function listTemplates(): Promise<TemplateInfo[]> {
  if (!isTauriRuntime()) {
    return [
      {
        id: "bilingual_paper",
        name: "Academic Paper (En/Vi Ready)",
        description: "Unicode ready for Tectonic / XeLaTeX",
        language: "en/vi",
      },
    ];
  }
  return invoke<TemplateInfo[]>("list_templates");
}

export async function createProjectFromTemplate(
  projectDir: string,
  templateId: string
): Promise<string> {
  if (!isTauriRuntime()) return `${projectDir}/main.tex`;
  return invoke<string>("create_project_from_template", { projectDir, templateId });
}

export async function detectCompilers(): Promise<CompilerInfo[]> {
  if (!isTauriRuntime()) return [];
  return invoke<CompilerInfo[]>("detect_compilers");
}

export async function compileLatex(
  texFilePath: string,
  appSettings: AppSettings
): Promise<CompileResult> {
  if (!isTauriRuntime()) {
    return {
      success: false,
      engineUsed: "browser-preview",
      durationMs: 0,
      pdfBase64: null,
      pdfPath: null,
      rawLog: "LaTeX compilation requires the Tauri desktop runtime.",
      diagnostics: [],
      errorMessage: "Chế độ trình duyệt không hỗ trợ biên dịch LaTeX. Hãy chạy bằng ứng dụng desktop RustLeaf.",
    };
  }
  return invoke<CompileResult>("compile_latex", { texFilePath, appSettings });
}

export async function translateText(
  request: TranslateRequest,
  appSettings: AppSettings
): Promise<TranslateResult> {
  if (!isTauriRuntime()) {
    return {
      translatedText: request.text,
      providerUsed: "browser-preview",
      direction: request.direction,
      protectedTokens: 0,
      durationMs: 0,
    };
  }
  return invoke<TranslateResult>("translate_text", { request, appSettings });
}

export async function loadAppSettings(): Promise<AppSettings> {
  if (!isTauriRuntime()) return DEFAULT_SETTINGS;
  return invoke<AppSettings>("load_app_settings");
}

export async function saveAppSettings(appSettings: AppSettings): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke<void>("save_app_settings", { appSettings });
}
