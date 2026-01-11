// hnsw.rs - HNSW (Hierarchical Navigable Small World) implementation

use crate::distance::{distance, DistanceMetric};
use crate::neighbor::{Candidate, HNSWLayer, Neighbor};
use crate::error::{Result, VectorError};
use std::collections::{BinaryHeap, HashMap, HashSet};

/// HNSW index configuration parameters
#[derive(Debug, Clone)]
pub struct HNSWConfig {
    /// The number of bi-directional links for each node (default: 16)
    pub m: usize,

    /// Size of dynamic candidate list for construction (default: 200)
    pub ef_construction: usize,

    /// Size of dynamic candidate list for search (default: 50)
    pub ef_search: usize,

    /// Distance metric to use (default: Cosine)
    pub metric: DistanceMetric,

    /// Random seed for reproducibility (default: random)
    pub seed: Option<u64>,

    /// Enable query result caching (default: true)
    pub enable_cache: bool,

    /// Maximum cache size in bytes (default: 16MB)
    pub cache_size_bytes: usize,

    /// Enable filtered search optimization (default: true)
    pub enable_filtered_search: bool,
}

impl Default for HNSWConfig {
    fn default() -> Self {
        Self {
            m: 16,
            ef_construction: 200,
            ef_search: 50,
            metric: DistanceMetric::Cosine,
            seed: None,
            enable_cache: true,
            cache_size_bytes: 16 * 1024 * 1024, // 16MB default
            enable_filtered_search: true,
        }
    }
}

/// Preset configurations and utility methods for HNSWConfig
impl HNSWConfig {
    /// Configuration for small datasets (< 10K vectors)
    /// Fast construction, good recall
    pub fn small_fast() -> Self {
        Self {
            m: 12,
            ef_construction: 100,
            ef_search: 32,
            ..Default::default()
        }
    }

    /// Configuration for medium datasets (10K - 100K vectors)
    /// Balanced performance
    pub fn medium_balanced() -> Self {
        Self {
            m: 16,
            ef_construction: 200,
            ef_search: 50,
            ..Default::default()
        }
    }

    /// Configuration for large datasets (> 100K vectors)
    /// Best recall, slower construction
    pub fn large_high_recall() -> Self {
        Self {
            m: 24,
            ef_construction: 400,
            ef_search: 100,
            ..Default::default()
        }
    }

    /// Auto-tune configuration based on dataset size
    pub fn auto_tune(num_vectors: usize) -> Self {
        match num_vectors {
            0..=10_000 => Self::small_fast(),
            10_001..=100_000 => Self::medium_balanced(),
            _ => Self::large_high_recall(),
        }
    }

    /// Get optimal M for a given dataset size
    /// Based on empirical research: M should scale with log(N)
    pub fn optimal_m(num_vectors: usize) -> usize {
        if num_vectors < 1000 {
            return 8;
        }
        // M = 2 * log2(N) roughly, with bounds
        let log_val = (num_vectors as f64).log2().ceil() as usize;
        (2 * log_val).clamp(8, 32)
    }

    /// Get optimal ef_construction for a given M and desired recall
    /// ef_construction should be >= 2 * M for good recall
    pub fn optimal_ef_construction(m: usize, target_recall: f32) -> usize {
        let base = 2 * m;
        if target_recall >= 0.95 {
            base * 4
        } else if target_recall >= 0.90 {
            base * 2
        } else {
            base
        }
    }

    /// Calculate the maximum number of layers based on M
    /// Based on the formula: mL = 1/log(M)
    pub fn max_layer(&self) -> usize {
        if self.m <= 1 {
            return 0;
        }
        // This is a simplified calculation
        let ml = 1.0 / ((self.m as f32).ln());
        // We'll use a reasonable maximum
        std::cmp::min((16.0 / ml) as usize, 32)
    }

    /// Calculate the number of connections for higher layers
    /// Higher layers have fewer connections for efficiency
    pub fn layer_m(&self, layer: usize) -> usize {
        if layer == 0 {
            self.m
        } else {
            std::cmp::max(2, self.m / 2)
        }
    }

