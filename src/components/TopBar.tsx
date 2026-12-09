import React from "react";
import {
  FilePlus2,
  FolderOpen,
  Languages,
  Leaf,
  Loader2,
  Moon,
  Play,
  Save,
  Settings,
  Sun,
} from "lucide-react";
import type { AppSettings } from "../types";

interface TopBarProps {
  workspaceName: string;
  activeFileName: string | null;
  dirty: boolean;
  compiling: boolean;
  theme: "dark" | "light";
  settings: AppSettings;
  showTranslatePanel: boolean;
  onOpenFolder: () => void;
  onNewProject: () => void;
  onSave: () => void;
  onCompile: () => void;
  onToggleTranslatePanel: () => void;
  onOpenSettings: () => void;
  onToggleTheme: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  workspaceName,
  activeFileName,
  dirty,
  compiling,
  theme,
  settings,
  showTranslatePanel,
  onOpenFolder,
  onNewProject,
  onSave,
  onCompile,
  onToggleTranslatePanel,
  onOpenSettings,
  onToggleTheme,
}) => {
  return (
    <header className="topbar">
      <div className="topbar-group">
        <div className="brand">
          <Leaf size={18} />
          <span>RustLeaf</span>
        </div>

        <button className="btn btn-ghost" onClick={onOpenFolder} title="Mở thư mục dự án">
          <FolderOpen size={14} />
          <span>Mở dự án</span>
        </button>

        <button className="btn btn-ghost" onClick={onNewProject} title="Tạo dự án từ mẫu Overleaf">
          <FilePlus2 size={14} />
          <span>Mẫu mới</span>
        </button>

        <span className="pill" title={workspaceName}>
          {workspaceName}
          {activeFileName ? ` / ${activeFileName}${dirty ? " •" : ""}` : ""}
        </span>
      </div>

      <div className="topbar-group">
        <button
          className={`btn ${showTranslatePanel ? "btn-blue" : "btn-outline"}`}
          onClick={onToggleTranslatePanel}
          title="Mở khung dịch Anh ↔ Việt độc lập (nhập từ/câu cần dịch riêng biệt)"
        >
          <Languages size={14} />
          <span>Dịch Anh ↔ Việt</span>
        </button>

        <button className="btn btn-ghost" onClick={onSave} disabled={!dirty} title="Lưu (Ctrl+S)">
          <Save size={14} />
          <span>Lưu</span>
        </button>

        <button
          className="btn btn-primary"
          onClick={onCompile}
          disabled={compiling}
          title={`Biên dịch LaTeX → PDF bằng ${settings.compilerEngine} (Ctrl+Enter)`}
        >
          {compiling ? <Loader2 size={14} className="spin" /> : <Play size={14} />}
          <span>{compiling ? "Đang biên dịch..." : "Recompile"}</span>
        </button>

        <button className="btn-icon" onClick={onToggleTheme} title="Đổi giao diện Sáng / Tối">
          {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
        </button>

        <button className="btn-icon" onClick={onOpenSettings} title="Cài đặt Compiler & Dịch thuật">
          <Settings size={15} />
        </button>
      </div>
    </header>
  );
};
