import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TopBar } from "./components/TopBar";
import { FileTree } from "./components/FileTree";
import { LatexEditor, type LatexEditorHandle } from "./components/LatexEditor";
import { PdfPreview } from "./components/PdfPreview";
import { TranslatePanel } from "./components/TranslatePanel";
import { SettingsModal } from "./components/SettingsModal";
import { NewProjectModal } from "./components/NewProjectModal";
import {
  DEFAULT_SETTINGS,
  compileLatex,
  createEntry,
  createProjectFromTemplate,
  deleteEntry,
  detectCompilers,
  getDefaultWorkspace,
  listFiles,
  listTemplates,
  loadAppSettings,
  pickFolder,
  readFile,
  saveAppSettings,
  translateText,
  writeFile,
} from "./api/tauri";
import { extractLatexOutline } from "./utils/latexOutline";
import type {
  AppSettings,
  CompileResult,
  CompilerInfo,
  FileNode,
  TemplateInfo,
  TranslateDirection,
  TranslateResult,
} from "./types";

function joinPath(base: string, name: string): string {
  const sep = base.includes("\\") ? "\\" : "/";
  return `${base.replace(/[\\/]+$/, "")}${sep}${name}`;
}

function baseName(p: string): string {
  const parts = p.replace(/[\\/]+$/, "").split(/[\\/]/);
  return parts[parts.length - 1] || p;
}

function parentDir(p: string): string {
  const norm = p.replace(/[\\/]+$/, "");
  const idx = Math.max(norm.lastIndexOf("/"), norm.lastIndexOf("\\"));
  return idx > 0 ? norm.slice(0, idx) : norm;
}

function findFirstTex(nodes: FileNode[]): string | null {
  for (const n of nodes) {
    if (!n.isDir && n.name.toLowerCase() === "main.tex") return n.path;
  }
  for (const n of nodes) {
    if (!n.isDir && n.name.toLowerCase().endsWith(".tex")) return n.path;
    if (n.isDir) {
      const found = findFirstTex(n.children);
      if (found) return found;
    }
  }
  return nodes.find((n) => !n.isDir)?.path ?? null;
}

