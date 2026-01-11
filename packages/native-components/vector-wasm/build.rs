// build.rs - Build script for vector-wasm

fn main() {
    println!("cargo:rerun-if-changed=src/lib.rs");
    println!("cargo:rerun-if-changed=src/hnsw.rs");
    println!("cargo:rerun-if-changed=src/distance.rs");
    println!("cargo:rerun-if-changed=src/neighbor.rs");
    println!("cargo:rerun-if-changed=src/batching.rs");
    println!("cargo:rerun-if-changed=src/persistence.rs");
    println!("cargo:rerun-if-changed=src/error.rs");

    // Set cfg flags for conditional compilation
    #[cfg(feature = "simd")]
    println!("cargo:rustc-cfg=feature=\"simd\"");
}
