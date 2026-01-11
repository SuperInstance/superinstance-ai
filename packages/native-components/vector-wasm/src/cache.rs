// cache.rs - Query result caching and vector quantization for HNSW
//
// This module implements:
// - LRU cache for query results
// - Product Quantization (PQ) for memory-efficient storage
// - Filtered search optimization

use std::collections::HashMap;
use std::hash::{Hash, Hasher};
use std::collections::hash_map::DefaultHasher;

/// Helper to hash a slice of f32
fn hash_f32_slice<H: Hasher>(slice: &[f32], state: &mut H) {
    // Convert to bytes for hashing
    unsafe {
        let bytes: &[u8] = std::slice::from_raw_parts(
            slice.as_ptr() as *const u8,
            slice.len() * std::mem::size_of::<f32>(),
        );
        bytes.hash(state);
    }
}

/// LRU cache entry for query results
#[derive(Debug, Clone)]
struct CacheEntry {
    /// The cached results (indices and distances)
    results: Vec<(usize, f32)>,

    /// Timestamp for LRU eviction
    timestamp: u64,

    /// Query hash
    query_hash: u64,

    /// Cache key parameters
    k: usize,
}

impl CacheEntry {
    fn new(results: Vec<(usize, f32)>, query_hash: u64, k: usize) -> Self {
        Self {
            results,
            timestamp: std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap_or_default()
                .as_secs(),
            query_hash,
            k,
        }
    }

    fn size_bytes(&self) -> usize {
        std::mem::size_of::<Self>()
            + self.results.len() * std::mem::size_of::<(usize, f32)>()
            + self.results.capacity() * std::mem::size_of::<(usize, f32)>()
    }
}

/// Query result cache with LRU eviction
#[derive(Debug)]
pub struct QueryCache {
    /// Cache storage
    entries: HashMap<u64, CacheEntry>,

    /// LRU tracking: access order
    access_order: Vec<u64>,

    /// Maximum cache size in bytes
    max_bytes: usize,

    /// Current cache size in bytes
    current_bytes: usize,

    /// Cache statistics
    stats: CacheStats,
}

#[derive(Debug, Clone, Default)]
pub struct CacheStats {
    pub hits: usize,
    pub misses: usize,
    pub evictions: usize,
    pub total_queries: usize,
}

impl CacheStats {
    pub fn hit_rate(&self) -> f64 {
        if self.total_queries == 0 {
            return 0.0;
        }
        self.hits as f64 / self.total_queries as f64
    }
}

impl QueryCache {
    /// Create a new cache with the given maximum size in bytes
    pub fn new(max_bytes: usize) -> Self {
        Self {
            entries: HashMap::new(),
            access_order: Vec::new(),
            max_bytes,
            current_bytes: 0,
            stats: CacheStats::default(),
        }
    }

    /// Create a cache with a default size of 16MB
    pub fn default() -> Self {
        Self::new(16 * 1024 * 1024)
    }

    /// Compute a hash key for a query
    pub fn hash_query(query: &[f32], k: usize) -> u64 {
        let mut hasher = DefaultHasher::new();
        hash_f32_slice(query, &mut hasher);
        k.hash(&mut hasher);
        hasher.finish()
    }

    /// Get cached results for a query
    pub fn get(&mut self, query: &[f32], k: usize) -> Option<&[(usize, f32)]> {
        let key = Self::hash_query(query, k);

        self.stats.total_queries += 1;

        if let Some(entry) = self.entries.get_mut(&key) {
            // Update timestamp and access order for LRU
            entry.timestamp = std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap_or_default()
                .as_secs();

            // Update access order
            if let Some(pos) = self.access_order.iter().position(|&x| x == key) {
                self.access_order.remove(pos);
            }
            self.access_order.push(key);

            self.stats.hits += 1;
            Some(&entry.results)
        } else {
            self.stats.misses += 1;
            None
        }
    }

    /// Insert results into the cache
    pub fn insert(&mut self, query: &[f32], k: usize, results: Vec<(usize, f32)>) {
        let key = Self::hash_query(query, k);
        let entry = CacheEntry::new(results.clone(), key, k);
        let entry_size = entry.size_bytes();

        // Remove old entry if exists
        if let Some(old_entry) = self.entries.remove(&key) {
            self.current_bytes -= old_entry.size_bytes();
            if let Some(pos) = self.access_order.iter().position(|&x| x == key) {
                self.access_order.remove(pos);
            }
        }

        // Evict entries if necessary
        while self.current_bytes + entry_size > self.max_bytes && !self.access_order.is_empty() {
            let lru_key = self.access_order.remove(0);
            if let Some(old_entry) = self.entries.remove(&lru_key) {
                self.current_bytes -= old_entry.size_bytes();
                self.stats.evictions += 1;
            }
        }

        // Insert new entry
        self.current_bytes += entry_size;
        self.entries.insert(key, entry);
        self.access_order.push(key);
    }

    /// Clear the cache
    pub fn clear(&mut self) {
        self.entries.clear();
        self.access_order.clear();
        self.current_bytes = 0;
        self.stats = CacheStats::default();
    }

