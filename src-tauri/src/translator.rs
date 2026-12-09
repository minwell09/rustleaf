use crate::latex_masker::{ensure_vietnamese_preamble, mask_latex, unmask_latex};
use crate::models::{AppSettings, TranslateRequest, TranslateResult};
use serde_json::{json, Value};
use std::time::Instant;

pub async fn translate_latex(
    req: &TranslateRequest,
    settings: &AppSettings,
) -> Result<TranslateResult, String> {
    let start = Instant::now();
    if req.text.trim().is_empty() {
        return Ok(TranslateResult {
            translated_text: String::new(),
            provider_used: settings.translator_provider.clone(),
            direction: req.direction.clone(),
            protected_tokens: 0,
            duration_ms: 0,
        });
    }

    let provider = req
        .provider_override
        .as_deref()
        .filter(|s| !s.is_empty())
        .unwrap_or(&settings.translator_provider);

    let (source_lang, target_lang) = match req.direction.as_str() {
        "vi_to_en" => ("vi", "en"),
        _ => ("en", "vi"),
    };

    let (payload_text, tokens) = if req.preserve_latex {
        let masked = mask_latex(&req.text);
        (masked.masked_text, masked.tokens)
    } else {
        (req.text.clone(), Vec::new())
    };

    let protected_tokens = tokens.len();

    let raw_translated = match provider {
        "gemini" => translate_with_gemini(&payload_text, source_lang, target_lang, settings).await?,
        "openai" => translate_with_openai(&payload_text, source_lang, target_lang, settings).await?,
        "ollama" => translate_with_ollama(&payload_text, source_lang, target_lang, settings).await?,
        _ => translate_with_google_free(&payload_text, source_lang, target_lang).await?,
    };

    let mut final_text = if req.preserve_latex {
        unmask_latex(&raw_translated, &tokens)
    } else {
        raw_translated
    };

    if req.direction == "en_to_vi" && req.add_vi_preamble {
        final_text = ensure_vietnamese_preamble(&final_text, &settings.compiler_engine);
    }

    Ok(TranslateResult {
        translated_text: final_text,
        provider_used: provider.to_string(),
        direction: req.direction.clone(),
        protected_tokens,
        duration_ms: start.elapsed().as_millis(),
    })
}

/// Splits text on paragraph boundaries so each chunk stays below `max_chars`.
pub fn chunk_text(text: &str, max_chars: usize) -> Vec<String> {
    if text.len() <= max_chars {
        return vec![text.to_string()];
    }

    let mut chunks = Vec::new();
    let mut current = String::new();

    for line in text.split_inclusive('\n') {
        if !current.is_empty() && current.len() + line.len() > max_chars {
            chunks.push(current);
            current = String::new();
        }
        current.push_str(line);
    }
    if !current.is_empty() {
        chunks.push(current);
    }
    chunks
}

fn build_llm_system_prompt(source_lang: &str, target_lang: &str) -> String {
    let (src_name, dst_name) = match (source_lang, target_lang) {
        ("vi", "en") => ("Vietnamese", "English"),
        _ => ("English", "Vietnamese"),
    };
    format!(
        "You are an expert academic translator specializing in LaTeX documents. \
         Translate the user's text from {} to {} with natural, scholarly terminology.\n\
         CRITICAL RULES:\n\
         1. Keep EVERY placeholder like [[LTX0]], [[LTX1]], ... EXACTLY unchanged (do not translate, drop, merge, or renumber them).\n\
         2. Preserve all braces {{ }} and line breaks.\n\
         3. Return ONLY the translated text with no explanations or markdown fences.",
        src_name, dst_name
    )
}

async fn translate_with_google_free(
    text: &str,
    source_lang: &str,
    target_lang: &str,
) -> Result<String, String> {
    let client = reqwest::Client::builder()
        .user_agent("Mozilla/5.0 (X11; Linux x86_64) RustLeaf/0.1")
        .build()
        .map_err(|e| format!("HTTP client error: {}", e))?;

    let chunks = chunk_text(text, 1600);
    let mut result = String::new();

    for chunk in chunks {
        if chunk.trim().is_empty() {
            result.push_str(&chunk);
            continue;
        }
        let encoded = urlencoding::encode(&chunk);
        let url = format!(
            "https://translate.googleapis.com/translate_a/single?client=gtx&sl={}&tl={}&dt=t&q={}",
            source_lang, target_lang, encoded
        );

        let resp = client
            .get(&url)
            .send()
            .await
            .map_err(|e| format!("Lỗi kết nối Google Translate: {}", e))?;

        if !resp.status().is_success() {
            return Err(format!("Google Translate trả về lỗi HTTP {}", resp.status()));
        }

        let json_val: Value = resp
            .json()
            .await
            .map_err(|e| format!("Không đọc được JSON từ Google Translate: {}", e))?;

        if let Some(sentences) = json_val.get(0).and_then(|v| v.as_array()) {
            for item in sentences {
                if let Some(piece) = item.get(0).and_then(|s| s.as_str()) {
                    result.push_str(piece);
                }
            }
        } else {
            return Err("Phản hồi từ Google Translate không hợp lệ.".to_string());
        }
    }

    Ok(result)
}

