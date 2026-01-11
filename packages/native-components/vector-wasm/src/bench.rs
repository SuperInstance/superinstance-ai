// bench.rs - Benchmarking suite for vector search optimizations
//
// This module provides comprehensive benchmarking for:
// - HNSW parameter tuning
// - Cache effectiveness
// - Quantization accuracy vs speed
// - Filtered search performance

use crate::hnsw::{HNSWConfig, HNSWIndex};
use crate::cache::{QueryCache, ProductQuantizer};
use std::time::{Duration, Instant};

/// Benchmark configuration
#[derive(Debug, Clone)]
pub struct BenchmarkConfig {
    /// Number of vectors to index
    pub num_vectors: usize,

    /// Vector dimension
    pub dimension: usize,

    /// Number of queries to run
    pub num_queries: usize,

    /// Number of results per query (k)
    pub k: usize,

    /// Number of warmup queries (not counted in results)
    pub warmup_queries: usize,
}

impl Default for BenchmarkConfig {
    fn default() -> Self {
        Self {
            num_vectors: 10_000,
            dimension: 128,
            num_queries: 100,
            k: 10,
            warmup_queries: 10,
        }
    }
}

/// Benchmark results
#[derive(Debug, Clone)]
pub struct BenchmarkResults {
    /// Index build time
    pub index_build_time: Duration,

    /// Average search time per query
    pub avg_search_time: Duration,

    /// Min search time
    pub min_search_time: Duration,

    /// Max search time
    pub max_search_time: Duration,

    /// Queries per second
    pub queries_per_second: f64,

    /// Recall@K (percentage of true nearest neighbors found)
    pub recall_at_k: f64,

    /// Memory usage in bytes
    pub memory_bytes: usize,

    /// HNSW configuration used
    pub config: HNSWConfig,
}

/// Detailed comparison results
#[derive(Debug, Clone)]
pub struct ComparisonResults {
    /// Results before optimization
    pub before: BenchmarkResults,

    /// Results after optimization
    pub after: BenchmarkResults,

    /// Speed improvement factor
    pub speedup: f64,

    /// Memory reduction factor
    pub memory_reduction: f64,

    /// Accuracy change
    pub accuracy_delta: f64,
}

impl BenchmarkResults {
    /// Calculate speedup compared to another result
    pub fn speedup_vs(&self, other: &BenchmarkResults) -> f64 {
        other.avg_search_time.as_secs_f64() / self.avg_search_time.as_secs_f64()
    }

    /// Format as a human-readable string
    pub fn format(&self) -> String {
        format!(
            "Benchmark Results:\n\
             - Build time: {:?}\n\
             - Avg search: {:?} ({:.2} QPS)\n\
             - Min/Max: {:?} / {:?}\n\
             - Recall@{}: {:.2}%\n\
             - Memory: {:.2} MB",
            self.index_build_time,
            self.avg_search_time,
            self.queries_per_second,
            self.min_search_time,
            self.max_search_time,
            self.k,
            self.recall_at_k * 100.0,
            self.memory_bytes as f64 / (1024.0 * 1024.0)
        )
    }
}

impl ComparisonResults {
    /// Format as a human-readable string
    pub fn format(&self) -> String {
        format!(
            "Optimization Comparison:\n\
             - Speedup: {:.2}x\n\
             - Memory reduction: {:.2}x\n\
             - Accuracy change: {:+.2}%\n\nBefore:\n{}\n\nAfter:\n{}",
            self.speedup,
            self.memory_reduction,
            self.accuracy_delta * 100.0,
            self.before.format(),
            self.after.format()
        )
    }
}

/// Benchmark runner
pub struct BenchmarkRunner {
    config: BenchmarkConfig,
}

impl BenchmarkRunner {
    /// Create a new benchmark runner
    pub fn new(config: BenchmarkConfig) -> Self {
        Self { config }
    }

    /// Generate random vectors for testing
    pub fn generate_random_vectors(count: usize, dimension: usize) -> Vec<Vec<f32>> {
        (0..count)
            .map(|_| {
                (0..dimension)
                    .map(|_| rand::random::<f32>() * 2.0 - 1.0)
                    .collect()
            })
            .collect()
    }

    /// Generate normalized random vectors (for cosine similarity)
    pub fn generate_normalized_vectors(count: usize, dimension: usize) -> Vec<Vec<f32>> {
        (0..count)
            .map(|_| {
                let mut v: Vec<f32> = (0..dimension)
                    .map(|_| rand::random::<f32>() * 2.0 - 1.0)
                    .collect();

                // Normalize
                let norm: f32 = v.iter().map(|x| x * x).sum::<f32>().sqrt();
                if norm > 0.0 {
                    for val in v.iter_mut() {
                        *val /= norm;
                    }
                }
                v
            })
            .collect()
    }

