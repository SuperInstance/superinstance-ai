// batching.rs - Bulk insert operations for HNSW index

use crate::hnsw::{HNSWConfig, HNSWIndex};
use crate::error::{Result, VectorError};
use std::collections::HashMap;

/// A batch of vectors to be inserted
#[derive(Debug, Clone)]
pub struct VectorBatch {
    /// The vector IDs
    pub ids: Vec<String>,

    /// The vector data
    pub vectors: Vec<Vec<f32>>,
}

impl VectorBatch {
    /// Create a new batch from parallel vectors
    pub fn new(ids: Vec<String>, vectors: Vec<Vec<f32>>) -> Self {
        Self { ids, vectors }
    }

    /// Get the number of vectors in the batch
    pub fn len(&self) -> usize {
        self.ids.len()
    }

    /// Check if the batch is empty
    pub fn is_empty(&self) -> bool {
        self.ids.is_empty()
    }

    /// Validate the batch
    pub fn validate(&self, dimension: usize) -> Result<()> {
        if self.ids.len() != self.vectors.len() {
            return Err(VectorError::InvalidParameter {
                parameter: "batch".to_string(),
                value: format!("{} ids, {} vectors", self.ids.len(), self.vectors.len()),
                reason: "Number of IDs must match number of vectors".to_string(),
            });
        }

        // Check for duplicate IDs
        let mut seen = std::collections::HashSet::new();
        for id in &self.ids {
            if !seen.insert(id) {
                return Err(VectorError::AlreadyExists(id.clone()));
            }
        }

        // Check vector dimensions
        for (i, vec) in self.vectors.iter().enumerate() {
            if vec.len() != dimension {
                return Err(VectorError::DimensionMismatch {
                    expected: dimension,
                    actual: vec.len(),
                });
            }
        }

        Ok(())
    }

    /// Split the batch into smaller chunks
    pub fn chunk(self, chunk_size: usize) -> Vec<VectorBatch> {
        if self.is_empty() || chunk_size == 0 {
            return vec![self];
        }

        let mut result = Vec::new();
        let chunks = (self.len() + chunk_size - 1) / chunk_size;

        for i in 0..chunks {
            let start = i * chunk_size;
            let end = std::cmp::min(start + chunk_size, self.len());

            result.push(VectorBatch {
                ids: self.ids[start..end].to_vec(),
                vectors: self.vectors[start..end].to_vec(),
            });
        }

        result
    }
}

/// Progress callback for batch operations
pub type ProgressCallback = Box<dyn Fn(usize, usize) + Send + Sync>;

/// Options for batch insertion
#[derive(Debug, Clone)]
pub struct BatchOptions {
    /// Whether to validate the batch before insertion
    pub validate: bool,

    /// Whether to optimize the index after insertion
    pub optimize_after: bool,

    /// Progress callback (current, total)
    pub progress: Option<ProgressCallback>,

    /// Chunk size for parallel processing
    pub chunk_size: usize,
}

impl Default for BatchOptions {
    fn default() -> Self {
        Self {
            validate: true,
            optimize_after: false,
            progress: None,
            chunk_size: 100,
        }
    }
}

impl BatchOptions {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn with_validation(mut self, validate: bool) -> Self {
        self.validate = validate;
        self
    }

    pub fn with_optimization(mut self, optimize: bool) -> Self {
        self.optimize_after = optimize;
        self
    }

    pub fn with_progress<F>(mut self, callback: F) -> Self
    where
        F: Fn(usize, usize) + 'static + Send + Sync,
    {
        self.progress = Some(Box::new(callback));
        self
    }

    pub fn with_chunk_size(mut self, size: usize) -> Self {
        self.chunk_size = if size == 0 { 100 } else { size };
        self
    }
}

/// Extension trait for batch operations on HNSWIndex
pub trait HNSWBatchOps {
    /// Insert a batch of vectors
    fn insert_batch(&mut self, batch: &VectorBatch) -> Result<usize>;

    /// Insert a batch of vectors with options
    fn insert_batch_with_options(&mut self, batch: &VectorBatch, options: &BatchOptions) -> Result<usize>;

    /// Bulk insert multiple batches
    fn insert_batches(&mut self, batches: &[VectorBatch]) -> Result<usize>;

    /// Build an index from a batch of vectors (replaces existing index)
    fn build_from_batch(&mut self, batch: &VectorBatch, config: HNSWConfig) -> Result<()>;
}

impl HNSWBatchOps for HNSWIndex {
    /// Insert a batch of vectors
    fn insert_batch(&mut self, batch: &VectorBatch) -> Result<usize> {
        self.insert_batch_with_options(batch, &BatchOptions::default())
    }

