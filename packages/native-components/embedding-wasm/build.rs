//! Build script for the embedding Wasm module.
//!
//! This script configures the Wasm build with optimizations for size and
//! performance, and enables necessary features for WebAssembly target.

fn main() {
    println!("cargo:rerun-if-changed=src/");
    println!("cargo:rerun-if-changed=Cargo.toml");

    // Wasm-specific configurations
    #[cfg(target_arch = "wasm32")]
    {
        // Tell cargo to invalidate the built crate whenever the wasm changes
        println!("cargo:rerun-if-changed=src/");

        // Optimize for size
        println!("cargo:rustc-cfg=web_sys_unstable_apis");

        // Enable SIMD if supported (requires wasm32v1 with SIMD)
        if std::env::var("CARGO_FEATURE_SIMD").is_ok() {
            println!("cargo:rustc-cfg=feature=\"simd\"");
        }
    }

    // Enable parallel code generation for faster builds
    println!("cargo:rustc-codegen-units=1");

    // Linker optimizations
    #[cfg(target_arch = "wasm32")]
    {
        // Use lto for smaller binary size
        println!("cargo:rustc-link-arg=-C");
        println!("cargo:rustc-link-arg=link-arg=-O3");

        // Strip debug symbols for release
        println!("cargo:rustc-cfg=release");
    }

    // Feature-based optimizations
    if cfg!(feature = "webgpu") {
        println!("cargo:rustc-cfg=webgpu");
    }

    if cfg!(feature = "cpu") {
        println!("cargo:rustc-cfg=cpu_only");
    }

    // Model-specific features
    if cfg!(feature = "bert") {
        println!("cargo:rustc-cfg=bert_model");
    }

    if cfg!(feature = "roberta") {
        println!("cargo:rustc-cfg=roberta_model");
    }

    if cfg!(feature = "minilm") {
        println!("cargo:rustc-cfg=minilm_model");
    }

    // Add version info
    println!("cargo:rustc-env=EMBEDDING_WASM_VERSION={}", env!("CARGO_PKG_VERSION"));

    // Emit instruction set info
    if let Ok(target) = std::env::var("TARGET") {
        println!("cargo:warning=Building for target: {}", target);
    }

    // Check for wasm-bindgen version compatibility
    let wasm_bindgen_version = std::env::var("DEP_WASM_BINDGEN_VERSION")
        .unwrap_or_else(|_| "unknown".to_string());
    println!("cargo:warning=Using wasm-bindgen: {}", wasm_bindgen_version);
}
