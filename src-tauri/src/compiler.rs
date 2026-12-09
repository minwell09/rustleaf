use crate::models::{AppSettings, CompileResult, CompilerInfo, LogDiagnostic};
use base64::Engine as _;
use regex::Regex;
use std::collections::hash_map::DefaultHasher;
use std::env;
use std::fs;
use std::hash::{Hash, Hasher};
use std::path::{Path, PathBuf};
use std::process::{Command, Output};
use std::time::Instant;

#[cfg(windows)]
use std::os::windows::process::CommandExt;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

/// Cross-platform executable lookup in PATH (works on Linux & Windows).
pub fn find_in_path(binary: &str) -> Option<PathBuf> {
    let path_var = env::var_os("PATH")?;
    let candidates: Vec<String> = if cfg!(windows) {
        if binary.ends_with(".exe") {
            vec![binary.to_string()]
        } else {
            vec![format!("{}.exe", binary), binary.to_string()]
        }
    } else {
        vec![binary.to_string()]
    };

    for dir in env::split_paths(&path_var) {
        for cand in &candidates {
            let full = dir.join(cand);
            if full.is_file() {
                return Some(full);
            }
        }
    }
    None
}

pub fn detect_compilers() -> Vec<CompilerInfo> {
    let specs = [
        ("tectonic", "Tectonic (Rust, Auto-Packages, Unicode/Vi)", true),
        ("xelatex", "XeLaTeX (Unicode / Vietnamese)", false),
        ("pdflatex", "pdfLaTeX (Classic TeX Live / MiKTeX)", false),
        ("latexmk", "Latexmk (Auto Multi-Pass)", false),
    ];

    specs
        .iter()
        .map(|(id, name, recommended)| {
            let found = find_in_path(id);
            CompilerInfo {
                id: (*id).to_string(),
                name: (*name).to_string(),
                available: found.is_some(),
                path: found.map(|p| p.to_string_lossy().to_string()),
                recommended: *recommended,
            }
        })
        .collect()
}

fn resolve_engine(settings: &AppSettings, tex_path: &Path) -> Result<(String, PathBuf), String> {
    let custom = settings.custom_compiler_path.trim();
    if !custom.is_empty() {
        let p = PathBuf::from(custom);
        if p.is_file() {
            let engine_name = p
                .file_stem()
                .and_then(|s| s.to_str())
                .unwrap_or("custom")
                .to_lowercase();
            return Ok((engine_name, p));
        }
    }

    let requested = settings.compiler_engine.as_str();
    if requested != "auto" {
        if let Some(p) = find_in_path(requested) {
            return Ok((requested.to_string(), p));
        }
        return Err(format!(
            "Không tìm thấy trình biên dịch '{}' trong PATH. Hãy cài Tectonic (https://tectonic-typesetting.github.io) hoặc TeX Live / MiKTeX, hoặc chọn engine khác trong Cài đặt.",
            requested
        ));
    }

    // Smart auto selection:
    // - For pure-ASCII English docs without fontspec in fast mode, pdflatex is 5-10x faster (~0.3s).
    // - For Vietnamese / Unicode / fontspec docs, prefer tectonic -> xelatex -> latexmk -> pdflatex.
    let needs_unicode = fs::read_to_string(tex_path)
        .map(|src| src.contains("fontspec") || !src.is_ascii())
        .unwrap_or(true);

    let priority: &[&str] = if settings.fast_compile && !needs_unicode {
        &["pdflatex", "tectonic", "xelatex", "latexmk"]
    } else {
        &["tectonic", "xelatex", "latexmk", "pdflatex"]
    };

    for engine in priority {
        if let Some(p) = find_in_path(engine) {
            return Ok(((*engine).to_string(), p));
        }
    }

    Err(
        "Không tìm thấy trình biên dịch LaTeX nào trên máy (tectonic, xelatex, pdflatex, latexmk). \
         Khuyến nghị cài Tectonic (1 file duy nhất, tự tải gói & hỗ trợ tiếng Việt): https://tectonic-typesetting.github.io"
            .to_string(),
    )
}

