import React, { useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  FileCode2,
  FilePlus,
  FileText,
  Folder,
  FolderPlus,
  ListTree,
  RefreshCw,
  Trash2,
} from "lucide-react";
import type { FileNode, OutlineItem } from "../types";

interface FileTreeProps {
  workspaceRoot: string;
  files: FileNode[];
  activeFile: string | null;
  outline: OutlineItem[];
  onSelectFile: (path: string) => void;
  onCreateFile: (name: string, isDir: boolean) => void;
  onDeleteEntry: (path: string) => void;
  onRefresh: () => void;
  onJumpToLine: (line: number) => void;
}

export const FileTree: React.FC<FileTreeProps> = ({
  files,
  activeFile,
  outline,
  onSelectFile,
  onCreateFile,
  onDeleteEntry,
  onRefresh,
  onJumpToLine,
}) => {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [creatingMode, setCreatingMode] = useState<"file" | "dir" | null>(null);
  const [newName, setNewName] = useState("");

  const toggleDir = (path: string) => {
    setExpanded((prev) => ({ ...prev, [path]: !prev[path] }));
  };

  const submitCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed || !creatingMode) return;
    onCreateFile(trimmed, creatingMode === "dir");
    setNewName("");
    setCreatingMode(null);
  };

  const renderNodes = (nodes: FileNode[], depth = 0) =>
    nodes.map((node) => {
      const isExpanded = expanded[node.path] ?? true;
      const isActive = activeFile === node.path;
      const isTex = node.name.endsWith(".tex") || node.name.endsWith(".bib");

      return (
        <div key={node.path}>
          <div
            className={`tree-row ${isActive ? "active" : ""}`}
            style={{ paddingLeft: `${8 + depth * 14}px` }}
            onClick={() => (node.isDir ? toggleDir(node.path) : onSelectFile(node.path))}
          >
            <div className="tree-row-left">
              {node.isDir ? (
                <>
                  {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                  <Folder size={14} />
                </>
              ) : isTex ? (
                <FileCode2 size={14} />
              ) : (
                <FileText size={14} />
              )}
              <span className="tree-row-name" title={node.name}>
                {node.name}
              </span>
            </div>

            <div className="tree-row-actions">
              <button
                className="btn-icon"
                title="Xóa"
                onClick={(e) => {
                  e.stopPropagation();
                  if (window.confirm(`Xóa "${node.name}"?`)) {
                    onDeleteEntry(node.path);
                  }
                }}
              >
                <Trash2 size={12} />
              </button>
            </div>
          </div>

          {node.isDir && isExpanded && node.children.length > 0 && (
            <div>{renderNodes(node.children, depth + 1)}</div>
          )}
        </div>
      );
    });

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <span>Tệp dự án</span>
        <div style={{ display: "flex", gap: 2 }}>
          <button
            className="btn-icon"
            title="Tạo file mới"
            onClick={() => {
              setCreatingMode("file");
              setNewName("section1.tex");
            }}
          >
            <FilePlus size={13} />
          </button>
          <button
            className="btn-icon"
            title="Tạo thư mục mới"
            onClick={() => {
              setCreatingMode("dir");
              setNewName("chapters");
            }}
          >
            <FolderPlus size={13} />
          </button>
          <button className="btn-icon" title="Làm mới" onClick={onRefresh}>
            <RefreshCw size={13} />
          </button>
        </div>
      </div>

      {creatingMode && (
        <form onSubmit={submitCreate} style={{ padding: 6, borderBottom: "1px solid var(--border)" }}>
          <input
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={creatingMode === "dir" ? "Tên thư mục..." : "Tên file (vd: intro.tex)..."}
            style={{ width: "100%", marginBottom: 4 }}
          />
          <div style={{ display: "flex", gap: 4, justifyContent: "flex-end" }}>
            <button type="button" className="btn btn-ghost" onClick={() => setCreatingMode(null)}>
              Hủy
            </button>
            <button type="submit" className="btn btn-primary">
              Tạo
            </button>
          </div>
        </form>
      )}

      <div className="sidebar-section">
        {files.length === 0 ? (
          <div style={{ padding: 10, color: "var(--text-muted)", fontSize: 12 }}>
            Thư mục trống. Hãy tạo file <code>main.tex</code>.
          </div>
        ) : (
          renderNodes(files)
        )}
      </div>

      <div className="sidebar-outline">
        <div className="sidebar-header">
          <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <ListTree size={13} />
            Mục lục tài liệu
          </span>
        </div>
        <div className="sidebar-section">
          {outline.length === 0 ? (
            <div style={{ padding: 8, color: "var(--text-muted)", fontSize: 12 }}>
              Chưa có \section nào.
            </div>
          ) : (
            outline.map((item, idx) => (
              <div
                key={`${item.line}-${idx}`}
                className="tree-row"
                style={{ paddingLeft: `${8 + Math.max(0, item.level - 1) * 10}px` }}
                onClick={() => onJumpToLine(item.line)}
                title={`Dòng ${item.line}: ${item.title}`}
              >
                <span className="tree-row-name">{item.title}</span>
                <span style={{ fontSize: 10.5, color: "var(--text-muted)" }}>L{item.line}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </aside>
  );
};
