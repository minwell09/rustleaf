use regex::Regex;

/// Holds masked LaTeX tokens so translation engines only see natural prose.
#[derive(Debug, Clone)]
pub struct MaskedLatex {
    pub masked_text: String,
    pub tokens: Vec<String>,
}

/// Masks LaTeX syntax (math, environments, commands, comments, verbatim blocks)
/// while keeping human-readable text and translatable arguments (e.g., inside
/// `\section{...}`, `\textbf{...}`, `\caption{...}`, `\title{...}`) exposed.
pub fn mask_latex(input: &str) -> MaskedLatex {
    let mut tokens: Vec<String> = Vec::new();
    let mut text = input.to_string();

    let mut replace_with_tokens = |re: &Regex, src: &str, toks: &mut Vec<String>| -> String {
        re.replace_all(src, |caps: &regex::Captures| {
            let idx = toks.len();
            toks.push(caps[0].to_string());
            format!("[[LTX{}]]", idx)
        })
        .to_string()
    };

    // 1. Protect preamble up to \begin{document} except \title{...} and \subtitle{...}
    if let Some(doc_start) = text.find(r"\begin{document}") {
        let preamble = &text[..doc_start];
        let body = &text[doc_start..];
        let masked_preamble = mask_preamble(preamble, &mut tokens);
        text = format!("{}{}", masked_preamble, body);
    }

    // 2. Protect verbatim / code / math / tikz environments completely
    //    (Rust's regex crate does not support backreferences like \1, so match each env explicitly)
    const PROTECTED_ENVS: &[&str] = &[
        "equation",
        "equation\\*",
        "align",
        "align\\*",
        "gather",
        "gather\\*",
        "multline",
        "multline\\*",
        "eqnarray",
        "eqnarray\\*",
        "math",
        "displaymath",
        "verbatim",
        "lstlisting",
        "minted",
        "tikzpicture",
        "tabular",
        "tabular\\*",
        "array",
        "matrix",
        "bmatrix",
        "pmatrix",
    ];
    for env in PROTECTED_ENVS {
        let pattern = format!(r"(?s)\\begin\{{{}\}}.*?\\end\{{{}\}}", env, env);
        let env_re = Regex::new(&pattern).unwrap();
        text = replace_with_tokens(&env_re, &text, &mut tokens);
    }

    // 3. Protect display math $$...$$ and \[...\]
    let display_dollar_re = Regex::new(r"(?s)\$\$.*?\$\$").unwrap();
    text = replace_with_tokens(&display_dollar_re, &text, &mut tokens);

    let display_bracket_re = Regex::new(r"(?s)\\\[.*?\\\]").unwrap();
    text = replace_with_tokens(&display_bracket_re, &text, &mut tokens);

    // 4. Protect inline math \(...\) and $...$ (avoiding escaped \$)
    let inline_paren_re = Regex::new(r"(?s)\\\(.*?\\\)").unwrap();
    text = replace_with_tokens(&inline_paren_re, &text, &mut tokens);

    let inline_dollar_re = Regex::new(r"(?s)(?:^|[^\\])(\$[^$\n]+?\$)").unwrap();
    text = inline_dollar_re
        .replace_all(&text, |caps: &regex::Captures| {
            let full = &caps[0];
            let math = &caps[1];
            let prefix = &full[..full.len() - math.len()];
            let idx = tokens.len();
            tokens.push(math.to_string());
            format!("{}[[LTX{}]]", prefix, idx)
        })
        .to_string();

    // 5. Protect LaTeX comments (% to end of line, not escaped \%)
    let comment_re = Regex::new(r"(?m)(^|[^\\])(%.*)$").unwrap();
    text = comment_re
        .replace_all(&text, |caps: &regex::Captures| {
            let prefix = &caps[1];
            let comment = &caps[2];
            let idx = tokens.len();
            tokens.push(comment.to_string());
            format!("{}[[LTX{}]]", prefix, idx)
        })
        .to_string();

    // 6. Protect non-translatable commands WITH their arguments
    let opaque_cmd_re = Regex::new(
        r"\\(?:cite[a-zA-Z]*|ref|eqref|pageref|autoref|cref|label|includegraphics|input|include|bibliography|bibliographystyle|url|usepackage|documentclass|usetheme|vspace|hspace|setlength|addtocounter|setcounter|begin|end)\*?(?:\[[^\]]*\])?(?:\{[^}]*\})+",
    )
    .unwrap();
    text = replace_with_tokens(&opaque_cmd_re, &text, &mut tokens);

    // 7. Protect \href{URL} prefix while leaving the link label {text} translatable
    let href_re = Regex::new(r"\\href\{[^}]*\}").unwrap();
    text = replace_with_tokens(&href_re, &text, &mut tokens);

    // 8. Protect standalone commands & formatting macro names (keeping {inner text} translatable!)
    //    e.g., \section{Introduction} -> [[LTXn]]{Introduction}
    let cmd_name_re = Regex::new(r"\\[a-zA-Z@]+\*?(?:\[[^\]]*\])?").unwrap();
    text = replace_with_tokens(&cmd_name_re, &text, &mut tokens);

    // 9. Protect escaped special characters like \%, \&, \_, \#, \\
    let escaped_re = Regex::new(r"\\[%&_#$\{\}\\]").unwrap();
    text = replace_with_tokens(&escaped_re, &text, &mut tokens);

    MaskedLatex {
        masked_text: text,
        tokens,
    }
}