    /// Validate the configuration
    pub fn validate(&self) -> Result<()> {
        if self.m == 0 {
            return Err(VectorError::InvalidParameter {
                parameter: "m".to_string(),
                value: self.m.to_string(),
                reason: "M must be at least 1".to_string(),
            });
        }
        if self.ef_construction < self.m {
            return Err(VectorError::InvalidParameter {
                parameter: "ef_construction".to_string(),
                value: self.ef_construction.to_string(),
                reason: "ef_construction must be >= M".to_string(),
            });
        }
        if self.ef_search < 1 {
            return Err(VectorError::InvalidParameter {
                parameter: "ef_search".to_string(),
                value: self.ef_search.to_string(),
                reason: "ef_search must be at least 1".to_string(),
            });
        }
        Ok(())
    }
}

/// A stored vector with its ID and data
#[derive(Debug, Clone)]
pub struct StoredVector {
    /// External identifier for this vector
    pub id: String,

    /// The vector data
    pub vector: Vec<f32>,

    /// Internal index
    pub index: usize,

    /// Whether this vector is marked for deletion
    pub deleted: bool,
}

/// Priority queue entry for search
#[derive(Debug, Clone, Copy, PartialEq)]
struct SearchEntry {
    index: usize,
    distance: f32,
}

impl Eq for SearchEntry {}

impl PartialOrd for SearchEntry {
    fn partial_cmp(&self, other: &Self) -> Option<std::cmp::Ordering> {
        Some(self.cmp(other))
    }
}

impl Ord for SearchEntry {
    fn cmp(&self, other: &Self) -> std::cmp::Ordering {
        // BinaryHeap is max-heap, so we reverse to get min-heap behavior
        other.distance.partial_cmp(&self.distance).unwrap()
    }
}

/// HNSW Index implementation
pub struct HNSWIndex {
    /// Configuration parameters
    config: HNSWConfig,

    /// The vector dimension
    dimension: usize,

    /// All stored vectors
    vectors: Vec<StoredVector>,

    /// Mapping from ID to index
    id_map: HashMap<String, usize>,

    /// The hierarchical graph layers (layer 0 is the bottom, most detailed)
    layers: Vec<HNSWLayer>,

    /// Entry point for search (index in the vectors array)
    entry_point: Option<usize>,

    /// Maximum level that any node has reached
    max_level: usize,

    /// Number of elements currently in the index
    count: usize,
}

impl HNSWIndex {
    /// Create a new HNSW index
    pub fn new(dimension: usize, config: HNSWConfig) -> Result<Self> {
        config.validate()?;

        Ok(Self {
            config,
            dimension,
            vectors: Vec::new(),
            id_map: HashMap::new(),
            layers: Vec::new(),
            entry_point: None,
            max_level: 0,
            count: 0,
        })
    }

    /// Get the number of vectors in the index
    pub fn len(&self) -> usize {
        self.count
    }

    /// Check if the index is empty
    pub fn is_empty(&self) -> bool {
        self.count == 0
    }

    /// Get the dimension of vectors in the index
    pub fn dimension(&self) -> usize {
        self.dimension
    }

    /// Get the configuration
    pub fn config(&self) -> &HNSWConfig {
        &self.config
    }

