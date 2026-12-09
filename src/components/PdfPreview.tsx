import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Download,
  FileWarning,
  Terminal,
  Zap,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import type { CompileResult } from "../types";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfPreviewProps {
  sourceTex: string;
  compileResult: CompileResult | null;
  compiling: boolean;
  onJumpToLine: (line: number) => void;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function renderInstantLatexHtml(src: string): string {
  const titleMatch = src.match(/\\title\{([\s\S]*?)\}/);
  const authorMatch = src.match(/\\author\{([\s\S]*?)\}/);
  const docStart = src.indexOf("\\begin{document}");
  const docEnd = src.indexOf("\\end{document}");
  let body =
    docStart !== -1
      ? src.slice(docStart + "\\begin{document}".length, docEnd !== -1 ? docEnd : undefined)
      : src;

  body = body
    .replace(/\\maketitle/g, "")
    .replace(/\\tableofcontents/g, "<div style='color:#64748b;font-style:italic;margin:8px 0'>[Mục lục — sẽ tạo khi biên dịch PDF]</div>")
    .replace(/\\newpage/g, "<hr style='border:none;border-top:1px dashed #cbd5e1;margin:16px 0'/>")
    .replace(/%.*$/gm, "");

  let html = escapeHtml(body);

  // Display math blocks
  html = html.replace(
    /\\begin\{(?:equation|align|gather)\*?\}([\s\S]*?)\\end\{(?:equation|align|gather)\*?\}/g,
    (_, eq) => `<div class="instant-math-block">${eq.trim()}</div>`
  );
  html = html.replace(/\\\[([\s\S]*?)\\\]/g, (_, eq) => `<div class="instant-math-block">${eq.trim()}</div>`);
  html = html.replace(/\$\$([\s\S]*?)\$\$/g, (_, eq) => `<div class="instant-math-block">${eq.trim()}</div>`);

  // Inline math
  html = html.replace(/\$([^$\n]+?)\$/g, (_, eq) => `<span class="instant-math-inline">${eq}</span>`);

  // Abstract
  html = html.replace(
    /\\begin\{abstract\}([\s\S]*?)\\end\{abstract\}/g,
    (_, inner) => `<div class="instant-abstract"><strong>Abstract</strong><p>${inner.trim()}</p></div>`
  );

  // Lists
  html = html.replace(/\\begin\{itemize\}([\s\S]*?)\\end\{itemize\}/g, (_, inner) => {
    const items = inner
      .split(/\\item\b/)
      .map((x: string) => x.trim())
      .filter(Boolean)
      .map((x: string) => `<li>${x}</li>`)
      .join("");
    return `<ul style="padding-left:22px;margin:8px 0">${items}</ul>`;
  });
  html = html.replace(/\\begin\{enumerate\}([\s\S]*?)\\end\{enumerate\}/g, (_, inner) => {
    const items = inner
      .split(/\\item\b/)
      .map((x: string) => x.trim())
      .filter(Boolean)
      .map((x: string) => `<li>${x}</li>`)
      .join("");
    return `<ol style="padding-left:22px;margin:8px 0">${items}</ol>`;
  });

  // Headings & inline styles
  html = html
    .replace(/\\chapter\*?\{([^}]+)\}/g, "<h1 style='font-size:21px;margin:20px 0 10px'>$1</h1>")
    .replace(/\\section\*?\{([^}]+)\}/g, "<h2>$1</h2>")
    .replace(/\\subsection\*?\{([^}]+)\}/g, "<h3>$1</h3>")
    .replace(/\\subsubsection\*?\{([^}]+)\}/g, "<h4>$1</h4>")
    .replace(/\\paragraph\*?\{([^}]+)\}/g, "<p><strong>$1.</strong> ")
    .replace(/\\textbf\{([^}]+)\}/g, "<strong>$1</strong>")
    .replace(/\\textit\{([^}]+)\}/g, "<em>$1</em>")
    .replace(/\\emph\{([^}]+)\}/g, "<em>$1</em>")
    .replace(/\\underline\{([^}]+)\}/g, "<u>$1</u>")
    .replace(/\\texttt\{([^}]+)\}/g, "<code style='background:#f1f5f9;padding:1px 4px;border-radius:3px'>$1</code>")
    .replace(/\\textsc\{([^}]+)\}/g, "<span style='font-variant:small-caps'>$1</span>")
    .replace(/\\begin\{quote\}([\s\S]*?)\\end\{quote\}/g, "<blockquote style='border-left:3px solid #cbd5e1;padding-left:12px;color:#475569;margin:10px 0'>$1</blockquote>")
    .replace(/\\cite\{([^}]+)\}/g, '<span style="color:#2563eb">[$1]</span>')
    .replace(/\\\\/g, "<br/>")
    .replace(/\n{2,}/g, "</p><p>");

  const headerHtml = titleMatch
    ? `<div style="text-align:center;margin-bottom:18px;border-bottom:1px solid #e2e8f0;padding-bottom:12px">
        <h1 style="font-size:20px;margin-bottom:6px">${escapeHtml(titleMatch[1]).replace(/\\textbf\{([^}]+)\}/g, "$1")}</h1>
        ${authorMatch ? `<div style="color:#475569;font-size:13px">${escapeHtml(authorMatch[1]).replace(/\\\\/g, "<br/>")}</div>` : ""}
      </div>`
    : "";

  return `${headerHtml}<p>${html}</p>`;
}

