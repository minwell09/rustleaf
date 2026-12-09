pub mod compiler;
pub mod latex_masker;
pub mod models;
pub mod settings;
pub mod translator;
pub mod workspace;

use models::{AppSettings, CompileResult, CompilerInfo, FileNode, TemplateInfo, TranslateRequest, TranslateResult};

#[tauri::command]
fn get_default_workspace() -> Result<String, String> {
    let saved = settings::load_settings();
    if let Some(last) = saved.last_workspace {
        if std::path::Path::new(&last).is_dir() {
            return Ok(last);
        }
    }
    workspace::ensure_default_workspace()
}

#[tauri::command]
fn list_files(root: String) -> Result<Vec<FileNode>, String> {
    workspace::list_workspace_tree(&root)
}

#[tauri::command]
fn read_file(path: String) -> Result<String, String> {
    workspace::read_text_file(&path)
}

#[tauri::command]
fn write_file(path: String, content: String) -> Result<(), String> {
    workspace::write_text_file(&path, &content)
}

#[tauri::command]
fn create_entry(path: String, is_dir: bool, initial_content: Option<String>) -> Result<(), String> {
    workspace::create_entry(&path, is_dir, initial_content.as_deref())
}

#[tauri::command]
fn rename_entry(old_path: String, new_path: String) -> Result<(), String> {
    workspace::rename_entry(&old_path, &new_path)
}

#[tauri::command]
fn delete_entry(path: String) -> Result<(), String> {
    workspace::delete_entry(&path)
}

#[tauri::command]
fn list_templates() -> Vec<TemplateInfo> {
    workspace::list_templates()
}

#[tauri::command]
fn create_project_from_template(project_dir: String, template_id: String) -> Result<String, String> {
    workspace::create_project_from_template(&project_dir, &template_id)
}

#[tauri::command]
fn detect_compilers() -> Vec<CompilerInfo> {
    compiler::detect_compilers()
}

#[tauri::command]
async fn compile_latex(tex_file_path: String, app_settings: AppSettings) -> CompileResult {
    tokio::task::spawn_blocking(move || compiler::compile_latex(&tex_file_path, &app_settings))
        .await
        .unwrap_or_else(|e| CompileResult {
            success: false,
            engine_used: "unknown".to_string(),
            duration_ms: 0,
            pdf_base64: None,
            pdf_path: None,
            raw_log: format!("Compile task panicked: {}", e),
            diagnostics: vec![],
            error_message: Some(format!("Compile task error: {}", e)),
        })
}

#[tauri::command]
async fn translate_text(
    request: TranslateRequest,
    app_settings: AppSettings,
) -> Result<TranslateResult, String> {
    translator::translate_latex(&request, &app_settings).await
}

#[tauri::command]
fn load_app_settings() -> AppSettings {
    settings::load_settings()
}

#[tauri::command]
fn save_app_settings(app_settings: AppSettings) -> Result<(), String> {
    settings::save_settings(&app_settings)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            get_default_workspace,
            list_files,
            read_file,
            write_file,
            create_entry,
            rename_entry,
            delete_entry,
            list_templates,
            create_project_from_template,
            detect_compilers,
            compile_latex,
            translate_text,
            load_app_settings,
            save_app_settings,
        ])
        .run(tauri::generate_context!())
        .expect("error while running RustLeaf");
}