    /// Add a vector to the index
    pub fn insert(&mut self, id: String, vector: Vec<f32>) -> Result<()> {
        if vector.len() != self.dimension {
            return Err(VectorError::DimensionMismatch {
                expected: self.dimension,
                actual: vector.len(),
            });
        }

        // Check if ID already exists
        if self.id_map.contains_key(&id) {
            return Err(VectorError::AlreadyExists(id));
        }

        // Calculate the level for this node
        let level = self.get_random_level();

        // Ensure we have enough layers
        while self.layers.len() <= level {
            let layer_m = self.config.layer_m(self.layers.len());
            self.layers.push(HNSWLayer::new(layer_m, self.config.ef_construction));
        }

        // Add the vector to storage
        let index = self.vectors.len();
        let stored = StoredVector {
            id: id.clone(),
            vector,
            index,
            deleted: false,
        };
        self.vectors.push(stored);
        self.id_map.insert(id.clone(), index);

        // Add node to each layer up to its level
        for layer_level in 0..=level {
            let layer = &mut self.layers[layer_level];
            layer.add_node();
        }

        // If this is the first node, it becomes the entry point
        if let Some(ep) = self.entry_point {
            // Insert at each layer
            for layer_level in 0..=level {
                let layer_m = self.config.layer_m(layer_level);

                if layer_level == 0 {
                    // At layer 0, we can connect to neighbors
                    let neighbors = self.search_layer(
                        &self.vectors[index].vector,
                        layer_level,
                        self.config.ef_construction,
                    );

                    for neighbor in neighbors {
                        if neighbor.index != index {
                            let dist = distance(
                                &self.vectors[index].vector,
                                &self.vectors[neighbor.index].vector,
                                self.config.metric,
                            );
                            self.layers[layer_level].connect(index, neighbor.index, dist);
                        }
                    }
                } else if layer_level <= self.max_level {
                    // At higher layers, find neighbors and connect
                    let candidates = self.search_layer(
                        &self.vectors[index].vector,
                        layer_level,
                        1, // We only need one candidate at higher layers
                    );

                    if let Some(candidate) = candidates.first() {
                        let dist = distance(
                            &self.vectors[index].vector,
                            &self.vectors[candidate.index].vector,
                            self.config.metric,
                        );
                        self.layers[layer_level].connect(index, candidate.index, dist);
                    }
                }
            }
        } else {
            // First node becomes entry point
            self.entry_point = Some(index);
        }

        // Update max_level and entry_point if needed
        if level > self.max_level {
            self.max_level = level;
            self.entry_point = Some(index);
        }

        self.count += 1;
        Ok(())
    }

    /// Search the index for k nearest neighbors
    pub fn search(&self, query: &[f32], k: usize) -> Result<Vec<Neighbor>> {
        if query.len() != self.dimension {
            return Err(VectorError::DimensionMismatch {
                expected: self.dimension,
                actual: query.len(),
            });
        }

        if self.is_empty() {
            return Err(VectorError::EmptyIndex);
        }

        if k > self.count {
            return Err(VectorError::InvalidK {
                requested: k,
                available: self.count,
            });
        }

        // Start from the top layer and work down
        let entry_point = self.entry_point.ok_or(VectorError::EmptyIndex)?;

        // Search at top layer
        let mut closest = entry_point;
        for layer_level in (1..self.layers.len()).rev() {
            if let Some(result) = self.search_layer_single(query, layer_level, closest) {
                closest = result;
            }
        }

        // At layer 0, search with ef_search
        let ef = std::cmp::max(k, self.config.ef_search);
        let mut results = self.search_layer(query, 0, ef);

        // Filter out deleted vectors and limit to k
        results.retain(|n| !self.vectors[n.index].deleted);
        results.truncate(k);

        Ok(results)
    }

