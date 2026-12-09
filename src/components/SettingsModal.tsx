import React, { useState } from "react";
import { CheckCircle2, RefreshCw, X, XCircle } from "lucide-react";
import type { AppSettings, CompilerInfo } from "../types";

interface SettingsModalProps {
  settings: AppSettings;
  compilers: CompilerInfo[];
  onRefreshCompilers: () => void;
  onSave: (next: AppSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  compilers,
  onRefreshCompilers,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<AppSettings>({ ...settings });

  const update = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>Cài đặt RustLeaf (LaTeX Compiler &amp; Dịch Anh ↔ Việt)</span>
          <button className="btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          {/* Compiler section */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <strong style={{ fontSize: 13 }}>1. Trình biên dịch LaTeX (Linux &amp; Windows)</strong>
            <button className="btn btn-ghost" onClick={onRefreshCompilers}>
              <RefreshCw size={12} />
              <span>Quét lại</span>
            </button>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 6,
              padding: 8,
              background: "var(--bg-elevated)",
              borderRadius: 6,
            }}
          >
            {compilers.map((c) => (
              <div
                key={c.id}
                style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}
                title={c.path ?? "Chưa cài trên PATH"}
              >
                {c.available ? (
                  <CheckCircle2 size={14} color="var(--accent)" />
                ) : (
                  <XCircle size={14} color="var(--text-muted)" />
                )}
                <span style={{ color: c.available ? "var(--text-primary)" : "var(--text-muted)" }}>
                  {c.id} {c.recommended ? "(Khuyên dùng)" : ""}
                </span>
              </div>
            ))}
          </div>

          <div className="field-row">
            <div className="field">
              <label>Engine mặc định</label>
              <select
                value={draft.compilerEngine}
                onChange={(e) => update("compilerEngine", e.target.value)}
              >
                <option value="auto">Tự động (Tectonic → XeLaTeX → Latexmk → pdfLaTeX)</option>
                <option value="tectonic">Tectonic (Rust, tự tải gói, hỗ trợ Tiếng Việt)</option>
                <option value="xelatex">XeLaTeX</option>
                <option value="latexmk">Latexmk</option>
                <option value="pdflatex">pdfLaTeX</option>
              </select>
            </div>

            <div className="field">
              <label>Đường dẫn binary tùy chỉnh (tùy chọn)</label>
              <input
                value={draft.customCompilerPath}
                onChange={(e) => update("customCompilerPath", e.target.value)}
                placeholder="VD: /usr/local/bin/tectonic hoặc C:\tectonic.exe"
              />
            </div>
          </div>

          <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5 }}>
            <input
              type="checkbox"
              checked={draft.fastCompile}
              onChange={(e) => update("fastCompile", e.target.checked)}
            />
            Chế độ biên dịch nhanh (1-pass, giữ cache .aux — nhanh gấp 3–5 lần)
          </label>

          <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5 }}>
            <input
              type="checkbox"
              checked={draft.autoCompile}
              onChange={(e) => update("autoCompile", e.target.checked)}
            />
            Tự động biên dịch lại PDF sau khi ngừng gõ 2 giây (Auto-compile)
          </label>

          <hr style={{ border: "none", borderTop: "1px solid var(--border)" }} />

          {/* Translator section */}
          <strong style={{ fontSize: 13 }}>2. Dịch thuật Anh ↔ Việt (LaTeX-Aware)</strong>

          <div className="field">
            <label>Nguồn dịch mặc định</label>
            <select
              value={draft.translatorProvider}
              onChange={(e) => update("translatorProvider", e.target.value)}
            >
              <option value="google_free">Google Translate (Miễn phí, không cần API key)</option>
              <option value="gemini">Google Gemini API (Chất lượng học thuật cao)</option>
              <option value="openai">OpenAI / Compatible API (GPT, DeepSeek, Groq...)</option>
              <option value="ollama">Ollama Local (Offline 100%)</option>
            </select>
          </div>

          {draft.translatorProvider === "gemini" && (
            <div className="field-row">
              <div className="field">
                <label>Gemini API Key</label>
                <input
                  type="password"
                  value={draft.geminiApiKey}
                  onChange={(e) => update("geminiApiKey", e.target.value)}
                  placeholder="AIza..."
                />
              </div>
              <div className="field">
                <label>Gemini Model</label>
                <input
                  value={draft.geminiModel}
                  onChange={(e) => update("geminiModel", e.target.value)}
                  placeholder="gemini-2.5-flash"
                />
              </div>
            </div>
          )}

          {draft.translatorProvider === "openai" && (
            <>
              <div className="field">
                <label>OpenAI API Key</label>
                <input
                  type="password"
                  value={draft.openaiApiKey}
                  onChange={(e) => update("openaiApiKey", e.target.value)}
                  placeholder="sk-..."
                />
              </div>
              <div className="field-row">
                <div className="field">
                  <label>Base URL</label>
                  <input
                    value={draft.openaiBaseUrl}
                    onChange={(e) => update("openaiBaseUrl", e.target.value)}
                    placeholder="https://api.openai.com/v1"
                  />
                </div>
                <div className="field">
                  <label>Model</label>
                  <input
                    value={draft.openaiModel}
                    onChange={(e) => update("openaiModel", e.target.value)}
                    placeholder="gpt-4o-mini"
                  />
                </div>
              </div>
            </>
          )}

          {draft.translatorProvider === "ollama" && (
            <div className="field-row">
              <div className="field">
                <label>Ollama URL</label>
                <input
                  value={draft.ollamaBaseUrl}
                  onChange={(e) => update("ollamaBaseUrl", e.target.value)}
                  placeholder="http://localhost:11434"
                />
              </div>
              <div className="field">
                <label>Ollama Model</label>
                <input
                  value={draft.ollamaModel}
                  onChange={(e) => update("ollamaModel", e.target.value)}
                  placeholder="qwen2.5:7b"
                />
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>
            Hủy
          </button>
          <button
            className="btn btn-primary"
            onClick={() => {
              onSave(draft);
              onClose();
            }}
          >
            Lưu cài đặt
          </button>
        </div>
      </div>
    </div>
  );
};