    /// Get cache statistics
    pub fn stats(&self) -> &CacheStats {
        &self.stats
    }

    /// Get the number of entries in the cache
    pub fn len(&self) -> usize {
        self.entries.len()
    }

    /// Check if the cache is empty
    pub fn is_empty(&self) -> bool {
        self.entries.is_empty()
    }

    /// Get the current size in bytes
    pub fn size_bytes(&self) -> usize {
        self.current_bytes
    }
}

/// Product Quantization (PQ) for vector compression
///
/// PQ divides a vector into subvectors and quantizes each subvector
/// using a small codebook. This provides significant memory savings
/// with acceptable accuracy loss.
#[derive(Debug)]
pub struct ProductQuantizer {
    /// Number of subvectors (M)
    pub num_subvectors: usize,

    /// Number of centroids per subvector (usually 256)
    pub num_centroids: usize,

    /// Dimension of each subvector
    pub subvector_dim: usize,

    /// Codebooks: one per subvector
    /// codebooks[m][c] = centroid c for subvector m
    pub codebooks: Vec<Vec<Vec<f32>>>,

    /// Original vector dimension
    pub dimension: usize,
}

impl ProductQuantizer {
    /// Create a new PQ quantizer
    ///
    /// # Arguments
    /// * `dimension` - Original vector dimension
    /// * `num_subvectors` - Number of subvectors (M)
    /// * `num_centroids` - Number of centroids per subvector (typically 256)
    pub fn new(dimension: usize, num_subvectors: usize, num_centroids: usize) -> Self {
        let subvector_dim = dimension / num_subvectors;
        assert_eq!(
            dimension % num_subvectors,
            0,
            "Dimension must be divisible by num_subvectors"
        );

        // Initialize with random codebooks
        let codebooks = (0..num_subvectors)
            .map(|_| {
                (0..num_centroids)
                    .map(|_| vec![0.0; subvector_dim])
                    .collect()
            })
            .collect();

        Self {
            num_subvectors,
            num_centroids,
            subvector_dim,
            codebooks,
            dimension,
        }
    }

    /// Train the quantizer on a set of vectors
    ///
    /// This uses a simple k-means variant for each subvector.
    /// For production, consider using a more sophisticated implementation.
    pub fn train(&mut self, vectors: &[Vec<f32>], iterations: usize) {
        if vectors.is_empty() {
            return;
        }

        // Train each subvector independently
        for m in 0..self.num_subvectors {
            let offset = m * self.subvector_dim;
            let end = offset + self.subvector_dim;

            // Extract subvectors from all training vectors
            let mut subvectors: Vec<Vec<f32>> = vectors
                .iter()
                .map(|v| v[offset..end].to_vec())
                .collect();

            // Initialize centroids using k-means++ style
            self.initialize_centroids(&mut subvectors, m);

            // Run k-means
            for _ in 0..iterations {
                let mut assignments: Vec<usize> = Vec::with_capacity(subvectors.len());
                let mut new_centroids: Vec<Vec<f32>> = vec![vec![0.0; self.subvector_dim]; self.num_centroids];
                let mut counts: Vec<usize> = vec![0; self.num_centroids];

                // Assign each subvector to nearest centroid
                for subvec in &subvectors {
                    let (best_centroid, _) = self.find_nearest_centroid(subvec, m);
                    assignments.push(best_centroid);
                    for (i, &val) in subvec.iter().enumerate() {
                        new_centroids[best_centroid][i] += val;
                    }
                    counts[best_centroid] += 1;
                }

                // Update centroids
                for c in 0..self.num_centroids {
                    if counts[c] > 0 {
                        for i in 0..self.subvector_dim {
                            new_centroids[c][i] /= counts[c] as f32;
                        }
                    }
                }

                self.codebooks[m] = new_centroids;
            }
        }
    }

    /// Initialize centroids for a subvector
    fn initialize_centroids(&mut self, subvectors: &mut [Vec<f32>], m: usize) {
        // Simple random initialization
        for c in 0..self.num_centroids {
            if !subvectors.is_empty() {
                let idx = (c * subvectors.len() / self.num_centroids) % subvectors.len();
                self.codebooks[m][c] = subvectors[idx].clone();
            }
        }
    }

    /// Find the nearest centroid for a subvector
    fn find_nearest_centroid(&self, subvec: &[f32], m: usize) -> (usize, f32) {
        let mut best_idx = 0;
        let mut best_dist = f32::MAX;

        for (c, centroid) in self.codebooks[m].iter().enumerate() {
            let dist = euclidean_distance_squared(subvec, centroid);
            if dist < best_dist {
                best_dist = dist;
                best_idx = c;
            }
        }

        (best_idx, best_dist)
    }

    /// Encode a vector into PQ codes
    pub fn encode(&self, vector: &[f32]) -> Vec<u8> {
        let mut codes = Vec::with_capacity(self.num_subvectors);

        for m in 0..self.num_subvectors {
            let offset = m * self.subvector_dim;
            let end = offset + self.subvector_dim;
            let subvec = &vector[offset..end];
            let (best_centroid, _) = self.find_nearest_centroid(subvec, m);
            codes.push(best_centroid as u8);
        }

        codes
    }