async fn translate_with_gemini(
    text: &str,
    source_lang: &str,
    target_lang: &str,
    settings: &AppSettings,
) -> Result<String, String> {
    let api_key = settings.gemini_api_key.trim();
    if api_key.is_empty() {
        return Err("Chưa nhập Gemini API Key trong Cài đặt (Settings).".to_string());
    }
    let model = if settings.gemini_model.trim().is_empty() {
        "gemini-2.5-flash"
    } else {
        settings.gemini_model.trim()
    };

    let client = reqwest::Client::new();
    let system_prompt = build_llm_system_prompt(source_lang, target_lang);
    let chunks = chunk_text(text, 6000);
    let mut out = String::new();

    for chunk in chunks {
        if chunk.trim().is_empty() {
            out.push_str(&chunk);
            continue;
        }
        let url = format!(
            "https://generativelanguage.googleapis.com/v1beta/models/{}:generateContent?key={}",
            model, api_key
        );

        let body = json!({
            "system_instruction": {
                "parts": [{ "text": system_prompt }]
            },
            "contents": [{
                "role": "user",
                "parts": [{ "text": chunk }]
            }],
            "generationConfig": {
                "temperature": 0.1
            }
        });

        let resp = client
            .post(&url)
            .json(&body)
            .send()
            .await
            .map_err(|e| format!("Lỗi kết nối Gemini API: {}", e))?;

        let status = resp.status();
        let val: Value = resp
            .json()
            .await
            .map_err(|e| format!("Lỗi đọc phản hồi Gemini API: {}", e))?;

        if !status.is_success() {
            let err_msg = val
                .pointer("/error/message")
                .and_then(|v| v.as_str())
                .unwrap_or("Unknown Gemini API error");
            return Err(format!("Gemini API error ({}): {}", status, err_msg));
        }

        let piece = val
            .pointer("/candidates/0/content/parts/0/text")
            .and_then(|v| v.as_str())
            .ok_or_else(|| "Gemini không trả về nội dung dịch.".to_string())?;
        out.push_str(piece);
    }

    Ok(out)
}

async fn translate_with_openai(
    text: &str,
    source_lang: &str,
    target_lang: &str,
    settings: &AppSettings,
) -> Result<String, String> {
    let api_key = settings.openai_api_key.trim();
    if api_key.is_empty() {
        return Err("Chưa nhập OpenAI-compatible API Key trong Cài đặt.".to_string());
    }
    let base = settings.openai_base_url.trim().trim_end_matches('/');
    let url = format!("{}/chat/completions", base);
    let model = if settings.openai_model.trim().is_empty() {
        "gpt-4o-mini"
    } else {
        settings.openai_model.trim()
    };

    let client = reqwest::Client::new();
    let system_prompt = build_llm_system_prompt(source_lang, target_lang);
    let chunks = chunk_text(text, 6000);
    let mut out = String::new();

    for chunk in chunks {
        if chunk.trim().is_empty() {
            out.push_str(&chunk);
            continue;
        }
        let body = json!({
            "model": model,
            "temperature": 0.1,
            "messages": [
                { "role": "system", "content": system_prompt },
                { "role": "user", "content": chunk }
            ]
        });

        let resp = client
            .post(&url)
            .bearer_auth(api_key)
            .json(&body)
            .send()
            .await
            .map_err(|e| format!("Lỗi kết nối OpenAI API: {}", e))?;

        let status = resp.status();
        let val: Value = resp
            .json()
            .await
            .map_err(|e| format!("Lỗi đọc phản hồi OpenAI API: {}", e))?;

        if !status.is_success() {
            let err_msg = val
                .pointer("/error/message")
                .and_then(|v| v.as_str())
                .unwrap_or("Unknown OpenAI API error");
            return Err(format!("OpenAI API error ({}): {}", status, err_msg));
        }

        let piece = val
            .pointer("/choices/0/message/content")
            .and_then(|v| v.as_str())
            .ok_or_else(|| "OpenAI không trả về nội dung dịch.".to_string())?;
        out.push_str(piece);
    }

    Ok(out)
}

async fn translate_with_ollama(
    text: &str,
    source_lang: &str,
    target_lang: &str,
    settings: &AppSettings,
) -> Result<String, String> {
    let base = settings.ollama_base_url.trim().trim_end_matches('/');
    let url = format!("{}/api/chat", base);
    let model = if settings.ollama_model.trim().is_empty() {
        "qwen2.5:7b"
    } else {
        settings.ollama_model.trim()
    };

    let client = reqwest::Client::new();
    let system_prompt = build_llm_system_prompt(source_lang, target_lang);
    let chunks = chunk_text(text, 4000);
    let mut out = String::new();

    for chunk in chunks {
        if chunk.trim().is_empty() {
            out.push_str(&chunk);
            continue;
        }
        let body = json!({
            "model": model,
            "stream": false,
            "options": { "temperature": 0.1 },
            "messages": [
                { "role": "system", "content": system_prompt },
                { "role": "user", "content": chunk }
            ]
        });

        let resp = client
            .post(&url)
            .json(&body)
            .send()
            .await
            .map_err(|e| format!("Không kết nối được Ollama tại {}: {}", base, e))?;

        let status = resp.status();
        let val: Value = resp
            .json()
            .await
            .map_err(|e| format!("Lỗi đọc phản hồi Ollama: {}", e))?;

        if !status.is_success() {
            return Err(format!("Ollama trả về lỗi HTTP {}: {}", status, val));
        }

        let piece = val
            .pointer("/message/content")
            .and_then(|v| v.as_str())
            .ok_or_else(|| "Ollama không trả về nội dung dịch.".to_string())?;
        out.push_str(piece);
    }

    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_chunk_text_preserves_full_content() {
        let input = "Line 1\nLine 2\nLine 3\nLine 4\n";
        let chunks = chunk_text(input, 14);
        assert!(chunks.len() >= 2);
        assert_eq!(chunks.concat(), input);
    }
}