    /// Search a single layer for the closest point to the query
    /// Returns the index of the closest point
    fn search_layer_single(
        &self,
        query: &[f32],
        layer_level: usize,
        entry_point: usize,
    ) -> Option<usize> {
        if layer_level >= self.layers.len() {
            return Some(entry_point);
        }

        let layer = &self.layers[layer_level];
        if layer.is_empty() {
            return Some(entry_point);
        }

        let mut closest = entry_point;
        let mut closest_dist = distance(
            query,
            &self.vectors[closest].vector,
            self.config.metric,
        );

        let mut visited = HashSet::new();
        visited.insert(closest);

        let mut candidates = BinaryHeap::new();
        candidates.push(SearchEntry {
            index: closest,
            distance: closest_dist,
        });

        while let Some(entry) = candidates.pop() {
            if entry.index >= self.vectors.len() {
                continue;
            }

            if let Some(neighbors) = layer.get_neighbors(entry.index) {
                for neighbor in neighbors {
                    if visited.contains(&neighbor.index) {
                        continue;
                    }
                    visited.insert(neighbor.index);

                    let dist = distance(
                        query,
                        &self.vectors[neighbor.index].vector,
                        self.config.metric,
                    );

                    if self.config.metric.is_distance_metric() {
                        if dist < closest_dist {
                            closest = neighbor.index;
                            closest_dist = dist;
                            candidates.push(SearchEntry {
                                index: neighbor.index,
                                distance: dist,
                            });
                        }
                    } else {
                        if dist > closest_dist {
                            closest = neighbor.index;
                            closest_dist = dist;
                            candidates.push(SearchEntry {
                                index: neighbor.index,
                                distance: dist,
                            });
                        }
                    }
                }
            }
        }

        Some(closest)
    }

    /// Search a layer and return the top ef candidates
    fn search_layer(&self, query: &[f32], layer_level: usize, ef: usize) -> Vec<Neighbor> {
        if self.layers.is_empty() || layer_level >= self.layers.len() {
            return Vec::new();
        }

        let entry_point = match self.entry_point {
            Some(ep) => ep,
            None => return Vec::new(),
        };

        let layer = &self.layers[layer_level];

        let mut closest = entry_point;
        let mut closest_dist = distance(
            query,
            &self.vectors[closest].vector,
            self.config.metric,
        );

        let mut visited = HashSet::new();
        visited.insert(closest);

        let mut candidates = BinaryHeap::new();
        candidates.push(SearchEntry {
            index: closest,
            distance: closest_dist,
        });

        let mut results = Vec::new();

        while let Some(entry) = candidates.pop() {
            if results.len() >= ef {
                let worst_dist = if self.config.metric.is_distance_metric() {
                    results.last().map(|n| n.distance).unwrap_or(f32::INFINITY)
                } else {
                    results.last().map(|n| n.distance).unwrap_or(f32::NEG_INFINITY)
                };

                if self.config.metric.is_distance_metric() {
                    if entry.distance > worst_dist {
                        break;
                    }
                } else {
                    if entry.distance < worst_dist {
                        break;
                    }
                }
            }

            if entry.index >= self.vectors.len() {
                continue;
            }

            results.push(Neighbor::new(entry.index, entry.distance));

            if let Some(neighbors) = layer.get_neighbors(entry.index) {
                for neighbor in neighbors {
                    if visited.contains(&neighbor.index) {
                        continue;
                    }
                    visited.insert(neighbor.index);

                    let dist = distance(
                        query,
                        &self.vectors[neighbor.index].vector,
                        self.config.metric,
                    );

                    candidates.push(SearchEntry {
                        index: neighbor.index,
                        distance: dist,
                    });
                }
            }
        }

        // Sort results
        if self.config.metric.is_distance_metric() {
            results.sort_by(|a, b| a.distance.partial_cmp(&b.distance).unwrap());
        } else {
            results.sort_by(|a, b| b.distance.partial_cmp(&a.distance).unwrap());
        }

        results.truncate(ef);
        results
    }

    /// Get a vector by ID
    pub fn get(&self, id: &str) -> Option<&StoredVector> {
        let index = self.id_map.get(id)?;
        if *index < self.vectors.len() && !self.vectors[*index].deleted {
            Some(&self.vectors[*index])
        } else {
            None
        }
    }

    /// Remove a vector by ID (marks as deleted)
    pub fn remove(&mut self, id: &str) -> Result<()> {
        let index = *self
            .id_map
            .get(id)
            .ok_or_else(|| VectorError::NotFound(id.to_string()))?;

        if index >= self.vectors.len() {
            return Err(VectorError::NotFound(id.to_string()));
        }

        // Mark as deleted
        self.vectors[index].deleted = true;

        // Mark in all layers
        for layer in &mut self.layers {
            layer.mark_deleted(index);
        }

        self.count -= 1;
        self.id_map.remove(id);

        Ok(())
    }

