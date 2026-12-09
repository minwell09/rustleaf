use crate::models::{FileNode, TemplateInfo};
use std::fs;
use std::path::{Path, PathBuf};

const IGNORED_NAMES: &[&str] = &[
    ".git",
    "node_modules",
    "target",
    ".rustleaf_build",
    "__pycache__",
];

const IGNORED_EXTENSIONS: &[&str] = &[
    "aux", "log", "out", "toc", "fls", "fdb_latexmk", "synctex.gz", "bbl", "blg", "nav", "snm",
];

pub fn default_workspace_dir() -> PathBuf {
    let docs = dirs::document_dir()
        .or_else(dirs::home_dir)
        .unwrap_or_else(|| PathBuf::from("."));
    docs.join("RustLeafProjects").join("welcome-project")
}

pub fn ensure_default_workspace() -> Result<String, String> {
    let dir = default_workspace_dir();
    if !dir.exists() {
        fs::create_dir_all(&dir)
            .map_err(|e| format!("Failed to create default workspace: {}", e))?;
        let main_tex = dir.join("main.tex");
        fs::write(&main_tex, template_content("bilingual_paper"))
            .map_err(|e| format!("Failed to write starter main.tex: {}", e))?;
        let refs_bib = dir.join("references.bib");
        fs::write(&refs_bib, default_bib_content())
            .map_err(|e| format!("Failed to write starter references.bib: {}", e))?;
    }
    Ok(dir.to_string_lossy().to_string())
}

pub fn list_workspace_tree(root: &str) -> Result<Vec<FileNode>, String> {
    let root_path = Path::new(root);
    if !root_path.exists() || !root_path.is_dir() {
        return Err(format!("Workspace directory does not exist: {}", root));
    }
    build_tree(root_path, 0)
}

fn build_tree(dir: &Path, depth: usize) -> Result<Vec<FileNode>, String> {
    if depth > 8 {
        return Ok(Vec::new());
    }
    let mut entries: Vec<FileNode> = Vec::new();
    let read_dir =
        fs::read_dir(dir).map_err(|e| format!("Failed to read directory {:?}: {}", dir, e))?;

    for entry in read_dir.flatten() {
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();

        if name.starts_with('.') || IGNORED_NAMES.contains(&name.as_str()) {
            continue;
        }

        let is_dir = path.is_dir();
        if !is_dir {
            if let Some(ext) = path.extension().and_then(|e| e.to_str()) {
                if IGNORED_EXTENSIONS.contains(&ext) {
                    continue;
                }
            }
        }

        let children = if is_dir {
            build_tree(&path, depth + 1).unwrap_or_default()
        } else {
            Vec::new()
        };

        entries.push(FileNode {
            name,
            path: path.to_string_lossy().to_string(),
            is_dir,
            children,
        });
    }

    // Directories first, then alphabetical
    entries.sort_by(|a, b| match (a.is_dir, b.is_dir) {
        (true, false) => std::cmp::Ordering::Less,
        (false, true) => std::cmp::Ordering::Greater,
        _ => a.name.to_lowercase().cmp(&b.name.to_lowercase()),
    });

    Ok(entries)
}

pub fn read_text_file(path: &str) -> Result<String, String> {
    fs::read_to_string(path).map_err(|e| format!("Failed to read file {}: {}", path, e))
}

pub fn write_text_file(path: &str, content: &str) -> Result<(), String> {
    if let Some(parent) = Path::new(path).parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create parent dirs for {}: {}", path, e))?;
    }
    fs::write(path, content).map_err(|e| format!("Failed to write file {}: {}", path, e))
}

pub fn create_entry(path: &str, is_dir: bool, initial_content: Option<&str>) -> Result<(), String> {
    let target = Path::new(path);
    if target.exists() {
        return Err(format!("Path already exists: {}", path));
    }
    if is_dir {
        fs::create_dir_all(target).map_err(|e| format!("Failed to create folder: {}", e))
    } else {
        write_text_file(path, initial_content.unwrap_or(""))
    }
}

pub fn rename_entry(old_path: &str, new_path: &str) -> Result<(), String> {
    fs::rename(old_path, new_path).map_err(|e| format!("Failed to rename: {}", e))
}

