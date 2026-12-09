import React, { useState } from "react";
import {
  ArrowLeftRight,
  Check,
  Copy,
  CornerDownLeft,
  Eraser,
  Languages,
  Loader2,
  X,
} from "lucide-react";
import type { TranslateDirection, TranslateResult } from "../types";

interface TranslatePanelProps {
  direction: TranslateDirection;
  sourceText: string;
  result: TranslateResult | null;
  translating: boolean;
  error: string | null;
  hasSelection: boolean;
  defaultProvider: string;
  onDirectionChange: (dir: TranslateDirection) => void;
  onSourceChange: (text: string) => void;
  onClear: () => void;
  onLoadSelection: () => void;
  onTranslate: (opts: {
    preserveLatex: boolean;
    addViPreamble: boolean;
    providerOverride: string | null;
  }) => void;
  onInsertAtCursor: (text: string) => void;
  onClose: () => void;
}

export const TranslatePanel: React.FC<TranslatePanelProps> = ({
  direction,
  sourceText,
  result,
  translating,
  error,
  hasSelection,
  defaultProvider,
  onDirectionChange,
  onSourceChange,
  onClear,
  onLoadSelection,
  onTranslate,
  onInsertAtCursor,
  onClose,
}) => {
  const [preserveLatex, setPreserveLatex] = useState(true);
  const [providerOverride, setProviderOverride] = useState<string>("");
  const [copied, setCopied] = useState(false);

  const translatedText = result?.translatedText ?? "";

  const triggerTranslate = () => {
    if (!sourceText.trim() || translating) return;
    onTranslate({
      preserveLatex,
      addViPreamble: false,
      providerOverride: providerOverride || null,
    });
  };

  const handleSwapDirection = () => {
    const nextDir: TranslateDirection = direction === "en_to_vi" ? "vi_to_en" : "en_to_vi";
    onDirectionChange(nextDir);
    if (translatedText.trim()) {
      onSourceChange(translatedText);
    }
  };

  const handleCopy = async () => {
    if (!translatedText) return;
    await navigator.clipboard.writeText(translatedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="translate-panel">
      <div className="translate-header">
        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          <Languages size={15} color="var(--blue)" />
          <strong>Khung dịch riêng (Anh ↔ Việt)</strong>

          <button
            className="btn btn-outline"
            onClick={handleSwapDirection}
            title="Đảo chiều dịch Anh ↔ Việt"
          >
            <span>{direction === "en_to_vi" ? "English → Tiếng Việt" : "Tiếng Việt → English"}</span>
            <ArrowLeftRight size={12} />
          </button>

          <select
            value={providerOverride}
            onChange={(e) => setProviderOverride(e.target.value)}
            title="Nguồn dịch"
            style={{ padding: "4px 6px", fontSize: 12 }}
          >
            <option value="">Mặc định ({defaultProvider})</option>
            <option value="google_free">Google Translate (Miễn phí)</option>
            <option value="gemini">Gemini API</option>
            <option value="openai">OpenAI / Compatible</option>
            <option value="ollama">Ollama (Offline)</option>
          </select>

          <label style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11.5 }}>
            <input
              type="checkbox"
              checked={preserveLatex}
              onChange={(e) => setPreserveLatex(e.target.checked)}
            />
            Giữ lệnh LaTeX &amp; Toán
          </label>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button
            className="btn btn-blue"
            disabled={translating || !sourceText.trim()}
            onClick={triggerTranslate}
            title="Dịch văn bản vừa nhập (Ctrl+Enter)"
          >
            {translating ? <Loader2 size={13} className="spin" /> : <Languages size={13} />}
            <span>{translating ? "Đang dịch..." : "Dịch (Ctrl+Enter)"}</span>
          </button>

          <button className="btn-icon" onClick={onClose} title="Đóng khung dịch">
            <X size={15} />
          </button>
        </div>
      </div>

      {error && (
        <div
          style={{
            padding: "5px 10px",
            background: "rgba(239,68,68,0.14)",
            color: "var(--danger)",
            fontSize: 12,
            borderBottom: "1px solid var(--border)",
          }}
        >
          {error}
        </div>
      )}

      <div className="translate-body">
        <div className="translate-col">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: 11.5, color: "var(--text-secondary)", fontWeight: 600 }}>
              Nhập nội dung cần dịch ({direction === "en_to_vi" ? "Tiếng Anh" : "Tiếng Việt"})
            </span>
            <div style={{ display: "flex", gap: 4 }}>
              {hasSelection && (
                <button
                  className="btn btn-ghost"
                  style={{ padding: "2px 6px", fontSize: 11.5 }}
                  onClick={onLoadSelection}
                  title="Đưa đoạn đang bôi đen trong editor vào ô dịch"
                >
                  Lấy đoạn bôi đen
                </button>
              )}
              <button
                className="btn btn-ghost"
                style={{ padding: "2px 6px", fontSize: 11.5 }}
                onClick={onClear}
                disabled={!sourceText && !translatedText}
                title="Xóa nội dung ô dịch"
              >
                <Eraser size={12} />
                <span>Xóa</span>
              </button>
            </div>
          </div>
          <textarea
            value={sourceText}
            onChange={(e) => onSourceChange(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                triggerTranslate();
              }
            }}
            placeholder={
              direction === "en_to_vi"
                ? "Nhập hoặc dán từ/câu/đoạn tiếng Anh muốn dịch... (Ctrl+Enter để dịch)"
                : "Nhập hoặc dán từ/câu/đoạn tiếng Việt muốn dịch... (Ctrl+Enter để dịch)"
            }
          />
        </div>

        <div className="translate-col">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
            <span style={{ fontSize: 11.5, color: "var(--text-secondary)", fontWeight: 600 }}>
              Kết quả ({direction === "en_to_vi" ? "Tiếng Việt" : "Tiếng Anh"})
              {result && (
                <span style={{ fontWeight: 400, marginLeft: 6, color: "var(--accent)" }}>
                  • {result.providerUsed} • {result.durationMs}ms
                </span>
              )}
            </span>

            <div style={{ display: "flex", gap: 4 }}>
              <button
                className="btn btn-outline"
                style={{ padding: "2px 7px", fontSize: 11.5 }}
                disabled={!translatedText}
                onClick={handleCopy}
                title="Sao chép bản dịch"
              >
                {copied ? <Check size={12} /> : <Copy size={12} />}
                <span>{copied ? "Đã chép" : "Chép"}</span>
              </button>
              <button
                className="btn btn-primary"
                style={{ padding: "2px 7px", fontSize: 11.5 }}
                disabled={!translatedText}
                onClick={() => onInsertAtCursor(translatedText)}
                title="Chèn bản dịch vào vị trí con trỏ đang gõ trong tài liệu LaTeX"
              >
                <CornerDownLeft size={12} />
                <span>Chèn vào bài</span>
              </button>
            </div>
          </div>

          <textarea
            readOnly
            value={translatedText}
            placeholder="Bản dịch sẽ hiển thị tại đây. Bạn có thể bấm 'Chép' hoặc 'Chèn vào bài' khi cần."
          />
        </div>
      </div>
    </div>
  );
};