    /// Decode PQ codes back to approximate vector
    pub fn decode(&self, codes: &[u8]) -> Vec<f32> {
        let mut vector = Vec::with_capacity(self.dimension);

        for m in 0..self.num_subvectors {
            let centroid_idx = codes[m] as usize;
            vector.extend_from_slice(&self.codebooks[m][centroid_idx]);
        }

        vector
    }

    /// Calculate the memory savings ratio
    pub fn compression_ratio(&self) -> f64 {
        let original_size = self.dimension * std::mem::size_of::<f32>();
        let compressed_size = self.num_subvectors * std::mem::size_of::<u8>();
        original_size as f64 / compressed_size as f64
    }
}

/// Squared Euclidean distance (faster than Euclidean for comparisons)
#[inline]
fn euclidean_distance_squared(a: &[f32], b: &[f32]) -> f32 {
    a.iter()
        .zip(b.iter())
        .map(|(x, y)| (x - y) * (x - y))
        .sum()
}

/// Filtered search optimization
///
/// When searching with metadata filters, we can optimize by:
/// 1. Pre-computing filter-aware nearest neighbors
/// 2. Using skip lists for filtered traversal
/// 3. Materializing common filter combinations
pub struct FilteredSearch {
    /// Pre-computed filter buckets
    filter_buckets: HashMap<String, Vec<usize>>,

    /// Vector to bucket mapping
    vector_to_bucket: HashMap<usize, String>,
}

impl FilteredSearch {
    /// Create a new filtered search optimizer
    pub fn new() -> Self {
        Self {
            filter_buckets: HashMap::new(),
            vector_to_bucket: HashMap::new(),
        }
    }

    /// Add a vector to a filter bucket
    pub fn add_to_bucket(&mut self, vector_index: usize, bucket_id: String) {
        self.filter_buckets
            .entry(bucket_id.clone())
            .or_insert_with(Vec::new)
            .push(vector_index);
        self.vector_to_bucket.insert(vector_index, bucket_id);
    }

    /// Get all vectors in a bucket
    pub fn get_bucket(&self, bucket_id: &str) -> Option<&[usize]> {
        self.filter_buckets.get(bucket_id).map(|v| v.as_slice())
    }

    /// Filter search results by bucket
    pub fn filter_results(&self, results: &[(usize, f32)], bucket_id: &str) -> Vec<(usize, f32)> {
        if let Some(bucket) = self.filter_buckets.get(bucket_id) {
            let bucket_set: std::collections::HashSet<usize> =
                bucket.iter().copied().collect();

            results
                .iter()
                .filter(|(idx, _)| bucket_set.contains(idx))
                .copied()
                .collect()
        } else {
            Vec::new()
        }
    }

    /// Remove a vector from its bucket
    pub fn remove_from_bucket(&mut self, vector_index: usize) {
        if let Some(bucket_id) = self.vector_to_bucket.remove(&vector_index) {
            if let Some(bucket) = self.filter_buckets.get_mut(&bucket_id) {
                bucket.retain(|&x| x != vector_index);
            }
        }
    }

    /// Clear all buckets
    pub fn clear(&mut self) {
        self.filter_buckets.clear();
        self.vector_to_bucket.clear();
    }

    /// Get the number of buckets
    pub fn bucket_count(&self) -> usize {
        self.filter_buckets.len()
    }
}

impl Default for FilteredSearch {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::hnsw::{HNSWConfig, HNSWIndex};

    #[test]
    fn test_query_cache_hit_miss() {
        let mut cache = QueryCache::new(1024);

        let query = vec![1.0, 2.0, 3.0];
        let results = vec![
            (0, 0.1),
            (1, 0.2),
        ];

        // First query should miss
        assert!(cache.get(&query, 2).is_none());
        assert_eq!(cache.stats().misses, 1);

        // Insert and retry
        cache.insert(&query, 2, results.clone());
        assert!(cache.get(&query, 2).is_some());
        assert_eq!(cache.stats().hits, 1);
    }

    #[test]
    fn test_pq_quantizer() {
        let vectors = vec![
            vec![1.0, 2.0, 3.0, 4.0],
            vec![5.0, 6.0, 7.0, 8.0],
            vec![9.0, 10.0, 11.0, 12.0],
        ];

        let mut pq = ProductQuantizer::new(4, 2, 4);
        pq.train(&vectors, 5);

        let encoded = pq.encode(&vectors[0]);
        assert_eq!(encoded.len(), 2); // num_subvectors

        let decoded = pq.decode(&encoded);
        assert_eq!(decoded.len(), 4); // dimension
    }

    #[test]
    fn test_filtered_search() {
        let mut fs = FilteredSearch::new();

        fs.add_to_bucket(0, "category_a".to_string());
        fs.add_to_bucket(1, "category_a".to_string());
        fs.add_to_bucket(2, "category_b".to_string());

        let results = vec![
            (0, 0.1),
            (1, 0.2),
            (2, 0.3),
        ];

        let filtered = fs.filter_results(&results, "category_a");
        assert_eq!(filtered.len(), 2);
    }
}