    /// Insert a batch with options
    fn insert_batch_with_options(&mut self, batch: &VectorBatch, options: &BatchOptions) -> Result<usize> {
        // Validate if requested
        if options.validate {
            batch.validate(self.dimension())?;
        }

        let mut inserted = 0;
        let total = batch.len();

        for i in 0..total {
            let id = &batch.ids[i];
            let vector = &batch.vectors[i];

            match self.insert(id.clone(), vector.clone()) {
                Ok(()) => {
                    inserted += 1;
                }
                Err(e) => {
                    // Continue on error but track it
                    // Could collect errors instead
                    if let VectorError::AlreadyExists(_) = e {
                        // Skip duplicates
                        continue;
                    } else {
                        return Err(e);
                    }
                }
            }

            // Report progress
            if let Some(ref callback) = options.progress {
                callback(i + 1, total);
            }
        }

        // Optimize after if requested
        if options.optimize_after && inserted > 0 {
            self.optimize();
        }

        Ok(inserted)
    }

    /// Insert multiple batches
    fn insert_batches(&mut self, batches: &[VectorBatch]) -> Result<usize> {
        let mut total_inserted = 0;

        for batch in batches {
            total_inserted += self.insert_batch(batch)?;
        }

        Ok(total_inserted)
    }

    /// Build index from a batch (clears existing)
    fn build_from_batch(&mut self, batch: &VectorBatch, config: HNSWConfig) -> Result<()> {
        // Validate the batch
        batch.validate(batch.vectors.first().map_or(0, |v| v.len()))?;

        // Clear the existing index
        let dimension = self.dimension;

        // Create a new index with the same dimension but new config
        let mut new_index = HNSWIndex::new(dimension, config)?;

        // Insert all vectors
        for (id, vector) in batch.ids.iter().zip(batch.vectors.iter()) {
            new_index.insert(id.clone(), vector.clone())?;
        }

        // Replace self's content with the new index
        // This is a bit hacky but works for the use case
        self.config = new_index.config;
        self.vectors = new_index.vectors;
        self.id_map = new_index.id_map;
        self.layers = new_index.layers;
        self.entry_point = new_index.entry_point;
        self.max_level = new_index.max_level;
        self.count = new_index.count;

        Ok(())
    }
}

impl HNSWIndex {
    /// Optimize the index for faster search
    ///
    /// This currently shrinks memory usage and could be extended
    /// with more optimization techniques like:
    /// - Pruning redundant edges
    /// - Rebalancing layers
    /// - Compact deleted nodes
    pub fn optimize(&mut self) {
        // Shrink all layers
        for layer in &mut self.layers {
            layer.shrink();
        }

        // Shrink vectors
        self.vectors.shrink_to_fit();

        // Shrink ID map
        self.id_map.shrink_to_fit();

        // Clean up deleted nodes periodically
        if self.vectors.len() > self.count * 2 {
            self.compact();
        }
    }

    /// Compact the index by removing deleted vectors
    pub fn compact(&mut self) {
        if self.vectors.iter().all(|v| !v.deleted) {
            return; // Nothing to compact
        }

        // Build new index without deleted vectors
        let active_vectors: Vec<_> = self
            .vectors
            .iter()
            .filter(|v| !v.deleted)
            .map(|v| (v.id.clone(), v.vector.clone()))
            .collect();

        let config = self.config.clone();
        let dimension = self.dimension;

        // Create new index
        let mut new_index = HNSWIndex::new(dimension, config).unwrap();

        // Insert active vectors
        for (id, vector) in &active_vectors {
            let _ = new_index.insert(id.clone(), vector.clone());
        }

        // Replace self
        *self = new_index;
    }

    /// Get the memory usage statistics
    pub fn memory_usage(&self) -> MemoryStats {
        let vectors_bytes = self.vectors.len() * std::mem::size_of::<crate::hnsw::StoredVector>();
        let vectors_data_bytes: usize = self
            .vectors
            .iter()
            .map(|v| v.vector.len() * std::mem::size_of::<f32>())
            .sum();

        let id_map_bytes = self.id_map.len()
            * (std::mem::size_of::<String>() + std::mem::size_of::<usize>());

        let mut layers_bytes = 0;
        for layer in &self.layers {
            layers_bytes += layer.neighbors.len() * std::mem::size_of::<Vec<crate::neighbor::Neighbor>>();
            for neighbors in &layer.neighbors {
                layers_bytes += neighbors.len() * std::mem::size_of::<crate::neighbor::Neighbor>();
            }
        }

        MemoryStats {
            vectors_bytes,
            vectors_data_bytes,
            id_map_bytes,
            layers_bytes,
            total_bytes: vectors_bytes + vectors_data_bytes + id_map_bytes + layers_bytes,
            vector_count: self.len(),
            average_vector_bytes: if self.len() > 0 {
                (vectors_bytes + vectors_data_bytes) / self.len()
            } else {
                0
            },
        }
    }
}