fn hash_str(s: &str) -> u64 {
    let mut hasher = DefaultHasher::new();
    s.hash(&mut hasher);
    hasher.finish()
}

fn new_hidden_command(bin_path: &Path, work_dir: &Path) -> Command {
    let mut cmd = Command::new(bin_path);
    cmd.current_dir(work_dir);
    #[cfg(windows)]
    cmd.creation_flags(CREATE_NO_WINDOW);
    cmd
}

/// Attempts ultra-fast precompiled preamble (.fmt) compilation for pdflatex/xelatex.
/// Caches everything before `\begin{document}` so subsequent recompiles skip loading packages
/// (typically reducing compile time from ~3s down to ~0.2-0.5s).
fn try_precompiled_preamble_compile(
    engine: &str,
    bin_path: &Path,
    tex_path: &Path,
    work_dir: &Path,
    out_dir: &Path,
    file_stem: &str,
) -> Option<Output> {
    if engine != "pdflatex" && engine != "xelatex" {
        return None;
    }
    let src = fs::read_to_string(tex_path).ok()?;
    let doc_idx = src.find(r"\begin{document}")?;
    let preamble = src[..doc_idx].trim();
    if preamble.is_empty() || !preamble.contains(r"\documentclass") {
        return None;
    }

    let hash = hash_str(preamble);
    let fmt_stem = format!("rl_fmt_{}_{:x}", engine, hash);
    let fmt_file = out_dir.join(format!("{}.fmt", fmt_stem));

    // Build .fmt once per unique preamble
    if !fmt_file.is_file() {
        let preamble_tex = out_dir.join(format!("{}.tex", fmt_stem));
        let dump_src = format!("{}\n\\dump\n", preamble);
        fs::write(&preamble_tex, dump_src).ok()?;

        let mut init_cmd = new_hidden_command(bin_path, work_dir);
        init_cmd.args([
            "-ini",
            "-interaction=nonstopmode",
            &format!("-jobname={}", fmt_stem),
            &format!("-output-directory={}", out_dir.to_string_lossy()),
            &format!("&{} {}", engine, preamble_tex.to_string_lossy()),
        ]);
        let init_out = init_cmd.output().ok()?;
        if !init_out.status.success() || !fmt_file.is_file() {
            return None;
        }
    }

    // Write body-only file referencing the cached .fmt
    let body_tex = out_dir.join(format!("{}_fastbody.tex", file_stem));
    let body_src = &src[doc_idx..];
    fs::write(&body_tex, body_src).ok()?;

    let mut run_cmd = new_hidden_command(bin_path, work_dir);
    run_cmd.args([
        "-interaction=nonstopmode",
        "-file-line-error",
        "-synctex=0",
        &format!("-jobname={}", file_stem),
        &format!("-output-directory={}", out_dir.to_string_lossy()),
    ]);
    if engine == "xelatex" {
        // Skip zlib PDF stream compression in fast draft mode (~35-40% faster xdvipdfmx)
        run_cmd.arg("-output-driver=xdvipdfmx -z 0");
    }
    run_cmd.arg(format!("&{}", out_dir.join(&fmt_stem).to_string_lossy()));
    run_cmd.arg(body_tex.to_string_lossy().to_string());

    let out = run_cmd.output().ok()?;
    let pdf_path = out_dir.join(format!("{}.pdf", file_stem));
    if out.status.success() && pdf_path.is_file() {
        Some(out)
    } else {
        None
    }
}