export default function App() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [compilers, setCompilers] = useState<CompilerInfo[]>([]);
  const [templates, setTemplates] = useState<TemplateInfo[]>([]);

  const [workspaceRoot, setWorkspaceRoot] = useState<string>("");
  const [files, setFiles] = useState<FileNode[]>([]);
  const [activeFile, setActiveFile] = useState<string | null>(null);
  const [content, setContent] = useState<string>("");
  const [dirty, setDirty] = useState<boolean>(false);
  const [selectedText, setSelectedText] = useState<string>("");

  const [compiling, setCompiling] = useState<boolean>(false);
  const [compileResult, setCompileResult] = useState<CompileResult | null>(null);

  const [showTranslatePanel, setShowTranslatePanel] = useState<boolean>(false);
  const [translateDir, setTranslateDir] = useState<TranslateDirection>("en_to_vi");
  const [translateSource, setTranslateSource] = useState<string>("");
  const [translateResult, setTranslateResult] = useState<TranslateResult | null>(null);
  const [translating, setTranslating] = useState<boolean>(false);
  const [translateError, setTranslateError] = useState<string | null>(null);

  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [showNewProject, setShowNewProject] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>("Sẵn sàng");

  const editorRef = useRef<LatexEditorHandle | null>(null);
  const autoCompileTimer = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  const loadWorkspace = useCallback(async (dir: string, targetFile?: string) => {
    try {
      const tree = await listFiles(dir);
      setWorkspaceRoot(dir);
      setFiles(tree);

      const fileToOpen = targetFile || findFirstTex(tree);
      if (fileToOpen) {
        const text = await readFile(fileToOpen);
        setActiveFile(fileToOpen);
        setContent(text);
        setDirty(false);
      } else {
        setActiveFile(null);
        setContent("");
        setDirty(false);
      }
      setStatusMessage(`Đã mở dự án: ${baseName(dir)}`);
    } catch (err) {
      setStatusMessage(`Lỗi mở dự án: ${String(err)}`);
    }
  }, []);

  useEffect(() => {
    (async () => {
      const [loadedSettings, detected, tmpls, defaultDir] = await Promise.all([
        loadAppSettings(),
        detectCompilers(),
        listTemplates(),
        getDefaultWorkspace(),
      ]);
      setSettings(loadedSettings);
      setCompilers(detected);
      setTemplates(tmpls);
      await loadWorkspace(defaultDir);
    })();
  }, [loadWorkspace]);

  const outline = useMemo(() => extractLatexOutline(content), [content]);

  const handleSelectFile = async (path: string) => {
    if (dirty && activeFile) {
      await writeFile(activeFile, content);
    }
    const text = await readFile(path);
    setActiveFile(path);
    setContent(text);
    setDirty(false);
  };

  const handleSave = useCallback(async () => {
    if (!activeFile) return;
    await writeFile(activeFile, content);
    setDirty(false);
    setStatusMessage(`Đã lưu ${baseName(activeFile)}`);
  }, [activeFile, content]);

  const handleCompile = useCallback(async () => {
    if (!activeFile) return;
    setCompiling(true);
    setStatusMessage("Đang biên dịch LaTeX...");
    try {
      await writeFile(activeFile, content);
      setDirty(false);
      const targetTex = activeFile.toLowerCase().endsWith(".tex")
        ? activeFile
        : findFirstTex(files) || activeFile;
      const res = await compileLatex(targetTex, settings);
      setCompileResult(res);
      setStatusMessage(
        res.success
          ? `Biên dịch thành công (${res.engineUsed} • ${res.durationMs}ms)`
          : `Biên dịch lỗi: ${res.errorMessage ?? "Xem Logs"}`
      );
    } catch (err) {
      setStatusMessage(`Lỗi biên dịch: ${String(err)}`);
    } finally {
      setCompiling(false);
    }
  }, [activeFile, content, files, settings]);

  // Auto-compile on edit when enabled
  useEffect(() => {
    if (!settings.autoCompile || !dirty || !activeFile) return;
    if (autoCompileTimer.current) window.clearTimeout(autoCompileTimer.current);
    autoCompileTimer.current = window.setTimeout(() => {
      handleCompile();
    }, 2000);
    return () => {
      if (autoCompileTimer.current) window.clearTimeout(autoCompileTimer.current);
    };
  }, [content, dirty, settings.autoCompile, activeFile, handleCompile]);

  const handleOpenFolder = async () => {
    const picked = await pickFolder();
    if (!picked) return;
    const nextSettings = { ...settings, lastWorkspace: picked };
    setSettings(nextSettings);
    await saveAppSettings(nextSettings);
    await loadWorkspace(picked);
  };

  const handleCreateProject = async (projectDir: string, templateId: string) => {
    try {
      const mainTex = await createProjectFromTemplate(projectDir, templateId);
      const nextSettings = { ...settings, lastWorkspace: projectDir };
      setSettings(nextSettings);
      await saveAppSettings(nextSettings);
      await loadWorkspace(projectDir, mainTex);
    } catch (err) {
      setStatusMessage(`Lỗi tạo dự án: ${String(err)}`);
    }
  };

  const handleCreateEntry = async (name: string, isDir: boolean) => {
    if (!workspaceRoot) return;
    const target = joinPath(workspaceRoot, name);
    try {
      await createEntry(target, isDir, isDir ? undefined : "% New LaTeX file\n");
      const tree = await listFiles(workspaceRoot);
      setFiles(tree);
      if (!isDir) {
        await handleSelectFile(target);
      }
    } catch (err) {
      setStatusMessage(`Lỗi tạo mục mới: ${String(err)}`);
    }
  };

  const handleDeleteEntry = async (path: string) => {
    try {
      await deleteEntry(path);
      const tree = await listFiles(workspaceRoot);
      setFiles(tree);
      if (activeFile === path) {
        const next = findFirstTex(tree);
        if (next) await handleSelectFile(next);
        else {
          setActiveFile(null);
          setContent("");
        }
      }
    } catch (err) {
      setStatusMessage(`Lỗi xóa: ${String(err)}`);
    }
  };

  const runTranslation = async (
    textToTranslate: string,
    dir: TranslateDirection,
    opts: { preserveLatex: boolean; addViPreamble: boolean; providerOverride: string | null }
  ) => {
    if (!textToTranslate.trim()) return;
    setTranslating(true);
    setTranslateError(null);
    setStatusMessage(
      dir === "en_to_vi" ? "Đang dịch Tiếng Anh → Tiếng Việt..." : "Đang dịch Tiếng Việt → Tiếng Anh..."
    );
    try {
      const res = await translateText(
        {
          text: textToTranslate,
          direction: dir,
          preserveLatex: opts.preserveLatex,
          addViPreamble: opts.addViPreamble,
          providerOverride: opts.providerOverride,
        },
        settings
      );
      setTranslateResult(res);
      setStatusMessage(
        `Dịch xong (${res.providerUsed}, bảo vệ ${res.protectedTokens} lệnh LaTeX, ${res.durationMs}ms)`
      );
    } catch (err) {
      const msg = String(err);
      setTranslateError(msg);
      setStatusMessage(`Lỗi dịch: ${msg}`);
    } finally {
      setTranslating(false);
    }
  };

  const handleQuickTranslate = async (dir: TranslateDirection) => {
    const sel = editorRef.current?.getSelection().text || "";
    const text = sel.trim() ? sel : content;
    setTranslateDir(dir);
    setTranslateSource(text);
    setShowTranslatePanel(true);
    await runTranslation(text, dir, {
      preserveLatex: true,
      addViPreamble: dir === "en_to_vi",
      providerOverride: null,
    });
  };

  const handleSaveBilingualFile = async (translated: string, dir: TranslateDirection) => {
    if (!activeFile || !workspaceRoot) return;
    const suffix = dir === "en_to_vi" ? "_vi" : "_en";
    const name = baseName(activeFile);
    const newName = name.endsWith(".tex")
      ? `${name.slice(0, -4)}${suffix}.tex`
      : `${name}${suffix}.tex`;
    const newPath = joinPath(parentDir(activeFile), newName);
    await writeFile(newPath, translated);
    const tree = await listFiles(workspaceRoot);
    setFiles(tree);
    await handleSelectFile(newPath);
    setStatusMessage(`Đã tạo file song ngữ: ${newName}`);
  };

  const handleSaveSettings = async (next: AppSettings) => {
    setSettings(next);
    await saveAppSettings(next);
    setStatusMessage("Đã lưu cài đặt");
  };

  const availableCompilerCount = compilers.filter((c) => c.available).length;

  return (
    <div className="app-shell">
      <TopBar
        workspaceName={workspaceRoot ? baseName(workspaceRoot) : "RustLeaf"}
        activeFileName={activeFile ? baseName(activeFile) : null}
        dirty={dirty}
        compiling={compiling}
        translating={translating}
        theme={theme}
        settings={settings}
        showTranslatePanel={showTranslatePanel}
        onOpenFolder={handleOpenFolder}
        onNewProject={() => setShowNewProject(true)}
        onSave={handleSave}
        onCompile={handleCompile}
        onQuickTranslate={handleQuickTranslate}
        onToggleTranslatePanel={() => setShowTranslatePanel((v) => !v)}
        onOpenSettings={() => setShowSettings(true)}
        onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
      />

      <main className="workspace-body">
        <FileTree
          workspaceRoot={workspaceRoot}
          files={files}
          activeFile={activeFile}
          outline={outline}
          onSelectFile={handleSelectFile}
          onCreateFile={handleCreateEntry}
          onDeleteEntry={handleDeleteEntry}
          onRefresh={() => workspaceRoot && loadWorkspace(workspaceRoot, activeFile ?? undefined)}
          onJumpToLine={(line) => editorRef.current?.jumpToLine(line)}
        />

        <section className="center-pane">
          <div className="editor-header">
            <span style={{ fontWeight: 600, fontSize: 12 }}>
              {activeFile ? baseName(activeFile) : "Chưa mở file"}
              {dirty ? " (chưa lưu)" : ""}
            </span>
            <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
              {selectedText
                ? `Đang chọn ${selectedText.length} ký tự — nhấn En → Vi hoặc Vi → En để dịch`
                : "Ctrl+S: Lưu • Ctrl+Enter: Biên dịch PDF"}
            </span>
          </div>

          <LatexEditor
            ref={editorRef}
            value={content}
            theme={theme}
            onChange={(next) => {
              setContent(next);
              setDirty(true);
            }}
            onSelectionChange={setSelectedText}
            onSaveShortcut={handleSave}
            onCompileShortcut={handleCompile}
          />

          {showTranslatePanel && (
            <TranslatePanel
              direction={translateDir}
              sourceText={translateSource}
              result={translateResult}
              translating={translating}
              error={translateError}
              hasSelection={selectedText.trim().length > 0}
              defaultProvider={settings.translatorProvider}
              onDirectionChange={setTranslateDir}
              onSourceChange={setTranslateSource}
              onLoadSelection={() => setTranslateSource(editorRef.current?.getSelection().text || "")}
              onLoadFullDocument={() => setTranslateSource(content)}
              onTranslate={(opts) => runTranslation(translateSource, translateDir, opts)}
              onApplyToSelection={(txt) => editorRef.current?.replaceSelection(txt)}
              onInsertBelow={(txt) => editorRef.current?.insertAfterSelection(txt)}
              onReplaceDocument={(txt) => {
                setContent(txt);
                setDirty(true);
              }}
              onSaveBilingualFile={handleSaveBilingualFile}
              onClose={() => setShowTranslatePanel(false)}
            />
          )}
        </section>

        <PdfPreview
          sourceTex={content}
          compileResult={compileResult}
          compiling={compiling}
          onJumpToLine={(line) => editorRef.current?.jumpToLine(line)}
        />
      </main>

      <footer className="statusbar">
        <span>{statusMessage}</span>
        <span>
          Compiler: <strong>{settings.compilerEngine}</strong> ({availableCompilerCount} khả dụng) •
          Dịch: <strong>{settings.translatorProvider}</strong>
        </span>
      </footer>

      {showSettings && (
        <SettingsModal
          settings={settings}
          compilers={compilers}
          onRefreshCompilers={async () => setCompilers(await detectCompilers())}
          onSave={handleSaveSettings}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showNewProject && (
        <NewProjectModal
          templates={templates}
          defaultParentDir={workspaceRoot ? parentDir(workspaceRoot) : ""}
          onPickFolder={pickFolder}
          onCreate={handleCreateProject}
          onClose={() => setShowNewProject(false)}
        />
      )}
    </div>
  );
}
