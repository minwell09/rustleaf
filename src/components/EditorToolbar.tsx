import React, { useState } from "react";
import {
  Bold,
  BookOpen,
  Code,
  Heading,
  Image,
  Italic,
  List,
  ListOrdered,
  Sigma,
  Table2,
  Underline,
} from "lucide-react";

interface EditorToolbarProps {
  onWrap: (prefix: string, suffix: string, placeholder?: string) => void;
  onInsert: (snippet: string) => void;
}

const QUICK_MATH_SYMBOLS = [
  { label: "α", tex: "\\alpha" },
  { label: "β", tex: "\\beta" },
  { label: "γ", tex: "\\gamma" },
  { label: "δ", tex: "\\delta" },
  { label: "θ", tex: "\\theta" },
  { label: "λ", tex: "\\lambda" },
  { label: "μ", tex: "\\mu" },
  { label: "π", tex: "\\pi" },
  { label: "σ", tex: "\\sigma" },
  { label: "Σ", tex: "\\sum_{i=1}^{n}" },
  { label: "∫", tex: "\\int_{a}^{b}" },
  { label: "√", tex: "\\sqrt{x}" },
  { label: "a/b", tex: "\\frac{a}{b}" },
  { label: "±", tex: "\\pm" },
  { label: "≤", tex: "\\leq" },
  { label: "≥", tex: "\\geq" },
  { label: "≠", tex: "\\neq" },
  { label: "≈", tex: "\\approx" },
  { label: "∞", tex: "\\infty" },
  { label: "→", tex: "\\rightarrow" },
  { label: "⇒", tex: "\\Rightarrow" },
  { label: "∈", tex: "\\in" },
  { label: "∀", tex: "\\forall" },
  { label: "ℝ", tex: "\\mathbb{R}" },
];

