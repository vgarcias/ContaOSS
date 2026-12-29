//! Puts the program's pages inside the executable, straight from ../src. No Node and no bundler take part.
use std::{env, fs, path::{Path, PathBuf}};

fn walk(dir: &Path, out: &mut Vec<PathBuf>) {
    let mut entries: Vec<_> = fs::read_dir(dir).unwrap().map(|e| e.unwrap().path()).collect();
    entries.sort();
    for p in entries {
        if p.is_dir() { walk(&p, out) } else { out.push(p) }
    }
}

fn main() {
    let app = PathBuf::from(env::var("CARGO_MANIFEST_DIR").unwrap()).parent().unwrap().to_path_buf();
    let mut files = vec![app.join("index.html"), app.join("public/icon.svg"), app.join("public/manifest.json"), app.join("LICENCIAS.txt")];
    walk(&app.join("src"), &mut files);
    let mut code = String::from("pub static PAGES: &[(&str, &[u8])] = &[\n");
    for f in &files {
        let name = f.strip_prefix(&app).unwrap().to_str().unwrap().replace('\\', "/");
        let name = name.strip_prefix("public/").unwrap_or(&name);
        code += &format!("    ({:?}, include_bytes!({:?})),\n", format!("/{name}"), f.to_str().unwrap());
    }
    code += "];\n";
    fs::write(PathBuf::from(env::var("OUT_DIR").unwrap()).join("pages.rs"), code).unwrap();
    for p in ["../src", "../index.html", "../public", "../LICENCIAS.txt", "icon.ico", "build.rs"] { println!("cargo:rerun-if-changed={p}"); }

    winresource::WindowsResource::new()
        .set_icon_with_id("icon.ico", "1")
        .set("ProductName", "ContaOSS").set("FileDescription", "ContaOSS").set("CompanyName", "ContaOSS").set("LegalCopyright", "")
        .set_language(0x080A)
        .compile().unwrap();
}
