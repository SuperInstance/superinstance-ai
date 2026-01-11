//! Fallback embedding generation when models are unavailable.
//!
//! This module provides hash-based embedding generation as a fallback when
//! neural models cannot be loaded. While not semantically meaningful, it provides
//! consistent embeddings for basic operations.

use crate::error::{EmbeddingError, Result};
use fxhash::hash32;
use twox_hash::XxHash64;
use std::hash::Hasher;

/// Default embedding dimension (OpenAI compatible).
pub const DEFAULT_DIM: usize = 1536;

/// Minimum fallback dimension.
pub const MIN_DIM: usize = 128;

/// Maximum fallback dimension.
pub const MAX_DIM: usize = 4096;

/// Fallback embedding generator using hash-based approach.
#[derive(Debug, Clone)]
pub struct FallbackEmbedding {
    dimension: usize,
    seed: u64,
    use_ngram: bool,
    ngram_size: usize,
}

impl Default for FallbackEmbedding {
    fn default() -> Self {
        Self::new()
    }
}

impl FallbackEmbedding {
    /// Create a new fallback embedding generator with default settings.
    pub fn new() -> Self {
        Self {
            dimension: DEFAULT_DIM,
            seed: 42,
            use_ngram: true,
            ngram_size: 3,
        }
    }

    /// Create a fallback embedding with custom dimension.
    pub fn with_dimension(dimension: usize) -> Result<Self> {
        if !(MIN_DIM..=MAX_DIM).contains(&dimension) {
            return Err(EmbeddingError::InvalidInput(format!(
                "Dimension must be between {} and {}",
                MIN_DIM, MAX_DIM
            )));
        }
        Ok(Self {
            dimension,
            seed: 42,
            use_ngram: true,
            ngram_size: 3,
        })
    }

    /// Set the random seed for hash generation.
    pub fn with_seed(mut self, seed: u64) -> Self {
        self.seed = seed;
        self
    }

    /// Enable or disable n-gram feature extraction.
    pub fn with_ngram(mut self, enabled: bool, size: usize) -> Self {
        self.use_ngram = enabled;
        self.ngram_size = size.max(1).min(5);
        self
    }

    /// Generate embedding for a single text.
    pub fn generate(&self, text: &str) -> Vec<f32> {
        let mut embedding = vec![0.0f32; self.dimension];

        if text.is_empty() {
            return embedding;
        }

        // Normalize text
        let normalized = self.normalize_text(text);

        // Character-level n-gram hashing
        if self.use_ngram {
            self.ngram_hash(&normalized, &mut embedding);
        } else {
            self.word_hash(&normalized, &mut embedding);
        }

        // L2 normalize the embedding
        self.l2_normalize(&mut embedding);

        embedding
    }

    /// Generate embeddings for multiple texts.
    pub fn generate_batch(&self, texts: &[&str]) -> Vec<Vec<f32>> {
        texts.iter().map(|text| self.generate(text)).collect()
    }

    /// Normalize text for hashing.
    fn normalize_text(&self, text: &str) -> String {
        text.chars()
            .filter(|c| !c.is_ascii_control())
            .collect::<String>()
            .to_lowercase()
    }

    /// Generate embedding using character n-grams.
    fn ngram_hash(&self, text: &str, embedding: &mut [f32]) {
        let chars: Vec<char> = text.chars().collect();
        let n = self.ngram_size;

        for i in 0..chars.len().saturating_sub(n - 1) {
            let ngram: String = chars[i..i + n].iter().collect();
            let hash = self.hash_ngram(&ngram, i);
            let idx = (hash as usize) % self.dimension;
            embedding[idx] += 1.0;
        }

        // Smooth the embedding
        self.smooth_embedding(embedding);
    }

    /// Generate embedding using word-level hashing.
    fn word_hash(&self, text: &str, embedding: &mut [f32]) {
        for (i, word) in text.split_whitespace().enumerate() {
            if word.is_empty() {
                continue;
            }
            let hash = self.hash_word(word, i);
            let idx = (hash as usize) % self.dimension;
            embedding[idx] += 1.0;
        }

        self.smooth_embedding(embedding);
    }

    /// Hash an n-gram with position awareness.
    fn hash_ngram(&self, ngram: &str, position: usize) -> u64 {
        let mut hasher = XxHash64::with_seed(self.seed);
        hasher.write(ngram.as_bytes());
        hasher.write_u32(position as u32);
        hasher.finish()
    }

    /// Hash a word with position awareness.
    fn hash_word(&self, word: &str, position: usize) -> u64 {
        let mut hasher = XxHash64::with_seed(self.seed);
        hasher.write(word.as_bytes());
        hasher.write_u32(position as u32);
        hasher.finish()
    }

    /// Smooth the embedding values.
    fn smooth_embedding(&self, embedding: &mut [f32]) {
        // Apply slight Gaussian smoothing
        let mut smoothed = embedding.to_vec();
        for i in 0..embedding.len() {
            let prev = embedding[(i + embedding.len() - 1) % embedding.len()];
            let curr = embedding[i];
            let next = embedding[(i + 1) % embedding.len()];
            smoothed[i] = (prev + 2.0 * curr + next) / 4.0;
        }
        embedding.copy_from_slice(&smoothed);
    }

    /// L2 normalize the embedding vector.
    fn l2_normalize(&self, embedding: &mut [f32]) {
        let norm: f32 = embedding.iter().map(|x| x * x).sum::<f32>().sqrt();
        if norm > 1e-6 {
            for v in embedding.iter_mut() {
                *v /= norm;
            }
        }
    }
}

