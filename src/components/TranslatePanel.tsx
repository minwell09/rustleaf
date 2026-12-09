import React, { useState } from "react";
import {
  ArrowLeftRight,
  Check,
  Copy,
  FileOutput,
  Languages,
  Loader2,
  Replace,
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
  onLoadSelection: () => void;
  onLoadFullDocument: () => void;
  onTranslate: (opts: {
    preserveLatex: boolean;
    addViPreamble: boolean;
    providerOverride: string | null;
  }) => void;
  onApplyToSelection: (text: string) => void;
  onInsertBelow: (text: string) => void;
  onReplaceDocument: (text: string) => void;
  onSaveBilingualFile: (text: string, direction: TranslateDirection) => void;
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
  onLoadSelection,
  onLoadFullDocument,
  onTranslate,
  onApplyToSelection,
  onInsertBelow,
  onReplaceDocument,
  onSaveBilingualFile,
  onClose,
}) => {
  const [preserveLatex, setPreserveLatex] = useState(true);
  const [addViPreamble, setAddViPreamble] = useState(true);
  const [providerOverride, setProviderOverride] = useState<string>("");
  const [copied, setCopied] = useState(false);

  const translatedText = result?.translatedText ?? "";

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
          <strong>Dịch LaTeX Anh ↔ Việt</strong>

          <button
            className="btn btn-outline"
            onClick={() =>
              onDirectionChange(direction === "en_to_vi" ? "vi_to_en" : "en_to_vi")
            }
            title="Đảo chiều dịch"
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
            Giữ nguyên LaTeX &amp; Toán
          </label>

          {direction === "en_to_vi" && (
            <label style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11.5 }}>
              <input
                type="checkbox"
                checked={addViPreamble}
                onChange={(e) => setAddViPreamble(e.target.checked)}
              />
              Thêm fontspec (Tiếng Việt)
            </label>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button
            className="btn btn-blue"
            disabled={translating || !sourceText.trim()}
            onClick={() =>
              onTranslate({
                preserveLatex,
                addViPreamble,
                providerOverride: providerOverride || null,
              })
            }
          >
            {translating ? <Loader2 size={13} className="spin" /> : <Languages size={13} />}
            <span>{translating ? "Đang dịch..." : "Dịch ngay"}</span>
          </button>

          <button className="btn-icon" onClick={onClose} title="Đóng bảng dịch">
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
              Văn bản gốc ({direction === "en_to_vi" ? "Tiếng Anh" : "Tiếng Việt"})
            </span>
            <div style={{ display: "flex", gap: 4 }}>
              <button
                className="btn btn-ghost"
                style={{ padding: "2px 6px", fontSize: 11.5 }}
                onClick={onLoadSelection}
                disabled={!hasSelection}
              >
                Lấy đoạn bôi đen
              </button>
              <button
                className="btn btn-ghost"
                style={{ padding: "2px 6px", fontSize: 11.5 }}
                onClick={onLoadFullDocument}
              >
                Lấy toàn file
              </button>
            </div>
          </div>
          <textarea
            value={sourceText}
            onChange={(e) => onSourceChange(e.target.value)}
            placeholder="Dán văn bản LaTeX hoặc nhấn 'Lấy đoạn bôi đen' / 'Lấy toàn file'..."
          />
        </div>

        <div className="translate-col">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
            <span style={{ fontSize: 11.5, color: "var(--text-secondary)", fontWeight: 600 }}>
              Bản dịch ({direction === "en_to_vi" ? "Tiếng Việt" : "Tiếng Anh"})
              {result && (
                <span style={{ fontWeight: 400, marginLeft: 6, color: "var(--accent)" }}>
                  • {result.providerUsed} • bảo vệ {result.protectedTokens} token • {result.durationMs}ms
                </span>
              )}
            </span>

            <div style={{ display: "flex", gap: 3 }}>
              <button
                className="btn btn-ghost"
                style={{ padding: "2px 6px", fontSize: 11.5 }}
                disabled={!translatedText}
                onClick={handleCopy}
                title="Sao chép bản dịch"
              >
                {copied ? <Check size={12} /> : <Copy size={12} />}
              </button>
              <button
                className="btn btn-ghost"
                style={{ padding: "2px 6px", fontSize: 11.5 }}
                disabled={!translatedText || !hasSelection}
                onClick={() => onApplyToSelection(translatedText)}
                title="Thay thế đoạn đang bôi đen trong editor"
              >
                <Replace size={12} />
                <span>Thay đoạn chọn</span>
              </button>
              <button
                className="btn btn-ghost"
                style={{ padding: "2px 6px", fontSize: 11.5 }}
                disabled={!translatedText}
                onClick={() => onInsertBelow(translatedText)}
                title="Chèn bản dịch ngay dưới con trỏ"
              >
                Chèn dưới
              </button>
              <button
                className="btn btn-ghost"
                style={{ padding: "2px 6px", fontSize: 11.5 }}
                disabled={!translatedText}
                onClick={() => onReplaceDocument(translatedText)}
                title="Thay toàn bộ nội dung file hiện tại"
              >
                Thay cả file
              </button>
              <button
                className="btn btn-outline"
                style={{ padding: "2px 6px", fontSize: 11.5 }}
                disabled={!translatedText}
                onClick={() => onSaveBilingualFile(translatedText, direction)}
                title="Lưu thành file song ngữ mới (*_vi.tex hoặc *_en.tex)"
              >
                <FileOutput size={12} />
                <span>Lưu file mới</span>
              </button>
            </div>
          </div>

          <textarea
            readOnly
            value={translatedText}
            placeholder="Kết quả dịch sẽ hiển thị tại đây (giữ nguyên toàn bộ công thức toán và lệnh LaTeX)..."
          />
        </div>
      </div>
    </div>
  );
};