/// Memory usage statistics
#[derive(Debug, Clone)]
pub struct MemoryStats {
    /// Bytes used by vector structs
    pub vectors_bytes: usize,

    /// Bytes used by vector data (float arrays)
    pub vectors_data_bytes: usize,

    /// Bytes used by ID map
    pub id_map_bytes: usize,

    /// Bytes used by graph layers
    pub layers_bytes: usize,

    /// Total memory usage
    pub total_bytes: usize,

    /// Number of vectors
    pub vector_count: usize,

    /// Average bytes per vector
    pub average_vector_bytes: usize,
}

/// Builder for creating batches from various sources
pub struct BatchBuilder {
    ids: Vec<String>,
    vectors: Vec<Vec<f32>>,
}

impl BatchBuilder {
    /// Create a new empty batch builder
    pub fn new() -> Self {
        Self {
            ids: Vec::new(),
            vectors: Vec::new(),
        }
    }

    /// Add a vector to the batch
    pub fn add(&mut self, id: String, vector: Vec<f32>) -> Result<&mut Self> {
        // Check dimension consistency
        if let Some(first_vec) = self.vectors.first() {
            if vector.len() != first_vec.len() {
                return Err(VectorError::DimensionMismatch {
                    expected: first_vec.len(),
                    actual: vector.len(),
                });
            }
        }

        self.ids.push(id);
        self.vectors.push(vector);
        Ok(self)
    }

    /// Build the batch
    pub fn build(self) -> VectorBatch {
        VectorBatch {
            ids: self.ids,
            vectors: self.vectors,
        }
    }

    /// Get the current size
    pub fn len(&self) -> usize {
        self.ids.len()
    }

    /// Check if empty
    pub fn is_empty(&self) -> bool {
        self.ids.is_empty()
    }
}

impl Default for BatchBuilder {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::hnsw::HNSWConfig;

    #[test]
    fn test_batch_builder() {
        let mut builder = BatchBuilder::new();
        builder.add("a".to_string(), vec![1.0, 0.0]).unwrap();
        builder.add("b".to_string(), vec![0.0, 1.0]).unwrap();

        let batch = builder.build();
        assert_eq!(batch.len(), 2);
    }

    #[test]
    fn test_batch_validation() {
        let batch = VectorBatch {
            ids: vec!["a".to_string(), "b".to_string()],
            vectors: vec![vec![1.0, 0.0], vec![0.0, 1.0, 0.0]], // Mismatched dimensions
        };

        let result = batch.validate(2);
        assert!(matches!(result, Err(VectorError::DimensionMismatch { .. })));
    }

    #[test]
    fn test_batch_insert() {
        let mut index = HNSWIndex::new(2, HNSWConfig::default()).unwrap();

        let batch = VectorBatch {
            ids: vec!["a".to_string(), "b".to_string(), "c".to_string()],
            vectors: vec![
                vec![1.0, 0.0],
                vec![0.0, 1.0],
                vec![1.0, 1.0],
            ],
        };

        let inserted = index.insert_batch(&batch).unwrap();
        assert_eq!(inserted, 3);
        assert_eq!(index.len(), 3);
    }

    #[test]
    fn test_batch_chunk() {
        let mut ids = Vec::new();
        let mut vectors = Vec::new();

        for i in 0..10 {
            ids.push(format!("id_{}", i));
            vectors.push(vec![i as f32, 0.0]);
        }

        let batch = VectorBatch { ids, vectors };
        let chunks = batch.clone().chunk(3);

        assert_eq!(chunks.len(), 4); // 10 / 3 = 4 chunks
        assert_eq!(chunks[0].len(), 3);
        assert_eq!(chunks[3].len(), 1); // Last chunk has 1
    }

    #[test]
    fn test_build_from_batch() {
        let mut index = HNSWIndex::new(2, HNSWConfig::default()).unwrap();

        let batch = VectorBatch {
            ids: vec!["a".to_string(), "b".to_string()],
            vectors: vec![vec![1.0, 0.0], vec![0.0, 1.0]],
        };

        index.build_from_batch(&batch, HNSWConfig::default()).unwrap();
        assert_eq!(index.len(), 2);
    }

    #[test]
    fn test_memory_stats() {
        let mut index = HNSWIndex::new(2, HNSWConfig::default()).unwrap();
        index.insert("a".to_string(), vec![1.0, 0.0]).unwrap();

        let stats = index.memory_usage();
        assert!(stats.total_bytes > 0);
        assert_eq!(stats.vector_count, 1);
    }
}
