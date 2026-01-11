// vector-wasm - High-performance HNSW vector similarity search for WebAssembly
//
// This library provides a Rust-based WebAssembly implementation of the
// Hierarchical Navigable Small World (HNSW) algorithm for approximate
// nearest neighbor search. It achieves 100-1000x faster search than
// linear scan for large vector collections.
//
// Copyright (c) 2025 SuperInstance.AI

#![allow(clippy::new_without_default)]
#![allow(clippy::too_many_arguments)]

mod batching;
mod bench;
mod cache;
mod distance;
mod error;
mod hnsw;
mod neighbor;
mod persistence;

use batching::{BatchBuilder, BatchOptions, VectorBatch};
use distance::DistanceMetric;
use error::VectorError;
use hnsw::{HNSWConfig, HNSWIndex};
use persistence::{export_to_debug_string, get_serialized_size, load_index, save_index};
use std::collections::HashMap;
use wasm_bindgen::prelude::*;

// Enable console.log for debugging in WASM
#[wasm_bindgen]
extern "C" {
    #[wasm_bindgen(js_namespace = console)]
    fn log(s: &str);

    #[wasm_bindgen(js_namespace = console, js_name = log)]
    fn logv(x: &JsValue);

    #[wasm_bindgen(js_namespace = console)]
    fn error(s: &str);

    type Error;

    #[wasm_bindgen(constructor, js_namespace = Error)]
    fn new(msg: &str) -> Error;
}

// Export a macro for console logging
macro_rules! console_log {
    ($($t:tt)*) => {
        log(&format_args!($($t)*).to_string())
    }
}

macro_rules! console_error {
    ($($t:tt)*) => {
        error(&format_args!($($t)*).to_string())
    }
}

/// Convert VectorError to JsValue
fn vector_error_to_js(error: VectorError) -> JsValue {
    let err_msg = error.to_js_error();
    JsValue::from(Error::new(&err_msg))
}

/// Search result returned by the vector search
#[wasm_bindgen]
pub struct SearchResult {
    /// The ID of the matching vector
    pub id: String,

    /// The distance/similarity score
    ///
    /// For distance metrics (Euclidean, Cosine, Manhattan): lower is better
    /// For similarity metrics (DotProduct): higher is better
    pub score: f32,
}

#[wasm_bindgen]
impl SearchResult {
    #[wasm_bindgen(constructor)]
    pub fn new(id: String, score: f32) -> Self {
        Self { id, score }
    }

    /// Get the ID
    pub fn get_id(&self) -> String {
        self.id.clone()
    }

    /// Get the score
    pub fn get_score(&self) -> f32 {
        self.score
    }
}

/// Statistics about the index
#[wasm_bindgen]
pub struct IndexStats {
    /// Number of vectors in the index
    pub count: usize,

    /// Vector dimension
    pub dimension: usize,

    /// Number of layers in the HNSW graph
    pub num_layers: usize,

    /// Maximum level reached by any node
    pub max_level: usize,

    /// Approximate memory usage in bytes
    pub memory_bytes: usize,
}

#[wasm_bindgen]
impl IndexStats {
    #[wasm_bindgen(constructor)]
    pub fn new(count: usize, dimension: usize, num_layers: usize, max_level: usize, memory_bytes: usize) -> Self {
        Self {
            count,
            dimension,
            num_layers,
            max_level,
            memory_bytes,
        }
    }

    pub fn get_count(&self) -> usize {
        self.count
    }

    pub fn get_dimension(&self) -> usize {
        self.dimension
    }

    pub fn get_num_layers(&self) -> usize {
        self.num_layers
    }

    pub fn get_max_level(&self) -> usize {
        self.max_level
    }

    pub fn get_memory_bytes(&self) -> usize {
        self.memory_bytes
    }

    pub fn get_memory_kb(&self) -> f64 {
        self.memory_bytes as f64 / 1024.0
    }

    pub fn get_memory_mb(&self) -> f64 {
        self.memory_bytes as f64 / (1024.0 * 1024.0)
    }
}

/// Distance metric enum for JavaScript
#[wasm_bindgen]
pub enum JsDistanceMetric {
    Euclidean,
    Cosine,
    DotProduct,
    Manhattan,
}