pub fn compile_latex(tex_file_path: &str, settings: &AppSettings) -> CompileResult {
    let start = Instant::now();
    let tex_path = Path::new(tex_file_path);

    if !tex_path.is_file() {
        return CompileResult {
            success: false,
            engine_used: settings.compiler_engine.clone(),
            duration_ms: start.elapsed().as_millis(),
            pdf_base64: None,
            pdf_path: None,
            raw_log: String::new(),
            diagnostics: vec![],
            error_message: Some(format!("File không tồn tại: {}", tex_file_path)),
        };
    }

    let (engine, bin_path) = match resolve_engine(settings, tex_path) {
        Ok(res) => res,
        Err(msg) => {
            return CompileResult {
                success: false,
                engine_used: settings.compiler_engine.clone(),
                duration_ms: start.elapsed().as_millis(),
                pdf_base64: None,
                pdf_path: None,
                raw_log: msg.clone(),
                diagnostics: vec![LogDiagnostic {
                    level: "error".to_string(),
                    line: None,
                    message: msg.clone(),
                }],
                error_message: Some(msg),
            };
        }
    };

    let work_dir = tex_path.parent().unwrap_or_else(|| Path::new("."));
    let out_dir = work_dir.join(".rustleaf_build");
    let _ = fs::create_dir_all(&out_dir);

    let file_name = tex_path
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("main.tex");
    let file_stem = tex_path
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("main");

    let mut engine_label = engine.clone();

    // Fast path 1: Precompiled preamble (.fmt) for pdflatex / xelatex
    let precompiled_output = if settings.fast_compile && (engine == "pdflatex" || engine == "xelatex") {
        let res = try_precompiled_preamble_compile(
            &engine,
            &bin_path,
            tex_path,
            work_dir,
            &out_dir,
            file_stem,
        );
        if res.is_some() {
            engine_label = format!("{} (cached .fmt)", engine);
        }
        res
    } else {
        None
    };

    let output = if let Some(out) = precompiled_output {
        out
    } else if engine == "tectonic" {
        if settings.fast_compile {
            // Fast path 2: Tectonic offline-first (--only-cached) + 1-pass (--reruns 0)
            let mut offline_cmd = new_hidden_command(&bin_path, work_dir);
            offline_cmd.args([
                "-X",
                "compile",
                file_name,
                "--outdir",
                &out_dir.to_string_lossy(),
                "--keep-intermediates",
                "--reruns",
                "0",
                "--only-cached",
            ]);
            match offline_cmd.output() {
                Ok(out) if out.status.success() => {
                    engine_label = "tectonic (fast cache)".to_string();
                    out
                }
                Ok(out) => {
                    let err_txt = format!(
                        "{}\n{}",
                        String::from_utf8_lossy(&out.stdout),
                        String::from_utf8_lossy(&out.stderr)
                    )
                    .to_lowercase();
                    // Automatically retry online if a new package isn't cached yet
                    if err_txt.contains("cached")
                        || err_txt.contains("offline")
                        || err_txt.contains("not found")
                        || err_txt.contains("bundle")
                    {
                        let mut online_cmd = new_hidden_command(&bin_path, work_dir);
                        online_cmd.args([
                            "-X",
                            "compile",
                            file_name,
                            "--outdir",
                            &out_dir.to_string_lossy(),
                            "--keep-intermediates",
                            "--reruns",
                            "0",
                        ]);
                        match online_cmd.output() {
                            Ok(o2) => o2,
                            Err(_) => out,
                        }
                    } else {
                        out
                    }
                }
                Err(e) => {
                    let msg = format!("Lỗi khởi chạy trình biên dịch {}: {}", engine, e);
                    return CompileResult {
                        success: false,
                        engine_used: engine,
                        duration_ms: start.elapsed().as_millis(),
                        pdf_base64: None,
                        pdf_path: None,
                        raw_log: msg.clone(),
                        diagnostics: vec![LogDiagnostic {
                            level: "error".to_string(),
                            line: None,
                            message: msg.clone(),
                        }],
                        error_message: Some(msg),
                    };
                }
            }
        } else {
            let mut cmd = new_hidden_command(&bin_path, work_dir);
            cmd.args([
                "-X",
                "compile",
                file_name,
                "--outdir",
                &out_dir.to_string_lossy(),
                "--keep-intermediates",
                "--synctex",
                "--keep-logs",
            ]);
            match cmd.output() {
                Ok(out) => out,
                Err(e) => {
                    let msg = format!("Lỗi khởi chạy trình biên dịch {}: {}", engine, e);
                    return CompileResult {
                        success: false,
                        engine_used: engine,
                        duration_ms: start.elapsed().as_millis(),
                        pdf_base64: None,
                        pdf_path: None,
                        raw_log: msg.clone(),
                        diagnostics: vec![LogDiagnostic {
                            level: "error".to_string(),
                            line: None,
                            message: msg.clone(),
                        }],
                        error_message: Some(msg),
                    };
                }
            }
        }
    } else {
        let mut cmd = new_hidden_command(&bin_path, work_dir);
        match engine.as_str() {
            "latexmk" => {
                cmd.args([
                    "-xelatex",
                    "-interaction=nonstopmode",
                    "-halt-on-error",
                    if settings.fast_compile { "-synctex=0" } else { "-synctex=1" },
                    &format!("-outdir={}", out_dir.to_string_lossy()),
                    file_name,
                ]);
            }
            _ => {
                cmd.args([
                    "-interaction=nonstopmode",
                    "-file-line-error",
                    if settings.fast_compile { "-synctex=0" } else { "-synctex=1" },
                    &format!("-output-directory={}", out_dir.to_string_lossy()),
                ]);
                if settings.fast_compile && engine == "xelatex" {
                    cmd.arg("-output-driver=xdvipdfmx -z 0");
                }
                cmd.arg(file_name);
            }
        }

        match cmd.output() {
            Ok(out) => out,
            Err(e) => {
                let msg = format!("Lỗi khởi chạy trình biên dịch {}: {}", engine, e);
                return CompileResult {
                    success: false,
                    engine_used: engine,
                    duration_ms: start.elapsed().as_millis(),
                    pdf_base64: None,
                    pdf_path: None,
                    raw_log: msg.clone(),
                    diagnostics: vec![LogDiagnostic {
                        level: "error".to_string(),
                        line: None,
                        message: msg.clone(),
                    }],
                    error_message: Some(msg),
                };
            }
        }
    };

    let stdout = String::from_utf8_lossy(&output.stdout);
    let stderr = String::from_utf8_lossy(&output.stderr);
    let mut raw_log = format!("{}\n{}", stdout, stderr).trim().to_string();

    // Only read full .log file on failure or non-fast mode (avoids disk/regex overhead on fast compiles)
    if !output.status.success() || !settings.fast_compile {
        let log_file = out_dir.join(format!("{}.log", file_stem));
        if raw_log.len() < 120 {
            if let Ok(log_text) = fs::read_to_string(&log_file) {
                if !log_text.is_empty() {
                    raw_log = format!("{}\n\n--- {}.log ---\n{}", raw_log, file_stem, log_text);
                }
            }
        }
    }

    let diagnostics = if output.status.success() && settings.fast_compile && raw_log.len() < 5000 {
        parse_latex_log(&raw_log)
    } else if !output.status.success() || !settings.fast_compile {
        parse_latex_log(&raw_log)
    } else {
        Vec::new()
    };
    let pdf_path = out_dir.join(format!("{}.pdf", file_stem));

    if output.status.success() && pdf_path.is_file() {
        match fs::read(&pdf_path) {
            Ok(bytes) => {
                let encoded = base64::engine::general_purpose::STANDARD.encode(&bytes);
                CompileResult {
                    success: true,
                    engine_used: engine_label,
                    duration_ms: start.elapsed().as_millis(),
                    pdf_base64: Some(encoded),
                    pdf_path: Some(pdf_path.to_string_lossy().to_string()),
                    raw_log,
                    diagnostics,
                    error_message: None,
                }
            }
            Err(e) => CompileResult {
                success: false,
                engine_used: engine_label,
                duration_ms: start.elapsed().as_millis(),
                pdf_base64: None,
                pdf_path: None,
                raw_log,
                diagnostics,
                error_message: Some(format!("Biên dịch xong nhưng không đọc được PDF: {}", e)),
            },
        }
    } else {
        let first_err = diagnostics
            .iter()
            .find(|d| d.level == "error")
            .map(|d| d.message.clone())
            .unwrap_or_else(|| format!("Biên dịch thất bại (exit code: {:?})", output.status.code()));

        CompileResult {
            success: false,
            engine_used: engine_label,
            duration_ms: start.elapsed().as_millis(),
            pdf_base64: None,
            pdf_path: None,
            raw_log,
            diagnostics,
            error_message: Some(first_err),
        }
    }
}