/// Protects preamble lines while keeping the text inside `\title{...}` and `\subtitle{...}` translatable.
fn mask_preamble(preamble: &str, tokens: &mut Vec<String>) -> String {
    let mut out = String::new();
    let title_re = Regex::new(r"^(\s*\\(?:title|subtitle)\{)(.*)(\}\s*)$").unwrap();

    for line in preamble.split_inclusive('\n') {
        let trimmed = line.trim_end_matches(&['\r', '\n'][..]);
        let nl = &line[trimmed.len()..];
        if let Some(caps) = title_re.captures(trimmed) {
            let idx_open = tokens.len();
            tokens.push(caps[1].to_string());
            let idx_close = tokens.len();
            tokens.push(caps[3].to_string());
            out.push_str(&format!(
                "[[LTX{}]]{}[[LTX{}]]{}",
                idx_open, &caps[2], idx_close, nl
            ));
        } else if !trimmed.is_empty() {
            let idx = tokens.len();
            tokens.push(trimmed.to_string());
            out.push_str(&format!("[[LTX{}]]{}", idx, nl));
        } else {
            out.push_str(line);
        }
    }
    out
}

/// Restores all `[[LTXn]]` placeholders back to original LaTeX tokens.
/// Tolerates spacing or case changes introduced by translation engines.
pub fn unmask_latex(translated: &str, tokens: &[String]) -> String {
    let re = Regex::new(r"(?i)\[\[\s*LTX\s*_?\s*(\d+)\s*\]\]").unwrap();
    re.replace_all(translated, |caps: &regex::Captures| {
        if let Some(idx) = caps.get(1).and_then(|m| m.as_str().parse::<usize>().ok()) {
            if let Some(original) = tokens.get(idx) {
                return original.clone();
            }
        }
        caps[0].to_string()
    })
    .to_string()
}

/// Ensures a full LaTeX document has Unicode/Vietnamese support when translating En -> Vi.
pub fn ensure_vietnamese_preamble(tex: &str, compiler_engine: &str) -> String {
    if !tex.contains(r"\documentclass") {
        return tex.to_string();
    }
    if tex.contains("fontspec") || tex.contains("vietnamese") || tex.contains("vntex") || tex.contains("vietnam") {
        return tex.to_string();
    }

    let re = Regex::new(r"(\\documentclass(?:\[[^\]]*\])?\{[^}]*\})").unwrap();
    if compiler_engine == "pdflatex" {
        re.replace(
            tex,
            "$1\n\\usepackage[utf8]{inputenc}\n\\usepackage[T5]{fontenc}\n\\usepackage[vietnamese]{babel}",
        )
        .to_string()
    } else {
        re.replace(tex, "$1\n\\usepackage{fontspec}").to_string()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_mask_and_unmask_preserves_math_and_commands() {
        let src = r#"\section{Introduction}
We prove that $E = mc^2$ holds for all systems \cite{einstein1905}.
\begin{equation}
    \int_0^1 x^2\,dx = \frac{1}{3}
\end{equation}
This is \textbf{very important} & 100\% accurate."#;

        let masked = mask_latex(src);
        assert!(!masked.masked_text.contains(r"\cite{einstein1905}"));
        assert!(!masked.masked_text.contains(r"E = mc^2"));
        assert!(!masked.masked_text.contains(r"\int_0^1"));
        assert!(masked.masked_text.contains("Introduction"));
        assert!(masked.masked_text.contains("very important"));

        // Simulate translator adding spaces inside placeholder
        let simulated = masked
            .masked_text
            .replace("Introduction", "Giới thiệu")
            .replace("[[LTX0]]", "[[ ltx 0 ]]");

        let restored = unmask_latex(&simulated, &masked.tokens);
        assert!(restored.contains(r"\section{Giới thiệu}"));
        assert!(restored.contains(r"$E = mc^2$"));
        assert!(restored.contains(r"\cite{einstein1905}"));
        assert!(restored.contains(r"\int_0^1 x^2\,dx = \frac{1}{3}"));
        assert!(restored.contains(r"100\%"));
    }

    #[test]
    fn test_ensure_vietnamese_preamble() {
        let doc = "\\documentclass{article}\n\\begin{document}\nXin chào\n\\end{document}";
        let updated = ensure_vietnamese_preamble(doc, "tectonic");
        assert!(updated.contains("\\usepackage{fontspec}"));

        let updated_pdf = ensure_vietnamese_preamble(doc, "pdflatex");
        assert!(updated_pdf.contains("\\usepackage[T5]{fontenc}"));
        assert!(updated_pdf.contains("\\usepackage[vietnamese]{babel}"));

        // Idempotent
        let updated_again = ensure_vietnamese_preamble(&updated, "tectonic");
        assert_eq!(updated, updated_again);
    }
}