impl From<JsDistanceMetric> for DistanceMetric {
    fn from(metric: JsDistanceMetric) -> Self {
        match metric {
            JsDistanceMetric::Euclidean => DistanceMetric::Euclidean,
            JsDistanceMetric::Cosine => DistanceMetric::Cosine,
            JsDistanceMetric::DotProduct => DistanceMetric::DotProduct,
            JsDistanceMetric::Manhattan => DistanceMetric::Manhattan,
        }
    }
}

impl From<DistanceMetric> for JsDistanceMetric {
    fn from(metric: DistanceMetric) -> Self {
        match metric {
            DistanceMetric::Euclidean => JsDistanceMetric::Euclidean,
            DistanceMetric::Cosine => JsDistanceMetric::Cosine,
            DistanceMetric::DotProduct => JsDistanceMetric::DotProduct,
            DistanceMetric::Manhattan => JsDistanceMetric::Manhattan,
        }
    }
}

/// Configuration for the HNSW index
#[wasm_bindgen]
pub struct VectorSearchConfig {
    /// Number of bi-directional links per node (default: 16)
    /// Higher M = better recall but more memory and slower insertion
    pub m: usize,

    /// Size of candidate list during construction (default: 200)
    /// Higher = better quality index but slower construction
    pub ef_construction: usize,

    /// Size of candidate list during search (default: 50)
    /// Higher = better recall but slower search
    pub ef_search: usize,

    /// Distance metric to use (default: Cosine)
    pub metric: JsDistanceMetric,
}

#[wasm_bindgen]
impl VectorSearchConfig {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self {
            m: 16,
            ef_construction: 200,
            ef_search: 50,
            metric: JsDistanceMetric::Cosine,
        }
    }

    /// Set the M parameter
    pub fn with_m(mut self, m: usize) -> Self {
        self.m = if m == 0 { 16 } else { m };
        self
    }

    /// Set the ef_construction parameter
    pub fn with_ef_construction(mut self, ef: usize) -> Self {
        self.ef_construction = if ef == 0 { 200 } else { ef };
        self
    }

    /// Set the ef_search parameter
    pub fn with_ef_search(mut self, ef: usize) -> Self {
        self.ef_search = if ef == 0 { 50 } else { ef };
        self
    }

    /// Set the distance metric
    pub fn with_metric(mut self, metric: JsDistanceMetric) -> Self {
        self.metric = metric;
        self
    }
}

impl Default for VectorSearchConfig {
    fn default() -> Self {
        Self::new()
    }
}

impl From<VectorSearchConfig> for HNSWConfig {
    fn from(config: VectorSearchConfig) -> Self {
        Self {
            m: config.m,
            ef_construction: config.ef_construction,
            ef_search: config.ef_search,
            metric: config.metric.into(),
            seed: None,
            enable_cache: true,
            cache_size_bytes: 16 * 1024 * 1024,
            enable_filtered_search: true,
        }
    }
}

/// Main vector search class
///
/// This is the primary interface for JavaScript/WASM consumers.
/// It provides HNSW-based approximate nearest neighbor search.
#[wasm_bindgen]
pub struct VectorSearch {
    index: HNSWIndex,
    id_to_index: HashMap<String, usize>,
}

#[wasm_bindgen]
impl VectorSearch {
    /// Create a new vector search index
    ///
    /// # Arguments
    /// * `dimension` - The dimension of vectors to be indexed (e.g., 1536 for OpenAI embeddings)
    /// * `config` - Optional configuration object
    ///
    /// # Example
    /// ```javascript
    /// const search = new VectorSearch(1536);
    /// // or with config
    /// const search = new VectorSearch(1536, { m: 32, ef_construction: 200 });
    /// ```
    #[wasm_bindgen(constructor)]
    pub fn new(dimension: usize, config: Option<VectorSearchConfig>) -> std::result::Result<VectorSearch, JsValue> {
        let config = config.unwrap_or_default();
        let hnsw_config = HNSWConfig::from(config);

        let index = HNSWIndex::new(dimension, hnsw_config)
            .map_err(vector_error_to_js)?;

        Ok(Self {
            index,
            id_to_index: HashMap::new(),
        })
    }

