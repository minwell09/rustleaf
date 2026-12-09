import React, { useState } from "react";
import { FolderOpen, X } from "lucide-react";
import type { TemplateInfo } from "../types";

interface NewProjectModalProps {
  templates: TemplateInfo[];
  defaultParentDir: string;
  onPickFolder: () => Promise<string | null>;
  onCreate: (projectDir: string, templateId: string) => void;
  onClose: () => void;
}

export const NewProjectModal: React.FC<NewProjectModalProps> = ({
  templates,
  defaultParentDir,
  onPickFolder,
  onCreate,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState(templates[0]?.id ?? "bilingual_paper");
  const [projectName, setProjectName] = useState("my-paper");
  const [parentDir, setParentDir] = useState(defaultParentDir);

  const sep = parentDir.includes("\\") ? "\\" : "/";
  const fullPath = `${parentDir.replace(/[\\/]+$/, "")}${sep}${projectName.trim() || "my-paper"}`;

  const handleBrowse = async () => {
    const picked = await onPickFolder();
    if (picked) setParentDir(picked);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>Tạo dự án LaTeX từ mẫu (Overleaf Templates)</span>
          <button className="btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="field-row">
            <div className="field">
              <label>Tên thư mục dự án</label>
              <input
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="vd: luan-van-2026"
              />
            </div>
            <div className="field">
              <label>Thư mục chứa</label>
              <div style={{ display: "flex", gap: 6 }}>
                <input
                  style={{ flex: 1 }}
                  value={parentDir}
                  onChange={(e) => setParentDir(e.target.value)}
                />
                <button className="btn btn-outline" onClick={handleBrowse}>
                  <FolderOpen size={14} />
                </button>
              </div>
            </div>
          </div>

          <div className="field">
            <label>Chọn mẫu tài liệu</label>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {templates.map((t) => (
                <div
                  key={t.id}
                  className={`template-card ${selectedId === t.id ? "selected" : ""}`}
                  onClick={() => setSelectedId(t.id)}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{t.name}</div>
                    <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>
                      {t.description}
                    </div>
                  </div>
                  <span className="pill">{t.language}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>
            Hủy
          </button>
          <button
            className="btn btn-primary"
            onClick={() => {
              onCreate(fullPath, selectedId);
              onClose();
            }}
          >
            Tạo dự án
          </button>
        </div>
      </div>
    </div>
  );
};