    /// Run a benchmark with the given HNSW configuration
    pub fn run(&self, hnsw_config: HNSWConfig) -> BenchmarkResults {
        let vectors = self.generate_normalized_vectors(
            self.config.num_vectors,
            self.config.dimension
        );

        // Time index construction
        let start = Instant::now();
        let mut index = HNSWIndex::new(self.config.dimension, hnsw_config.clone()).unwrap();

        for (i, vector) in vectors.iter().enumerate() {
            let _ = index.insert(format!("vec_{}", i), vector.clone());
        }

        let index_build_time = start.elapsed();

        // Generate queries
        let queries: Vec<Vec<f32>> = if self.config.num_queries <= vectors.len() {
            vectors.iter().take(self.config.num_queries).cloned().collect()
        } else {
            self.generate_normalized_vectors(
                self.config.num_queries,
                self.config.dimension
            )
        };

        // Warmup
        for query in queries.iter().take(self.config.warmup_queries) {
            let _ = index.search(query, self.config.k);
        }

        // Measure search performance
        let mut search_times = Vec::new();
        let start = Instant::now();

        for query in queries.iter().skip(self.config.warmup_queries) {
            let query_start = Instant::now();
            let _ = index.search(query, self.config.k);
            search_times.push(query_start.elapsed());
        }

        let total_search_time = start.elapsed();

        let avg_search_time = if !search_times.is_empty() {
            total_search_time / search_times.len() as u32
        } else {
            Duration::from_secs(0)
        };

        let min_search_time = search_times.iter().min().cloned().unwrap_or(Duration::from_secs(0));
        let max_search_time = search_times.iter().max().cloned().unwrap_or(Duration::from_secs(0));

        let queries_per_second = if total_search_time.as_secs_f64() > 0.0 {
            search_times.len() as f64 / total_search_time.as_secs_f64()
        } else {
            0.0
        };

        // Calculate recall using brute force for ground truth
        let recall_at_k = self.calculate_recall(&index, &queries, &vectors);

        // Get memory usage
        let stats = index.stats();
        let memory_bytes = stats.memory_bytes;

        BenchmarkResults {
            index_build_time,
            avg_search_time,
            min_search_time,
            max_search_time,
            queries_per_second,
            recall_at_k,
            memory_bytes,
            config: hnsw_config,
        }
    }

    /// Calculate recall@K by comparing against brute force
    fn calculate_recall(&self, index: &HNSWIndex, queries: &[Vec<f32>], vectors: &[Vec<f32>]) -> f64 {
        let mut total_found = 0;
        let mut total_possible = 0;

        for query in queries.iter().take(self.config.num_queries) {
            // Get HNSW results
            if let Ok(hnsw_results) = index.search(query, self.config.k) {
                let hnsw_ids: std::collections::HashSet<usize> =
                    hnsw_results.iter().map(|n| n.index).collect();

                // Get brute force results
                let brute_force = self.brute_force_search(query, vectors, self.config.k);
                let brute_ids: std::collections::HashSet<usize> =
                    brute_force.iter().map(|(idx, _)| *idx).collect();

                // Count overlap
                let overlap = hnsw_ids.intersection(&brute_ids).count();
                total_found += overlap;
                total_possible += self.config.k;
            }
        }

        if total_possible > 0 {
            total_found as f64 / total_possible as f64
        } else {
            0.0
        }
    }

    /// Brute force nearest neighbor search (ground truth)
    fn brute_force_search(&self, query: &[f32], vectors: &[Vec<f32>], k: usize) -> Vec<(usize, f32)> {
        let mut distances: Vec<(usize, f32)> = vectors
            .iter()
            .enumerate()
            .map(|(i, v)| {
                // Cosine distance
                let dot: f32 = query.iter().zip(v.iter()).map(|(a, b)| a * b).sum();
                let norm_q: f32 = query.iter().map(|x| x * x).sum::<f32>().sqrt();
                let norm_v: f32 = v.iter().map(|x| x * x).sum::<f32>().sqrt();
                let distance = if norm_q > 0.0 && norm_v > 0.0 {
                    1.0 - (dot / (norm_q * norm_v))
                } else {
                    0.0
                };
                (i, distance)
            })
            .collect();

        distances.sort_by(|a, b| a.1.partial_cmp(&b.1).unwrap());
        distances.truncate(k);
        distances
    }

    /// Compare two HNSW configurations
    pub fn compare(&self, config1: HNSWConfig, config2: HNSWConfig) -> ComparisonResults {
        let before = self.run(config1);
        let after = self.run(config2);

        let speedup = after.speedup_vs(&before);
        let memory_reduction = before.memory_bytes as f64 / after.memory_bytes as f64;
        let accuracy_delta = after.recall_at_k - before.recall_at_k;

        ComparisonResults {
            before,
            after,
            speedup,
            memory_reduction,
            accuracy_delta,
        }
    }
}

impl Default for BenchmarkRunner {
    fn default() -> Self {
        Self::new(BenchmarkConfig::default())
    }
}