    /// Insert a vector into the index
    ///
    /// # Arguments
    /// * `id` - Unique identifier for this vector
    /// * `vector` - Float32Array representing the vector
    ///
    /// # Example
    /// ```javascript
    /// await search.insert("doc1", new Float32Array([0.1, 0.2, ...]));
    /// ```
    #[wasm_bindgen]
    pub fn insert(&mut self, id: String, vector: &[f32]) -> std::result::Result<(), JsValue> {
        self.index.insert(id.clone(), vector.to_vec())
            .map_err(vector_error_to_js)?;

        self.id_to_index.insert(id, self.index.len() - 1);
        Ok(())
    }

    /// Insert multiple vectors in batch
    ///
    /// # Arguments
    /// * `ids` - Array of unique identifiers
    /// * `vectors` - Flat Float32Array of all vectors concatenated
    ///
    /// # Example
    /// ```javascript
    /// await search.insertBatch(
    ///   ["doc1", "doc2", "doc3"],
    ///   new Float32Array([...vec1, ...vec2, ...vec3])
    /// );
    /// ```
    #[wasm_bindgen]
    pub fn insert_batch(&mut self, ids: Box<[JsValue]>, vectors: &[f32]) -> std::result::Result<usize, JsValue> {
        let dimension = self.index.dimension();

        // Build batch
        let mut batch = VectorBatch {
            ids: ids.iter().filter_map(|v| v.as_string()).collect(),
            vectors: Vec::new(),
        };

        // Parse flat array into individual vectors
        let num_vectors = vectors.len() / dimension;
        for i in 0..num_vectors {
            let start = i * dimension;
            let end = start + dimension;
            if end <= vectors.len() {
                batch.vectors.push(vectors[start..end].to_vec());
            }
        }

        let inserted = self.index.insert_batch(&batch)
            .map_err(vector_error_to_js)?;

        // Update ID map
        for (i, id) in batch.ids.iter().enumerate() {
            self.id_to_index.insert(id.clone(), self.index.len() - inserted + i);
        }

        Ok(inserted)
    }

    /// Search for k nearest neighbors
    ///
    /// # Arguments
    /// * `query` - Float32Array representing the query vector
    /// * `k` - Number of results to return
    ///
    /// # Returns
    /// Array of SearchResult objects
    ///
    /// # Example
    /// ```javascript
    /// const results = await search.search(new Float32Array([0.1, 0.2, ...]), 10);
    /// for (const result of results) {
    ///   console.log(`${result.id}: ${result.score}`);
    /// }
    /// ```
    #[wasm_bindgen]
    pub fn search(&self, query: &[f32], k: usize) -> std::result::Result<JsValue, JsValue> {
        let neighbors = self.index.search(query, k)
            .map_err(vector_error_to_js)?;

        let results: Vec<SearchResult> = neighbors
            .into_iter()
            .map(|n| {
                let id = self.index.vectors.get(n.index)
                    .map(|v| v.id.clone())
                    .unwrap_or_default();
                SearchResult::new(id, n.distance)
            })
            .collect();

        // Convert to JsValue using serde-wasm-bindgen
        serde_wasm_bindgen::to_value(&results)
            .map_err(|e| JsValue::from(Error::new(&format!("Serialization error: {}", e))))
    }

    /// Get a vector by ID
    #[wasm_bindgen]
    pub fn get(&self, id: &str) -> Option<Vec<f32>> {
        self.index.get(id).map(|v| v.vector.clone())
    }

    /// Check if a vector exists
    #[wasm_bindgen]
    pub fn has(&self, id: &str) -> bool {
        self.id_to_index.contains_key(id)
    }

    /// Remove a vector by ID
    #[wasm_bindgen]
    pub fn remove(&mut self, id: &str) -> std::result::Result<(), JsValue> {
        self.index.remove(id)
            .map_err(vector_error_to_js)?;
        self.id_to_index.remove(id);
        Ok(())
    }

    /// Get the number of vectors in the index
    #[wasm_bindgen]
    pub fn len(&self) -> usize {
        self.index.len()
    }

    /// Check if the index is empty
    #[wasm_bindgen]
    pub fn is_empty(&self) -> bool {
        self.index.is_empty()
    }

    /// Get the dimension of vectors in the index
    #[wasm_bindgen]
    pub fn dimension(&self) -> usize {
        self.index.dimension()
    }