/// Quick hash-based embedding for very small texts.
#[derive(Debug, Clone)]
pub struct QuickEmbedding {
    dimension: usize,
}

impl Default for QuickEmbedding {
    fn default() -> Self {
        Self::new()
    }
}

impl QuickEmbedding {
    /// Create a new quick embedding generator.
    pub fn new() -> Self {
        Self { dimension: 256 }
    }

    /// Create with custom dimension.
    pub fn with_dimension(dimension: usize) -> Self {
        Self { dimension }
    }

    /// Generate a quick embedding using simple fxhash.
    pub fn generate(&self, text: &str) -> Vec<f32> {
        let mut embedding = vec![0.0f32; self.dimension];
        let bytes = text.as_bytes();

        for (i, chunk) in bytes.chunks(4).enumerate() {
            let mut hash: u32 = 0;
            for (j, &byte) in chunk.iter().enumerate() {
                hash = hash.wrapping_mul(31).wrapping_add(byte as u32);
                let idx = ((i as u32 * 4 + j as u32) as usize) % self.dimension;
                embedding[idx] = hash as f32 / u32::MAX as f32;
            }
        }

        // L2 normalize
        let norm: f32 = embedding.iter().map(|x| x * x).sum::<f32>().sqrt();
        if norm > 1e-6 {
            for v in embedding.iter_mut() {
                *v /= norm;
            }
        }

        embedding
    }
}

/// Cosine similarity between two embeddings.
pub fn cosine_similarity(a: &[f32], b: &[f32]) -> Result<f32> {
    if a.len() != b.len() {
        return Err(EmbeddingError::InvalidInput(
            "Embedding dimensions must match".to_string(),
        ));
    }

    let dot_product: f32 = a.iter().zip(b.iter()).map(|(x, y)| x * y).sum();
    let norm_a: f32 = a.iter().map(|x| x * x).sum::<f32>().sqrt();
    let norm_b: f32 = b.iter().map(|x| x * x).sum::<f32>().sqrt();

    if norm_a < 1e-6 || norm_b < 1e-6 {
        return Ok(0.0);
    }

    Ok(dot_product / (norm_a * norm_b))
}

/// Euclidean distance between two embeddings.
pub fn euclidean_distance(a: &[f32], b: &[f32]) -> Result<f32> {
    if a.len() != b.len() {
        return Err(EmbeddingError::InvalidInput(
            "Embedding dimensions must match".to_string(),
        ));
    }

    let sum_sq: f32 = a.iter()
        .zip(b.iter())
        .map(|(x, y)| (x - y) * (x - y))
        .sum();

    Ok(sum_sq.sqrt())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_fallback_embedding_dimension() {
        let fb = FallbackEmbedding::new();
        let emb = fb.generate("test text");
        assert_eq!(emb.len(), DEFAULT_DIM);
    }

    #[test]
    fn test_fallback_custom_dimension() {
        let fb = FallbackEmbedding::with_dimension(512).unwrap();
        let emb = fb.generate("test");
        assert_eq!(emb.len(), 512);
    }

    #[test]
    fn test_fallback_invalid_dimension() {
        let result = FallbackEmbedding::with_dimension(100_000);
        assert!(result.is_err());
    }

    #[test]
    fn test_fallback_consistency() {
        let fb = FallbackEmbedding::new().with_seed(123);
        let text = "consistent text";
        let emb1 = fb.generate(text);
        let emb2 = fb.generate(text);
        assert_eq!(emb1, emb2);
    }

    #[test]
    fn test_fallback_different_texts() {
        let fb = FallbackEmbedding::new();
        let emb1 = fb.generate("first text");
        let emb2 = fb.generate("second text");
        // Should be different
        let sim = cosine_similarity(&emb1, &emb2).unwrap();
        assert!(sim < 1.0);
    }

    #[test]
    fn test_l2_normalization() {
        let fb = FallbackEmbedding::new();
        let emb = fb.generate("test text");
        let norm: f32 = emb.iter().map(|x| x * x).sum::<f32>().sqrt();
        assert!((norm - 1.0).abs() < 1e-5);
    }

    #[test]
    fn test_batch_generation() {
        let fb = FallbackEmbedding::new();
        let texts = vec!["first", "second", "third"];
        let embeddings = fb.generate_batch(&texts);
        assert_eq!(embeddings.len(), 3);
        assert!(embeddings.iter().all(|e| e.len() == DEFAULT_DIM));
    }

    #[test]
    fn test_cosine_similarity() {
        let fb = FallbackEmbedding::new();
        let emb1 = fb.generate("same text");
        let emb2 = fb.generate("same text");
        let sim = cosine_similarity(&emb1, &emb2).unwrap();
        assert!((sim - 1.0).abs() < 1e-5);
    }

    #[test]
    fn test_quick_embedding() {
        let qe = QuickEmbedding::new();
        let emb = qe.generate("quick test");
        assert_eq!(emb.len(), 256);
    }

    #[test]
    fn test_with_seed() {
        let fb1 = FallbackEmbedding::new().with_seed(42);
        let fb2 = FallbackEmbedding::new().with_seed(43);
        let emb1 = fb1.generate("test");
        let emb2 = fb2.generate("test");
        assert_ne!(emb1, emb2);
    }
}