pub fn parse_latex_log(log: &str) -> Vec<LogDiagnostic> {
    let mut diagnostics = Vec::new();
    let file_line_re = Regex::new(r"^.+?:(\d+):\s*(.+)$").unwrap();
    let l_line_re = Regex::new(r"^l\.(\d+)\s*(.*)$").unwrap();
    let warn_line_re = Regex::new(r"(?i)on input line (\d+)").unwrap();

    let lines: Vec<&str> = log.lines().collect();
    let mut i = 0;
    while i < lines.len() {
        let line = lines[i].trim();

        if line.starts_with("! ") || line.starts_with("error:") {
            let mut msg = line.trim_start_matches("! ").to_string();
            let mut line_num = None;
            // Peek ahead for l.<num>
            for offset in 1..=4 {
                if let Some(next) = lines.get(i + offset) {
                    if let Some(caps) = l_line_re.captures(next.trim()) {
                        line_num = caps.get(1).and_then(|m| m.as_str().parse::<usize>().ok());
                        let snippet = caps.get(2).map(|m| m.as_str()).unwrap_or("").trim();
                        if !snippet.is_empty() {
                            msg = format!("{} ({})", msg, snippet);
                        }
                        break;
                    }
                }
            }
            diagnostics.push(LogDiagnostic {
                level: "error".to_string(),
                line: line_num,
                message: msg,
            });
        } else if let Some(caps) = file_line_re.captures(line) {
            let line_num = caps.get(1).and_then(|m| m.as_str().parse::<usize>().ok());
            let msg = caps.get(2).map(|m| m.as_str()).unwrap_or("").to_string();
            if !msg.is_empty() {
                diagnostics.push(LogDiagnostic {
                    level: "error".to_string(),
                    line: line_num,
                    message: msg,
                });
            }
        } else if line.contains("Warning:") || line.starts_with("warning:") {
            let line_num = warn_line_re
                .captures(line)
                .and_then(|c| c.get(1))
                .and_then(|m| m.as_str().parse::<usize>().ok());
            diagnostics.push(LogDiagnostic {
                level: "warning".to_string(),
                line: line_num,
                message: line.to_string(),
            });
        }

        i += 1;
    }

    diagnostics
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_latex_log_errors_and_warnings() {
        let sample = r#"
This is XeTeX, Version 3.141592653
! Undefined control sequence.
l.42 \unknowncmd
                {hello}
LaTeX Warning: Reference `fig:missing' on page 2 undefined on input line 58.
./main.tex:75: Missing $ inserted.
"#;
        let diags = parse_latex_log(sample);
        assert_eq!(diags.len(), 3);
        assert_eq!(diags[0].level, "error");
        assert_eq!(diags[0].line, Some(42));
        assert!(diags[0].message.contains("Undefined control sequence"));
        assert_eq!(diags[1].level, "warning");
        assert_eq!(diags[1].line, Some(58));
        assert_eq!(diags[2].level, "error");
        assert_eq!(diags[2].line, Some(75));
    }
}
