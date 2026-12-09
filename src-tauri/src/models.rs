use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FileNode {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub children: Vec<FileNode>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CompilerInfo {
    pub id: String,
    pub name: String,
    pub available: bool,
    pub path: Option<String>,
    pub recommended: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LogDiagnostic {
    pub level: String, // "error" | "warning" | "info"
    pub line: Option<usize>,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CompileResult {
    pub success: bool,
    pub engine_used: String,
    pub duration_ms: u128,
    pub pdf_base64: Option<String>,
    pub pdf_path: Option<String>,
    pub raw_log: String,
    pub diagnostics: Vec<LogDiagnostic>,
    pub error_message: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TranslateRequest {
    pub text: String,
    pub direction: String, // "en_to_vi" | "vi_to_en"
    pub preserve_latex: bool,
    pub add_vi_preamble: bool,
    pub provider_override: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TranslateResult {
    pub translated_text: String,
    pub provider_used: String,
    pub direction: String,
    pub protected_tokens: usize,
    pub duration_ms: u128,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub compiler_engine: String, // "auto" | "tectonic" | "xelatex" | "pdflatex" | "latexmk"
    pub custom_compiler_path: String,
    pub auto_compile: bool,
    #[serde(default = "default_fast_compile")]
    pub fast_compile: bool,
    pub translator_provider: String, // "google_free" | "gemini" | "openai" | "ollama"
    pub gemini_api_key: String,
    pub gemini_model: String,
    pub openai_api_key: String,
    pub openai_base_url: String,
    pub openai_model: String,
    pub ollama_base_url: String,
    pub ollama_model: String,
    pub last_workspace: Option<String>,
}

fn default_fast_compile() -> bool {
    true
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            compiler_engine: "auto".to_string(),
            custom_compiler_path: String::new(),
            auto_compile: false,
            fast_compile: true,
            translator_provider: "google_free".to_string(),
            gemini_api_key: std::env::var("GEMINI_API_KEY").unwrap_or_default(),
            gemini_model: "gemini-2.5-flash".to_string(),
            openai_api_key: std::env::var("OPENAI_API_KEY").unwrap_or_default(),
            openai_base_url: "https://api.openai.com/v1".to_string(),
            openai_model: "gpt-4o-mini".to_string(),
            ollama_base_url: "http://localhost:11434".to_string(),
            ollama_model: "qwen2.5:7b".to_string(),
            last_workspace: None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TemplateInfo {
    pub id: String,
    pub name: String,
    pub description: String,
    pub language: String,
}
