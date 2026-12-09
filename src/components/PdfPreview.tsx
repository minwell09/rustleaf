import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Download,
  FileWarning,
  Terminal,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import type { CompileResult } from "../types";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfPreviewProps {
  compileResult: CompileResult | null;
  compiling: boolean;
  onJumpToLine: (line: number) => void;
}

export const PdfPreview: React.FC<PdfPreviewProps> = ({
  compileResult,
  compiling,
  onJumpToLine,
}) => {
  const [scale, setScale] = useState(1.25);
  const [pageCount, setPageCount] = useState(0);
  const [showLogs, setShowLogs] = useState(false);
  const [logTab, setLogTab] = useState<"diagnostics" | "raw">("diagnostics");
  const containerRef = useRef<HTMLDivElement | null>(null);

  const errorCount =
    compileResult?.diagnostics.filter((d) => d.level === "error").length ?? 0;
  const warnCount =
    compileResult?.diagnostics.filter((d) => d.level === "warning").length ?? 0;

  useEffect(() => {
    if (compileResult && !compileResult.success) {
      setShowLogs(true);
    }
  }, [compileResult]);

  useEffect(() => {
    const base64 = compileResult?.pdfBase64;
    const container = containerRef.current;
    if (!base64 || !container) {
      setPageCount(0);
      return;
    }

    let cancelled = false;

    const renderPdf = async () => {
      try {
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }

        const loadingTask = pdfjsLib.getDocument({ data: bytes });
        const pdf = await loadingTask.promise;
        if (cancelled) return;

        setPageCount(pdf.numPages);
        container.innerHTML = "";

        const dpr = window.devicePixelRatio || 1;
        for (let p = 1; p <= pdf.numPages; p++) {
          const page = await pdf.getPage(p);
          if (cancelled) return;
          const viewport = page.getViewport({ scale });
          const canvas = document.createElement("canvas");
          canvas.className = "pdf-page-canvas";
          canvas.width = Math.floor(viewport.width * dpr);
          canvas.height = Math.floor(viewport.height * dpr);
          canvas.style.width = `${Math.floor(viewport.width)}px`;
          canvas.style.height = `${Math.floor(viewport.height)}px`;

          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            await page.render({ canvasContext: ctx, viewport }).promise;
          }
          container.appendChild(canvas);
        }
      } catch (err) {
        console.error("PDF render error:", err);
      }
    };

    renderPdf();
    return () => {
      cancelled = true;
    };
  }, [compileResult?.pdfBase64, scale]);

  const handleDownloadPdf = () => {
    if (!compileResult?.pdfBase64) return;
    const binary = atob(compileResult.pdfBase64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const blob = new Blob([bytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "document.pdf";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="pdf-pane">
      <div className="pdf-toolbar">
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ fontWeight: 600, fontSize: 12 }}>PDF Preview</span>
          {pageCount > 0 && <span className="pill">{pageCount} trang</span>}
          {compileResult && (
            <span className={`pill ${compileResult.success ? "pill-green" : "pill-red"}`}>
              {compileResult.engineUsed} • {compileResult.durationMs}ms
            </span>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <button
            className="btn-icon"
            onClick={() => setScale((s) => Math.max(0.6, +(s - 0.15).toFixed(2)))}
            title="Thu nhỏ"
          >
            <ZoomOut size={14} />
          </button>
          <span style={{ fontSize: 11.5, minWidth: 38, textAlign: "center" }}>
            {Math.round(scale * 100)}%
          </span>
          <button
            className="btn-icon"
            onClick={() => setScale((s) => Math.min(2.5, +(s + 0.15).toFixed(2)))}
            title="Phóng to"
          >
            <ZoomIn size={14} />
          </button>

          <button
            className="btn-icon"
            onClick={handleDownloadPdf}
            disabled={!compileResult?.pdfBase64}
            title="Tải PDF"
          >
            <Download size={14} />
          </button>

          <button
            className={`btn ${showLogs ? "btn-outline" : "btn-ghost"}`}
            onClick={() => setShowLogs((v) => !v)}
            title="Xem nhật ký biên dịch (Logs)"
          >
            <Terminal size={13} />
            <span>Logs</span>
            {errorCount > 0 && <span className="pill pill-red">{errorCount}</span>}
            {errorCount === 0 && warnCount > 0 && <span className="pill">{warnCount}</span>}
          </button>
        </div>
      </div>

      <div className="pdf-viewport">
        {compileResult?.pdfBase64 ? (
          <div ref={containerRef} style={{ display: "flex", flexDirection: "column", gap: 14 }} />
        ) : (
          <div className="pdf-empty">
            <FileWarning size={36} style={{ opacity: 0.55 }} />
            <div style={{ fontWeight: 600, color: "var(--text-primary)" }}>
              {compiling
                ? "Đang biên dịch tài liệu LaTeX..."
                : compileResult?.errorMessage
                  ? "Biên dịch chưa thành công"
                  : "Chưa có bản xem trước PDF"}
            </div>
            <div style={{ fontSize: 12, lineHeight: 1.5 }}>
              {compileResult?.errorMessage ??
                "Nhấn Recompile (hoặc Ctrl+Enter) để biên dịch file .tex hiện tại sang PDF."}
            </div>
          </div>
        )}
      </div>

      {showLogs && (
        <div className="log-drawer">
          <div className="log-header">
            <div style={{ display: "flex", gap: 6 }}>
              <button
                className={`btn ${logTab === "diagnostics" ? "btn-outline" : "btn-ghost"}`}
                onClick={() => setLogTab("diagnostics")}
              >
                Lỗi &amp; Cảnh báo ({compileResult?.diagnostics.length ?? 0})
              </button>
              <button
                className={`btn ${logTab === "raw" ? "btn-outline" : "btn-ghost"}`}
                onClick={() => setLogTab("raw")}
              >
                Raw Log
              </button>
            </div>
            <button className="btn btn-ghost" onClick={() => setShowLogs(false)}>
              Đóng
            </button>
          </div>

          <div className="log-content">
            {logTab === "diagnostics" ? (
              compileResult && compileResult.diagnostics.length > 0 ? (
                compileResult.diagnostics.map((d, i) => (
                  <div
                    key={i}
                    className={`diag-item ${d.level}`}
                    onClick={() => d.line && onJumpToLine(d.line)}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      {d.level === "error" ? (
                        <AlertCircle size={13} color="var(--danger)" />
                      ) : (
                        <AlertTriangle size={13} color="var(--warning)" />
                      )}
                      <strong>{d.line ? `Dòng ${d.line}` : d.level.toUpperCase()}</strong>
                      <span>{d.message}</span>
                    </div>
                  </div>
                ))
              ) : (
                <div style={{ color: "var(--text-muted)" }}>
                  {compileResult?.errorMessage || "Không có lỗi hoặc cảnh báo nào."}
                </div>
              )
            ) : (
              compileResult?.rawLog || "Chưa có log biên dịch."
            )}
          </div>
        </div>
      )}
    </section>
  );
};
