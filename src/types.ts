export interface FileNode {
  name: string;
  path: string;
  isDir: boolean;
  children: FileNode[];
}

export interface CompilerInfo {
  id: string;
  name: string;
  available: boolean;
  path: string | null;
  recommended: boolean;
}

export interface LogDiagnostic {
  level: "error" | "warning" | "info" | string;
  line: number | null;
  message: string;
}

export interface CompileResult {
  success: boolean;
  engineUsed: string;
  durationMs: number;
  pdfBase64: string | null;
  pdfPath: string | null;
  rawLog: string;
  diagnostics: LogDiagnostic[];
  errorMessage: string | null;
}

export type TranslateDirection = "en_to_vi" | "vi_to_en";

export interface TranslateRequest {
  text: string;
  direction: TranslateDirection;
  preserveLatex: boolean;
  addViPreamble: boolean;
  providerOverride?: string | null;
}

export interface TranslateResult {
  translatedText: string;
  providerUsed: string;
  direction: TranslateDirection | string;
  protectedTokens: number;
  durationMs: number;
}

export interface AppSettings {
  compilerEngine: "auto" | "tectonic" | "xelatex" | "pdflatex" | "latexmk" | string;
  customCompilerPath: string;
  autoCompile: boolean;
  fastCompile: boolean;
  translatorProvider: "google_free" | "gemini" | "openai" | "ollama" | string;
  geminiApiKey: string;
  geminiModel: string;
  openaiApiKey: string;
  openaiBaseUrl: string;
  openaiModel: string;
  ollamaBaseUrl: string;
  ollamaModel: string;
  lastWorkspace: string | null;
}

export interface TemplateInfo {
  id: string;
  name: string;
  description: string;
  language: string;
}

export interface OutlineItem {
  level: number;
  title: string;
  line: number;
}
