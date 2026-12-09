import React, { useEffect, useImperativeHandle, useRef } from "react";
import { EditorState } from "@codemirror/state";
import {
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from "@codemirror/view";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import {
  StreamLanguage,
  bracketMatching,
  defaultHighlightStyle,
  syntaxHighlighting,
} from "@codemirror/language";
import { stex } from "@codemirror/legacy-modes/mode/stex";
import { oneDark } from "@codemirror/theme-one-dark";
import { autocompletion, type CompletionContext } from "@codemirror/autocomplete";
import { searchKeymap } from "@codemirror/search";

export interface LatexEditorHandle {
  jumpToLine: (lineNumber: number) => void;
  getSelection: () => { text: string; from: number; to: number };
  replaceSelection: (replacement: string) => void;
  insertAfterSelection: (text: string) => void;
}

interface LatexEditorProps {
  value: string;
  theme: "dark" | "light";
  onChange: (next: string) => void;
  onSelectionChange?: (selectedText: string) => void;
  onSaveShortcut?: () => void;
  onCompileShortcut?: () => void;
}

const LATEX_SNIPPETS = [
  { label: "\\section{}", apply: "\\section{Title}", info: "Tạo mục cấp 1" },
  { label: "\\subsection{}", apply: "\\subsection{Subtitle}", info: "Tạo mục cấp 2" },
  { label: "\\textbf{}", apply: "\\textbf{}", info: "Chữ đậm" },
  { label: "\\textit{}", apply: "\\textit{}", info: "Chữ nghiêng" },
  { label: "\\cite{}", apply: "\\cite{}", info: "Trích dẫn tài liệu" },
  { label: "\\ref{}", apply: "\\ref{}", info: "Tham chiếu nhãn" },
  { label: "\\label{}", apply: "\\label{}", info: "Đặt nhãn" },
  { label: "\\usepackage{}", apply: "\\usepackage{}", info: "Khai báo gói" },
  {
    label: "\\begin{equation}",
    apply: "\\begin{equation}\n    \n\\end{equation}",
    info: "Môi trường công thức đánh số",
  },
  {
    label: "\\begin{itemize}",
    apply: "\\begin{itemize}\n    \\item \n\\end{itemize}",
    info: "Danh sách gạch đầu dòng",
  },
  {
    label: "\\begin{enumerate}",
    apply: "\\begin{enumerate}\n    \\item \n\\end{enumerate}",
    info: "Danh sách đánh số",
  },
  {
    label: "\\begin{figure}",
    apply:
      "\\begin{figure}[htbp]\n    \\centering\n    \\includegraphics[width=0.8\\textwidth]{image.png}\n    \\caption{Caption}\n    \\label{fig:example}\n\\end{figure}",
    info: "Chèn hình ảnh",
  },
  {
    label: "\\begin{table}",
    apply:
      "\\begin{table}[htbp]\n    \\centering\n    \\caption{Table Title}\n    \\begin{tabular}{lcc}\n        \\hline\n        A & B & C \\\\\n        \\hline\n        1 & 2 & 3 \\\\\n        \\hline\n    \\end{tabular}\n\\end{table}",
    info: "Chèn bảng",
  },
  { label: "\\frac{}{}", apply: "\\frac{a}{b}", info: "Phân số" },
  { label: "\\sum_{}^{}", apply: "\\sum_{i=1}^{n}", info: "Tổng sigma" },
  { label: "\\int_{}^{}", apply: "\\int_{a}^{b}", info: "Tích phân" },
];

function latexCompletions(context: CompletionContext) {
  const word = context.matchBefore(/\\[a-zA-Z{]*/);
  if (!word || (word.from === word.to && !context.explicit)) return null;
  return {
    from: word.from,
    options: LATEX_SNIPPETS.map((s) => ({
      label: s.label,
      type: "keyword",
      apply: s.apply,
      info: s.info,
    })),
  };
}

export const LatexEditor = React.forwardRef<LatexEditorHandle, LatexEditorProps>(
  ({ value, theme, onChange, onSelectionChange, onSaveShortcut, onCompileShortcut }, ref) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const viewRef = useRef<EditorView | null>(null);
    const callbacksRef = useRef({
      onChange,
      onSelectionChange,
      onSaveShortcut,
      onCompileShortcut,
    });
    callbacksRef.current = {
      onChange,
      onSelectionChange,
      onSaveShortcut,
      onCompileShortcut,
    };

    useImperativeHandle(ref, () => ({
      jumpToLine(lineNumber: number) {
        const view = viewRef.current;
        if (!view) return;
        const clamped = Math.max(1, Math.min(lineNumber, view.state.doc.lines));
        const line = view.state.doc.line(clamped);
        view.dispatch({
          selection: { anchor: line.from },
          effects: EditorView.scrollIntoView(line.from, { y: "center" }),
        });
        view.focus();
      },
      getSelection() {
        const view = viewRef.current;
        if (!view) return { text: "", from: 0, to: 0 };
        const { from, to } = view.state.selection.main;
        return { text: view.state.sliceDoc(from, to), from, to };
      },
      replaceSelection(replacement: string) {
        const view = viewRef.current;
        if (!view) return;
        const { from, to } = view.state.selection.main;
        view.dispatch({
          changes: { from, to, insert: replacement },
          selection: { anchor: from + replacement.length },
        });
        view.focus();
      },
      insertAfterSelection(text: string) {
        const view = viewRef.current;
        if (!view) return;
        const { to } = view.state.selection.main;
        const insert = `\n\n${text}`;
        view.dispatch({
          changes: { from: to, to, insert },
          selection: { anchor: to + insert.length },
        });
        view.focus();
      },
    }));

    useEffect(() => {
      if (!containerRef.current) return;

      const extensions = [
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightActiveLine(),
        history(),
        bracketMatching(),
        StreamLanguage.define(stex),
        autocompletion({ override: [latexCompletions] }),
        EditorView.lineWrapping,
        keymap.of([
          {
            key: "Mod-s",
            run: () => {
              callbacksRef.current.onSaveShortcut?.();
              return true;
            },
          },
          {
            key: "Mod-Enter",
            run: () => {
              callbacksRef.current.onCompileShortcut?.();
              return true;
            },
          },
          indentWithTab,
          ...defaultKeymap,
          ...historyKeymap,
          ...searchKeymap,
        ]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            callbacksRef.current.onChange(update.state.doc.toString());
          }
          if (update.selectionSet || update.docChanged) {
            const { from, to } = update.state.selection.main;
            const selected = from !== to ? update.state.sliceDoc(from, to) : "";
            callbacksRef.current.onSelectionChange?.(selected);
          }
        }),
        theme === "dark" ? oneDark : syntaxHighlighting(defaultHighlightStyle),
      ];

      const state = EditorState.create({
        doc: value,
        extensions,
      });

      const view = new EditorView({
        state,
        parent: containerRef.current,
      });
      viewRef.current = view;

      return () => {
        view.destroy();
        viewRef.current = null;
      };
      // Recreate editor when theme changes
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [theme]);

    // Sync external value changes (switching files, full-doc translation)
    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      const current = view.state.doc.toString();
      if (current !== value) {
        view.dispatch({
          changes: { from: 0, to: current.length, insert: value },
        });
      }
    }, [value]);

    return <div className="editor-container" ref={containerRef} />;
  }
);