    /// Calculate the random level for a new node
    /// Uses the inverse distribution function
    fn get_random_level(&self) -> usize {
        use getrandom::getrandom;

        let mut bytes = [0u8; 8];
        let _ = getrandom(&mut bytes);

        // Use the first 64 bits as a random value
        let mut rand_val = u64::from_le_bytes(bytes);

        // Normalize to [0, 1)
        let rand_norm = (rand_val as f64) / (u64::MAX as f64);

        // Level = floor(-ln(uniform(0,1)) * mL)
        let ml = 1.0 / ((self.config.m as f32).ln());
        let level = (-rand_norm.ln() * ml as f64).floor() as usize;

        std::cmp::min(level, self.config.max_layer())
    }

    /// Get statistics about the index
    pub fn stats(&self) -> HNSWStats {
        let mut edge_counts = Vec::new();
        for layer in &self.layers {
            edge_counts.push(layer.edge_count());
        }

        HNSWStats {
            count: self.count,
            dimension: self.dimension,
            num_layers: self.layers.len(),
            max_level: self.max_level,
            edge_counts,
            memory_bytes: std::mem::size_of_val(self)
                + self.vectors.capacity() * std::mem::size_of::<StoredVector>()
                + self.id_map.capacity() * std::mem::size_of::<(String, usize)>(),
        }
    }
}

/// Statistics about the HNSW index
#[derive(Debug, Clone)]
pub struct HNSWStats {
    /// Number of vectors in the index
    pub count: usize,

    /// Vector dimension
    pub dimension: usize,

    /// Number of layers
    pub num_layers: usize,

    /// Maximum level reached
    pub max_level: usize,

    /// Number of edges in each layer
    pub edge_counts: Vec<usize>,

    /// Approximate memory usage in bytes
    pub memory_bytes: usize,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_config_defaults() {
        let config = HNSWConfig::default();
        assert_eq!(config.m, 16);
        assert_eq!(config.ef_construction, 200);
        assert_eq!(config.ef_search, 50);
    }

    #[test]
    fn test_config_validation() {
        let config = HNSWConfig {
            m: 0,
            ..Default::default()
        };
        assert!(config.validate().is_err());

        let config = HNSWConfig {
            m: 16,
            ef_construction: 10, // Less than M
            ..Default::default()
        };
        assert!(config.validate().is_err());
    }

    #[test]
    fn test_index_creation() {
        let index = HNSWIndex::new(3, HNSWConfig::default()).unwrap();
        assert_eq!(index.len(), 0);
        assert!(index.is_empty());
        assert_eq!(index.dimension(), 3);
    }

    #[test]
    fn test_insert_and_search() {
        let mut index = HNSWIndex::new(2, HNSWConfig::default()).unwrap();

        // Insert some vectors
        index.insert("a".to_string(), vec![1.0, 0.0]).unwrap();
        index.insert("b".to_string(), vec![0.0, 1.0]).unwrap();
        index.insert("c".to_string(), vec![1.0, 1.0]).unwrap();

        assert_eq!(index.len(), 3);

        // Search for nearest neighbor to [1.0, 0.0]
        let results = index.search(&[1.0, 0.0], 2).unwrap();
        assert_eq!(results.len(), 2);
        // First result should be "a" (exact match)
        assert_eq!(index.vectors[results[0].index].id, "a");
    }

    #[test]
    fn test_dimension_mismatch() {
        let mut index = HNSWIndex::new(3, HNSWConfig::default()).unwrap();
        let result = index.insert("a".to_string(), vec![1.0, 0.0]);
        assert!(matches!(result, Err(VectorError::DimensionMismatch { .. })));
    }

    #[test]
    fn test_empty_search() {
        let index = HNSWIndex::new(3, HNSWConfig::default()).unwrap();
        let result = index.search(&[1.0, 0.0, 0.0], 1);
        assert!(matches!(result, Err(VectorError::EmptyIndex)));
    }
}