export const EditorToolbar: React.FC<EditorToolbarProps> = ({ onWrap, onInsert }) => {
  const [showHeadings, setShowHeadings] = useState(false);
  const [showSymbols, setShowSymbols] = useState(false);

  return (
    <div className="editor-toolbar">
      {/* Headings dropdown */}
      <div style={{ position: "relative" }}>
        <button
          className="btn btn-ghost"
          style={{ padding: "3px 6px", fontSize: 12 }}
          onClick={() => {
            setShowHeadings((v) => !v);
            setShowSymbols(false);
          }}
          title="Chèn đề mục (\chapter, \section, \subsection, \subsubsection, \paragraph)"
        >
          <Heading size={13} />
          <span>Mục ▾</span>
        </button>
        {showHeadings && (
          <div className="toolbar-popover" onMouseLeave={() => setShowHeadings(false)}>
            {[
              { label: "\\chapter{...}", cmd: "\\chapter{", suf: "}" },
              { label: "\\section{...}", cmd: "\\section{", suf: "}" },
              { label: "\\subsection{...}", cmd: "\\subsection{", suf: "}" },
              { label: "\\subsubsection{...}", cmd: "\\subsubsection{", suf: "}" },
              { label: "\\paragraph{...}", cmd: "\\paragraph{", suf: "}" },
            ].map((h) => (
              <button
                key={h.label}
                className="popover-item"
                onClick={() => {
                  onWrap(h.cmd, h.suf, "Tiêu đề mục");
                  setShowHeadings(false);
                }}
              >
                <code>{h.label}</code>
              </button>
            ))}
          </div>
        )}
      </div>

      <span className="toolbar-sep" />

      <button
        className="btn-icon"
        title="In đậm (\textbf{})"
        onClick={() => onWrap("\\textbf{", "}", "chữ đậm")}
      >
        <Bold size={13} />
      </button>
      <button
        className="btn-icon"
        title="In nghiêng (\textit{})"
        onClick={() => onWrap("\\textit{", "}", "chữ nghiêng")}
      >
        <Italic size={13} />
      </button>
      <button
        className="btn-icon"
        title="Gạch chân (\underline{})"
        onClick={() => onWrap("\\underline{", "}", "gạch chân")}
      >
        <Underline size={13} />
      </button>
      <button
        className="btn-icon"
        title="Chữ code (\texttt{})"
        onClick={() => onWrap("\\texttt{", "}", "code")}
      >
        <Code size={13} />
      </button>

      <span className="toolbar-sep" />

      <button
        className="btn-icon"
        title="Danh sách gạch đầu dòng (itemize)"
        onClick={() => onInsert("\\begin{itemize}\n    \\item Mục 1\n    \\item Mục 2\n\\end{itemize}\n")}
      >
        <List size={13} />
      </button>
      <button
        className="btn-icon"
        title="Danh sách đánh số (enumerate)"
        onClick={() => onInsert("\\begin{enumerate}\n    \\item Bước 1\n    \\item Bước 2\n\\end{enumerate}\n")}
      >
        <ListOrdered size={13} />
      </button>

      <span className="toolbar-sep" />

      <button
        className="btn btn-ghost"
        style={{ padding: "2px 6px", fontSize: 12, fontFamily: "monospace" }}
        title="Toán trong dòng ($...$)"
        onClick={() => onWrap("$", "$", "x^2 + y^2 = z^2")}
      >
        $x$
      </button>
      <button
        className="btn btn-ghost"
        style={{ padding: "2px 6px", fontSize: 11.5 }}
        title="Khối công thức (equation)"
        onClick={() => onInsert("\\begin{equation}\n    E = mc^2\n    \\label{eq:1}\n\\end{equation}\n")}
      >
        Eq
      </button>
      <button
        className="btn btn-ghost"
        style={{ padding: "2px 6px", fontSize: 11.5 }}
        title="Nhiều dòng công thức (align)"
        onClick={() => onInsert("\\begin{align}\n    a &= b + c \\\\\n    d &= e + f\n\\end{align}\n")}
      >
        Align
      </button>

      {/* Symbols popover */}
      <div style={{ position: "relative" }}>
        <button
          className="btn btn-ghost"
          style={{ padding: "3px 6px", fontSize: 12 }}
          onClick={() => {
            setShowSymbols((v) => !v);
            setShowHeadings(false);
          }}
          title="Bảng ký hiệu toán học & Hy Lạp"
        >
          <Sigma size={13} />
          <span>Ký hiệu ▾</span>
        </button>
        {showSymbols && (
          <div
            className="toolbar-popover symbol-grid"
            onMouseLeave={() => setShowSymbols(false)}
          >
            {QUICK_MATH_SYMBOLS.map((sym) => (
              <button
                key={sym.tex}
                className="symbol-btn"
                title={sym.tex}
                onClick={() => {
                  onInsert(sym.tex);
                  setShowSymbols(false);
                }}
              >
                {sym.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <span className="toolbar-sep" />

      <button
        className="btn-icon"
        title="Chèn hình ảnh (figure)"
        onClick={() =>
          onInsert(
            "\\begin{figure}[htbp]\n    \\centering\n    \\includegraphics[width=0.8\\textwidth]{image.png}\n    \\caption{Mô tả hình ảnh}\n    \\label{fig:1}\n\\end{figure}\n"
          )
        }
      >
        <Image size={13} />
      </button>
      <button
        className="btn-icon"
        title="Chèn bảng (table)"
        onClick={() =>
          onInsert(
            "\\begin{table}[htbp]\n    \\centering\n    \\caption{Tiêu đề bảng}\n    \\label{tab:1}\n    \\begin{tabular}{lcc}\n        \\hline\n        Cột 1 & Cột 2 & Cột 3 \\\\\n        \\hline\n        Dữ liệu & 10 & 20 \\\\\n        \\hline\n    \\end{tabular}\n\\end{table}\n"
          )
        }
      >
        <Table2 size={13} />
      </button>
      <button
        className="btn-icon"
        title="Trích dẫn (\cite{})"
        onClick={() => onWrap("\\cite{", "}", "vaswani2017attention")}
      >
        <BookOpen size={13} />
      </button>
    </div>
  );
};