/// Cache effectiveness benchmark
pub struct CacheBenchmark {
    num_queries: usize,
    cache_size: usize,
}

impl CacheBenchmark {
    pub fn new(num_queries: usize, cache_size: usize) -> Self {
        Self {
            num_queries,
            cache_size,
        }
    }

    /// Benchmark cache hit rate with repeated queries
    pub fn run_hit_rate_benchmark(&self, repeat_factor: usize) -> f64 {
        let mut cache = QueryCache::new(self.cache_size);
        let dimension = 128;
        let num_unique_queries = self.num_queries / repeat_factor;

        // Generate queries
        let queries: Vec<Vec<f32>> = (0..num_unique_queries)
            .map(|_| {
                (0..dimension)
                    .map(|_| rand::random::<f32>())
                    .collect()
            })
            .collect();

        // Run queries with repetition
        for i in 0..self.num_queries {
            let query_idx = i % num_unique_queries;
            let _ = cache.get(&queries[query_idx], 10);

            // Insert after first access
            if i < num_unique_queries {
                cache.insert(&queries[query_idx], 10, vec![]);
            }
        }

        let stats = cache.stats();
        stats.hit_rate()
    }
}

/// Quantization benchmark
pub struct QuantizationBenchmark {
    num_vectors: usize,
    dimension: usize,
}

impl QuantizationBenchmark {
    pub fn new(num_vectors: usize, dimension: usize) -> Self {
        Self {
            num_vectors,
            dimension,
        }
    }

    /// Benchmark PQ compression and reconstruction error
    pub fn run_pq_benchmark(&self, num_subvectors: usize, num_centroids: usize) -> PqBenchmarkResult {
        let vectors = BenchmarkRunner::generate_normalized_vectors(self.num_vectors, self.dimension);

        // Train PQ
        let start = Instant::now();
        let mut pq = ProductQuantizer::new(self.dimension, num_subvectors, num_centroids);
        pq.train(&vectors, 10);
        let train_time = start.elapsed();

        // Calculate reconstruction error
        let mut total_error = 0.0;
        let mut max_error = 0.0;

        for vector in &vectors {
            let encoded = pq.encode(vector);
            let decoded = pq.decode(&encoded);

            // Calculate MSE
            let mse: f32 = vector
                .iter()
                .zip(decoded.iter())
                .map(|(a, b)| (a - b) * (a - b))
                .sum::<f32>() / vector.len() as f32;

            total_error += mse as f64;
            max_error = max_error.max(mse as f64);
        }

        let avg_mse = total_error / self.num_vectors as f64;
        let compression_ratio = pq.compression_ratio();

        PqBenchmarkResult {
            train_time,
            avg_mse,
            max_error,
            compression_ratio,
            num_subvectors,
            num_centroids,
            original_size_bytes: self.num_vectors * self.dimension * std::mem::size_of::<f32>(),
            compressed_size_bytes: self.num_vectors * num_subvectors * std::mem::size_of::<u8>(),
        }
    }
}

#[derive(Debug, Clone)]
pub struct PqBenchmarkResult {
    pub train_time: Duration,
    pub avg_mse: f64,
    pub max_error: f64,
    pub compression_ratio: f64,
    pub num_subvectors: usize,
    pub num_centroids: usize,
    pub original_size_bytes: usize,
    pub compressed_size_bytes: usize,
}

impl PqBenchmarkResult {
    pub fn format(&self) -> String {
        format!(
            "PQ Quantization Results:\n\
             - Subvectors: {} ({} centroids each)\n\
             - Training time: {:?}\n\
             - Compression ratio: {:.2}x\n\
             - Original size: {:.2} MB\n\
             - Compressed size: {:.2} MB\n\
             - Avg MSE: {:.6}\n\
             - Max error: {:.6}",
            self.num_subvectors,
            self.num_centroids,
            self.train_time,
            self.compression_ratio,
            self.original_size_bytes as f64 / (1024.0 * 1024.0),
            self.compressed_size_bytes as f64 / (1024.0 * 1024.0),
            self.avg_mse,
            self.max_error
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_benchmark_runner() {
        let config = BenchmarkConfig {
            num_vectors: 100,
            dimension: 32,
            num_queries: 10,
            k: 5,
            warmup_queries: 2,
        };

        let runner = BenchmarkRunner::new(config);
        let results = runner.run(HNSWConfig::small_fast());

        assert!(results.index_build_time.as_millis() > 0);
        assert!(results.queries_per_second > 0.0);
        assert!(results.recall_at_k >= 0.0 && results.recall_at_k <= 1.0);
    }

    #[test]
    fn test_cache_benchmark() {
        let bench = CacheBenchmark::new(1000, 1024 * 1024);
        let hit_rate = bench.run_hit_rate_benchmark(10);

        // With 10x repetition, should get significant hits
        assert!(hit_rate > 0.5);
    }
}