pub fn delete_entry(path: &str) -> Result<(), String> {
    let target = Path::new(path);
    if target.is_dir() {
        fs::remove_dir_all(target).map_err(|e| format!("Failed to delete folder: {}", e))
    } else {
        fs::remove_file(target).map_err(|e| format!("Failed to delete file: {}", e))
    }
}

pub fn list_templates() -> Vec<TemplateInfo> {
    vec![
        TemplateInfo {
            id: "bilingual_paper".to_string(),
            name: "Academic Paper (En/Vi Ready)".to_string(),
            description: "Bài báo khoa học chuẩn Unicode (Tectonic/XeLaTeX), hỗ trợ dịch Anh ↔ Việt".to_string(),
            language: "en/vi".to_string(),
        },
        TemplateInfo {
            id: "vi_report".to_string(),
            name: "Báo cáo đồ án Tiếng Việt".to_string(),
            description: "Mẫu báo cáo đại học tiếng Việt với mục lục, công thức, bảng biểu".to_string(),
            language: "vi".to_string(),
        },
        TemplateInfo {
            id: "ieee_article".to_string(),
            name: "IEEE Conference Paper".to_string(),
            description: "Mẫu bài báo 2 cột phong cách IEEE bằng tiếng Anh".to_string(),
            language: "en".to_string(),
        },
        TemplateInfo {
            id: "beamer_slides".to_string(),
            name: "Beamer Presentation".to_string(),
            description: "Slide thuyết trình LaTeX Beamer chuyên nghiệp".to_string(),
            language: "vi/en".to_string(),
        },
        TemplateInfo {
            id: "blank".to_string(),
            name: "Blank Document".to_string(),
            description: "Tài liệu LaTeX tối giản".to_string(),
            language: "en/vi".to_string(),
        },
    ]
}

pub fn create_project_from_template(
    project_dir: &str,
    template_id: &str,
) -> Result<String, String> {
    let dir = Path::new(project_dir);
    fs::create_dir_all(dir)
        .map_err(|e| format!("Failed to create project directory: {}", e))?;
    let main_tex = dir.join("main.tex");
    fs::write(&main_tex, template_content(template_id))
        .map_err(|e| format!("Failed to write main.tex: {}", e))?;
    let bib = dir.join("references.bib");
    if !bib.exists() {
        let _ = fs::write(&bib, default_bib_content());
    }
    Ok(main_tex.to_string_lossy().to_string())
}