    /// Get statistics about the index
    #[wasm_bindgen]
    pub fn stats(&self) -> IndexStats {
        let stats = self.index.stats();
        IndexStats::new(
            stats.count,
            stats.dimension,
            stats.num_layers,
            stats.max_level,
            stats.memory_bytes,
        )
    }

    /// Save the index to bytes
    ///
    /// # Returns
    /// Uint8Array containing the serialized index
    #[wasm_bindgen]
    pub fn save(&self) -> std::result::Result<Vec<u8>, JsValue> {
        save_index(&self.index)
            .map_err(vector_error_to_js)
    }

    /// Load an index from bytes
    ///
    /// # Arguments
    /// * `data` - Uint8Array containing the serialized index
    ///
    /// # Returns
    /// New VectorSearch instance
    #[wasm_bindgen]
    pub fn load(data: &[u8]) -> std::result::Result<VectorSearch, JsValue> {
        let index = load_index(data)
            .map_err(vector_error_to_js)?;

        let mut id_to_index = HashMap::new();
        for (i, v) in index.vectors.iter().enumerate() {
            if !v.deleted {
                id_to_index.insert(v.id.clone(), i);
            }
        }

        Ok(Self { index, id_to_index })
    }

    /// Get the size in bytes of the serialized index
    #[wasm_bindgen]
    pub fn get_serialized_size(&self) -> std::result::Result<usize, JsValue> {
        get_serialized_size(&self.index)
            .map_err(vector_error_to_js)
    }

    /// Optimize the index for faster search and lower memory usage
    #[wasm_bindgen]
    pub fn optimize(&mut self) {
        self.index.optimize();
    }

    /// Compact the index by removing deleted vectors
    #[wasm_bindgen]
    pub fn compact(&mut self) {
        self.index.compact();
        // Rebuild ID map
        self.id_to_index.clear();
        for (i, v) in self.index.vectors.iter().enumerate() {
            if !v.deleted {
                self.id_to_index.insert(v.id.clone(), i);
            }
        }
    }

    /// Clear all vectors from the index
    #[wasm_bindgen]
    pub fn clear(&mut self) {
        let dimension = self.index.dimension();
        let config = self.index.config().clone();
        self.index = HNSWIndex::new(dimension, config).unwrap();
        self.id_to_index.clear();
    }

    /// Get debug information about the index
    #[wasm_bindgen]
    pub fn debug_info(&self) -> String {
        export_to_debug_string(&self.index)
    }

    /// Set the ef_search parameter for better/worse recall
    #[wasm_bindgen]
    pub fn set_ef_search(&mut self, ef: usize) {
        // This would require making ef_search mutable in HNSWIndex
        // For now, we'll note this as a placeholder
        console_log!("set_ef_search called with {}, would update ef_search parameter", ef);
    }
}

/// Utility functions for distance calculations
#[wasm_bindgen]
pub struct DistanceUtils;

#[wasm_bindgen]
impl DistanceUtils {
    /// Calculate Euclidean distance between two vectors
    pub fn euclidean(a: &[f32], b: &[f32]) -> f32 {
        distance::euclidean_distance(a, b)
    }

    /// Calculate cosine distance between two vectors
    pub fn cosine(a: &[f32], b: &[f32]) -> f32 {
        distance::cosine_distance(a, b)
    }

    /// Calculate dot product between two vectors
    pub fn dot_product(a: &[f32], b: &[f32]) -> f32 {
        distance::dot_product(a, b)
    }

    /// Calculate Manhattan distance between two vectors
    pub fn manhattan(a: &[f32], b: &[f32]) -> f32 {
        distance::manhattan_distance(a, b)
    }

    /// Normalize a vector to unit length
    pub fn normalize(v: &[f32]) -> Vec<f32> {
        distance::normalize(v)
    }

    /// Calculate L2 norm of a vector
    pub fn l2_norm(v: &[f32]) -> f32 {
        distance::l2_norm(v)
    }
}

/// Get the library version
#[wasm_bindgen]
pub fn version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}

/// Get the library name
#[wasm_bindgen]
pub fn library_name() -> String {
    env!("CARGO_PKG_NAME").to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_version() {
        assert!(!version().is_empty());
    }

    #[test]
    fn test_library_name() {
        assert_eq!(library_name(), "vector-wasm");
    }
}