export const PdfPreview: React.FC<PdfPreviewProps> = ({
  sourceTex,
  compileResult,
  compiling,
  onJumpToLine,
}) => {
  const [viewMode, setViewMode] = useState<"pdf" | "instant">("instant");
  const [scale, setScale] = useState(1.25);
  const [pageCount, setPageCount] = useState(0);
  const [showLogs, setShowLogs] = useState(false);
  const [logTab, setLogTab] = useState<"diagnostics" | "raw">("diagnostics");
  const containerRef = useRef<HTMLDivElement | null>(null);

  const instantHtml = useMemo(
    () => (viewMode === "instant" ? renderInstantLatexHtml(sourceTex) : ""),
    [sourceTex, viewMode]
  );

  const errorCount =
    compileResult?.diagnostics.filter((d) => d.level === "error").length ?? 0;
  const warnCount =
    compileResult?.diagnostics.filter((d) => d.level === "warning").length ?? 0;

  useEffect(() => {
    if (compileResult?.success && compileResult.pdfBase64) {
      setViewMode("pdf");
    } else if (compileResult && !compileResult.success) {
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

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const pageNumbers = Array.from({ length: pdf.numPages }, (_, idx) => idx + 1);
        const canvases = await Promise.all(
          pageNumbers.map(async (p) => {
            const page = await pdf.getPage(p);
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
            return canvas;
          })
        );

        if (cancelled) return;
        const fragment = document.createDocumentFragment();
        for (const c of canvases) fragment.appendChild(c);
        container.replaceChildren(fragment);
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
          <button
            className={`btn ${viewMode === "instant" ? "btn-outline" : "btn-ghost"}`}
            style={{ padding: "3px 8px", fontSize: 12 }}
            onClick={() => setViewMode("instant")}
            title="Xem trước tức thì 0ms khi gõ (không cần chờ biên dịch PDF)"
          >
            <Zap size={12} color="var(--warning)" />
            <span>Xem nhanh (0ms)</span>
          </button>
          <button
            className={`btn ${viewMode === "pdf" ? "btn-outline" : "btn-ghost"}`}
            style={{ padding: "3px 8px", fontSize: 12 }}
            onClick={() => setViewMode("pdf")}
          >
            <span>PDF</span>
            {pageCount > 0 && <span className="pill">{pageCount}</span>}
          </button>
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
        {viewMode === "instant" ? (
          <div
            className="instant-page"
            style={{ transform: `scale(${Math.min(1.4, Math.max(0.8, scale * 0.85))})`, transformOrigin: "top center" }}
            dangerouslySetInnerHTML={{ __html: instantHtml }}
          />
        ) : compileResult?.pdfBase64 ? (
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
