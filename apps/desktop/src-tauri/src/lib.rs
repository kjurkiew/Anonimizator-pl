//! Thin native shell: windows, dialogs and files. All document processing happens in the
//! shared TypeScript engine inside the WebView; nothing here opens a network connection.

use std::path::{Path, PathBuf};

use percent_encoding::percent_decode_str;
use tauri::ipc::{InvokeBody, Request};

/// Checks that a file name has no path separators, no parent references and no control characters.
pub fn is_safe_file_name(name: &str) -> bool {
    !name.is_empty()
        && name.len() <= 255
        && !name.contains(['/', '\\', ':', '\0'])
        && !name.chars().any(char::is_control)
        && name != "."
        && name != ".."
        && !name.starts_with('.')
}

/// The path of a result written next to `original`. Refuses to overwrite the original itself.
pub fn target_next_to(original: &Path, name: &str) -> Result<PathBuf, String> {
    if !is_safe_file_name(name) {
        return Err("invalid file name".into());
    }
    if !original.is_file() {
        return Err("original file not found".into());
    }
    let dir = original
        .parent()
        .ok_or("original has no parent directory")?;
    let target = dir.join(name);
    if target == original {
        return Err("refusing to overwrite the original".into());
    }
    Ok(target)
}

fn header(request: &Request<'_>, key: &str) -> Result<String, String> {
    let raw = request
        .headers()
        .get(key)
        .ok_or_else(|| format!("missing header {key}"))?
        .to_str()
        .map_err(|e| e.to_string())?;
    percent_decode_str(raw)
        .decode_utf8()
        .map(|s| s.into_owned())
        .map_err(|e| e.to_string())
}

/// Saves the anonymised file next to the original document the user picked.
#[tauri::command]
fn save_next_to(request: Request<'_>) -> Result<String, String> {
    let InvokeBody::Raw(data) = request.body() else {
        return Err("expected raw body".into());
    };
    let original = PathBuf::from(header(&request, "x-original")?);
    let name = header(&request, "x-name")?;
    let target = target_next_to(&original, &name)?;
    std::fs::write(&target, data).map_err(|e| e.to_string())?;
    Ok(target.to_string_lossy().into_owned())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![save_next_to])
        .run(tauri::generate_context!())
        .expect("error while running Anonimizator");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_unsafe_names() {
        for bad in [
            "",
            "..",
            ".",
            "../a.docx",
            "a/b.docx",
            "a\\b.docx",
            "C:a.docx",
            ".hidden",
            "a\u{0007}.txt",
        ] {
            assert!(!is_safe_file_name(bad), "{bad:?} should be rejected");
        }
        assert!(is_safe_file_name("umowa.anon.docx"));
        assert!(is_safe_file_name("pozew Kowalskiego.anon.txt"));
    }

    #[test]
    fn writes_next_to_the_original_only() {
        let dir = std::env::temp_dir().join(format!("anon-test-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let original = dir.join("umowa.docx");
        std::fs::write(&original, b"x").unwrap();
        assert_eq!(
            target_next_to(&original, "umowa.anon.docx").unwrap(),
            dir.join("umowa.anon.docx")
        );
        assert!(target_next_to(&original, "umowa.docx").is_err());
        assert!(target_next_to(&original, "../x.docx").is_err());
        assert!(target_next_to(&dir.join("missing.docx"), "a.txt").is_err());
        std::fs::remove_dir_all(&dir).unwrap();
    }
}