pub fn template_content(template_id: &str) -> &'static str {
    match template_id {
        "vi_report" => {
            r#"\documentclass[12pt,a4paper]{article}
\usepackage{fontspec}
\usepackage{amsmath,amssymb}
\usepackage{graphicx}
\usepackage{hyperref}
\usepackage[margin=2.5cm]{geometry}

\title{\textbf{Báo Cáo Đồ Án Nghiên Cứu Khoa Học}}
\author{Nguyễn Văn A \\ Khoa Công nghệ Thông tin}
\date{\today}

\begin{document}
\maketitle
\tableofcontents
\newpage

\section{Giới thiệu}
Đây là tài liệu mẫu được biên soạn bằng \textbf{RustLeaf} — trình soạn thảo LaTeX đa nền tảng (Linux \& Windows) lấy cảm hứng từ Overleaf, tích hợp dịch thuật Anh $\leftrightarrow$ Việt thông minh.

\section{Cơ sở lý thuyết}
Phương trình năng lượng nổi tiếng của Einstein được biểu diễn như sau:
\begin{equation}
    E = mc^2
\end{equation}

Hàm phân phối chuẩn có mật độ xác suất:
\[
    f(x) = \frac{1}{\sigma\sqrt{2\pi}} \exp\left(-\frac{(x-\mu)^2}{2\sigma^2}\right)
\]

\section{Kết luận}
Bạn có thể bôi đen bất kỳ đoạn văn nào và nhấn \textbf{Dịch Vi $\rightarrow$ En} để chuyển sang tiếng Anh mà vẫn giữ nguyên 100\% công thức toán học và lệnh LaTeX.

\end{document}
"#
        }
        "ieee_article" => {
            r#"\documentclass[10pt,twocolumn,a4paper]{article}
\usepackage{amsmath,amssymb}
\usepackage{graphicx}
\usepackage{hyperref}
\usepackage[margin=1.8cm]{geometry}

\title{\textbf{Neural Architecture Optimization for Low-Latency Edge Inference}}
\author{First Author, Second Author \\ Department of Computer Science}
\date{\today}

\begin{document}
\maketitle

\begin{abstract}
Deploying deep neural networks on resource-constrained edge devices remains a challenging problem. In this paper, we present a structured pruning and quantization framework that reduces inference latency by $3.2\times$ while preserving top-1 accuracy within $0.4\%$ of the baseline model.
\end{abstract}

\section{Introduction}
Modern deep learning models achieve remarkable accuracy across vision and language tasks. However, their computational cost limits deployment on embedded platforms.

\section{Methodology}
Let $\mathcal{L}(\theta)$ denote the task loss with respect to network parameters $\theta \in \mathbb{R}^d$. We optimize the joint objective:
\begin{equation}
    \min_{\theta} \; \mathcal{L}(\theta) + \lambda \|\theta\|_1
\end{equation}
where $\lambda > 0$ controls the sparsity penalty.

\section{Conclusion}
Experimental results confirm that our approach achieves a strong Pareto frontier between accuracy and latency.

\end{document}
"#
        }
        "beamer_slides" => {
            r#"\documentclass{beamer}
\usetheme{Madrid}
\usepackage{amsmath}

\title{RustLeaf Presentation}
\subtitle{Overleaf-like LaTeX IDE with En $\leftrightarrow$ Vi Translation}
\author{Your Name}
\date{\today}

\begin{document}

\begin{frame}
    \titlepage
\end{frame}

\begin{frame}{Agenda}
    \begin{itemize}
        \item Fast LaTeX compilation with Tectonic / XeLaTeX
        \item Smart English $\leftrightarrow$ Vietnamese translation
        \item Preserves all math equations and LaTeX macros
    \end{itemize}
\end{frame}

\begin{frame}{Mathematical Example}
    Bayes' Theorem states that:
    \[
        P(A \mid B) = \frac{P(B \mid A)\,P(A)}{P(B)}
    \]
\end{frame}

\end{document}
"#
        }
        "blank" => {
            r#"\documentclass[12pt]{article}
\usepackage{amsmath,amssymb}
\begin{document}

Hello from RustLeaf!

\end{document}
"#
        }
        _ => {
            r#"\documentclass[12pt,a4paper]{article}
\usepackage{amsmath,amssymb}
\usepackage{hyperref}
\usepackage[margin=2.5cm]{geometry}

\title{\textbf{Welcome to RustLeaf}}
\author{Overleaf-Style LaTeX Editor in Rust}
\date{\today}

\begin{document}
\maketitle

\begin{abstract}
RustLeaf is a cross-platform desktop LaTeX editor built with Rust and Tauri v2 for Linux and Windows. It combines live PDF preview, project management, and LaTeX-aware English $\leftrightarrow$ Vietnamese translation.
\end{abstract}

\section{Introduction}
Writing academic papers often requires switching between English and Vietnamese. With RustLeaf, you can select any paragraph or translate the entire document while automatically preserving all LaTeX commands, citations, and mathematical formulas.

\section{Mathematical Formulas}
Notice how mathematical expressions like $\alpha + \beta = \gamma$ and displayed equations remain completely untouched during translation:
\begin{equation}
    \int_{-\infty}^{\infty} e^{-x^2}\,dx = \sqrt{\pi}
\end{equation}

\section{Getting Started}
\begin{itemize}
    \item Press \textbf{Ctrl+S} to save and \textbf{Ctrl+Enter} to compile to PDF.
    \item Select text and click \textbf{En $\rightarrow$ Vi} or \textbf{Vi $\rightarrow$ En} in the toolbar.
    \item Open \textbf{Settings} to switch between Free Google Translate, Gemini API, OpenAI, or local Ollama.
\end{itemize}

\end{document}
"#
        }
    }
}

fn default_bib_content() -> &'static str {
    r#"@article{vaswani2017attention,
  title={Attention Is All You Need},
  author={Vaswani, Ashish and Shazeer, Noam and Parmar, Niki and Uszkoreit, Jakob and Jones, Llion and Gomez, Aidan N and Kaiser, Lukasz and Polosukhin, Illia},
  journal={Advances in Neural Information Processing Systems},
  volume={30},
  year={2017}
}
"#
}
