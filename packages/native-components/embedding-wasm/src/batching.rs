//! Batch processing for efficient embedding generation.
//!
//! This module handles batching multiple texts together for parallel processing,
//! which significantly improves throughput when generating embeddings.

use crate::error::{EmbeddingError, Result};
use std::collections::VecDeque;

/// Default maximum batch size.
pub const DEFAULT_MAX_BATCH_SIZE: usize = 32;

/// Default maximum wait time for batch accumulation (ms).
pub const DEFAULT_MAX_WAIT_MS: u64 = 50;

/// Minimum batch size for processing.
pub const MIN_BATCH_SIZE: usize = 2;

/// Maximum supported batch size.
pub const MAX_BATCH_SIZE: usize = 128;

/// Batch configuration.
#[derive(Debug, Clone)]
pub struct BatchConfig {
    /// Maximum number of items in a batch.
    pub max_batch_size: usize,
    /// Maximum time to wait for batch accumulation (milliseconds).
    pub max_wait_ms: u64,
    /// Whether to enable dynamic batching (size based on text length).
    pub dynamic_batching: bool,
    /// Target total tokens per batch (for dynamic batching).
    pub target_tokens_per_batch: usize,
}

impl Default for BatchConfig {
    fn default() -> Self {
        Self {
            max_batch_size: DEFAULT_MAX_BATCH_SIZE,
            max_wait_ms: DEFAULT_MAX_WAIT_MS,
            dynamic_batching: true,
            target_tokens_per_batch: 8192,
        }
    }
}

impl BatchConfig {
    /// Create a new batch config.
    pub fn new(max_batch_size: usize, max_wait_ms: u64) -> Self {
        Self {
            max_batch_size: max_batch_size.min(MAX_BATCH_SIZE).max(MIN_BATCH_SIZE),
            max_wait_ms,
            ..Default::default()
        }
    }

    /// Enable dynamic batching.
    pub fn with_dynamic_batching(mut self, enabled: bool, target_tokens: usize) -> Self {
        self.dynamic_batching = enabled;
        self.target_tokens_per_batch = target_tokens;
        self
    }
}

/// A batch of texts to process.
#[derive(Debug, Clone)]
pub struct TextBatch {
    /// The texts in this batch.
    pub texts: Vec<String>,
    /// Unique identifiers for each text.
    pub ids: Vec<String>,
    /// Timestamp when batch was created.
    pub created_at: u64,
}

impl TextBatch {
    /// Create a new empty batch.
    pub fn new() -> Self {
        Self {
            texts: Vec::new(),
            ids: Vec::new(),
            created_at: 0,
        }
    }

    /// Create a batch with initial items.
    pub fn with_items(texts: Vec<String>, ids: Vec<String>) -> Self {
        Self {
            texts,
            ids,
            created_at: 0,
        }
    }

    /// Add a text to the batch.
    pub fn add(&mut self, id: String, text: String) {
        self.ids.push(id);
        self.texts.push(text);
    }

    /// Get the number of items in the batch.
    pub fn len(&self) -> usize {
        self.texts.len()
    }

    /// Check if the batch is empty.
    pub fn is_empty(&self) -> bool {
        self.texts.is_empty()
    }

    /// Clear the batch.
    pub fn clear(&mut self) {
        self.texts.clear();
        self.ids.clear();
    }

    /// Estimate total token count in batch.
    pub fn estimate_tokens(&self) -> usize {
        self.texts
            .iter()
            .map(|t| t.split_whitespace().count())
            .sum()
    }
}

impl Default for TextBatch {
    fn default() -> Self {
        Self::new()
    }
}

/// Batch processor for accumulating and processing texts.
#[derive(Debug)]
pub struct BatchProcessor {
    config: BatchConfig,
    queue: VecDeque<(String, String, u64)>, // (id, text, timestamp)
    current_batch: TextBatch,
}

impl BatchProcessor {
    /// Create a new batch processor.
    pub fn new(config: BatchConfig) -> Self {
        Self {
            config,
            queue: VecDeque::new(),
            current_batch: TextBatch::new(),
        }
    }

    /// Create with default configuration.
    pub fn default_config() -> Self {
        Self::new(BatchConfig::default())
    }

    /// Add a text to the processing queue.
    pub fn add(&mut self, id: String, text: String) -> Result<()> {
        if text.is_empty() {
            return Err(EmbeddingError::InvalidInput("Text cannot be empty".to_string()));
        }

        let timestamp = self.current_timestamp();
        self.queue.push_back((id, text, timestamp));
        Ok(())
    }

    /// Get the next batch ready for processing.
    pub fn next_batch(&mut self) -> Option<TextBatch> {
        // If we have a partial batch, return it first
        if !self.current_batch.is_empty() {
            let batch = std::mem::take(&mut self.current_batch);
            return Some(batch);
        }

        // Check if queue has enough items for a batch
        if self.queue.len() < self.config.min_batch_size() {
            return None;
        }

        // Calculate dynamic batch size if enabled
        let batch_size = if self.config.dynamic_batching {
            self.calculate_dynamic_batch_size()
        } else {
            self.config.max_batch_size
        };

        // Drain items from queue
        let items_to_take = batch_size.min(self.queue.len());
        let mut texts = Vec::with_capacity(items_to_take);
        let mut ids = Vec::with_capacity(items_to_take);

        for _ in 0..items_to_take {
            if let Some((id, text, _)) = self.queue.pop_front() {
                ids.push(id);
                texts.push(text);
            }
        }

        if texts.is_empty() {
            None
        } else {
            Some(TextBatch::with_items(texts, ids))
        }
    }

    /// Force create a batch from pending items.
    pub fn flush(&mut self) -> Option<TextBatch> {
        if self.queue.is_empty() && self.current_batch.is_empty() {
            return None;
        }

        // Add queued items to current batch
        while let Some((id, text, _)) = self.queue.pop_front() {
            self.current_batch.add(id, text);
        }

        Some(std::mem::take(&mut self.current_batch))
    }

    /// Get the number of pending items.
    pub fn pending_count(&self) -> usize {
        self.queue.len() + self.current_batch.len()
    }

    /// Get the number of queued items (not in current batch).
    pub fn queued_count(&self) -> usize {
        self.queue.len()
    }

    /// Check if there are pending items.
    pub fn has_pending(&self) -> bool {
        !self.queue.is_empty() || !self.current_batch.is_empty()
    }

    /// Calculate optimal dynamic batch size based on text lengths.
    fn calculate_dynamic_batch_size(&self) -> usize {
        let avg_tokens: usize = self
            .queue
            .iter()
            .map(|(_, text, _)| text.split_whitespace().count())
            .sum::<usize>()
            .saturating_div(self.queue.len().max(1));

        if avg_tokens == 0 {
            return self.config.max_batch_size;
        }

        let target_size = self.config.target_tokens_per_batch / avg_tokens.max(1);
        target_size
            .min(self.config.max_batch_size)
            .max(MIN_BATCH_SIZE)
    }

    /// Get current timestamp (milliseconds since epoch).
    fn current_timestamp(&self) -> u64 {
        // Simple timestamp - in real implementation would use actual time
        0
    }
}

impl BatchConfig {
    /// Get minimum batch size (1/4 of max or 2, whichever is larger).
    fn min_batch_size(&self) -> usize {
        (self.max_batch_size / 4).max(MIN_BATCH_SIZE)
    }
}

/// Batch processing result.
#[derive(Debug, Clone)]
pub struct BatchResult {
    /// Input IDs in order.
    pub ids: Vec<String>,
    /// Generated embeddings.
    pub embeddings: Vec<Vec<f32>>,
    /// Any errors that occurred during processing.
    pub errors: Vec<(String, String)>, // (id, error_message)
}

impl BatchResult {
    /// Create a new empty batch result.
    pub fn new() -> Self {
        Self {
            ids: Vec::new(),
            embeddings: Vec::new(),
            errors: Vec::new(),
        }
    }

    /// Add a successful result.
    pub fn add_success(&mut self, id: String, embedding: Vec<f32>) {
        self.ids.push(id);
        self.embeddings.push(embedding);
    }

    /// Add an error result.
    pub fn add_error(&mut self, id: String, error: String) {
        self.errors.push((id, error));
    }

    /// Get the number of successful results.
    pub fn success_count(&self) -> usize {
        self.ids.len()
    }

    /// Get the number of errors.
    pub fn error_count(&self) -> usize {
        self.errors.len()
    }

    /// Check if batch was fully successful.
    pub fn is_fully_successful(&self) -> bool {
        self.errors.is_empty()
    }

    /// Check if batch had any errors.
    pub fn has_errors(&self) -> bool {
        !self.errors.is_empty()
    }

    /// Create a result map from IDs to embeddings.
    pub fn to_map(&self) -> std::collections::HashMap<String, Vec<f32>> {
        self.ids
            .iter()
            .cloned()
            .zip(self.embeddings.iter().cloned())
            .collect()
    }
}

impl Default for BatchResult {
    fn default() -> Self {
        Self::new()
    }
}

/// Helper for managing batch processing over time.
#[derive(Debug)]
pub struct BatchManager {
    processor: BatchProcessor,
    results: std::collections::HashMap<String, Option<Vec<f32>>>,
}

impl BatchManager {
    /// Create a new batch manager.
    pub fn new(config: BatchConfig) -> Self {
        Self {
            processor: BatchProcessor::new(config),
            results: std::collections::HashMap::new(),
        }
    }

    /// Create with default configuration.
    pub fn default_config() -> Self {
        Self::new(BatchConfig::default())
    }

    /// Submit a text for embedding generation.
    pub fn submit(&mut self, id: String, text: String) -> Result<()> {
        self.processor.add(id.clone(), text)?;
        self.results.insert(id, None);
        Ok(())
    }

    /// Process any ready batches with the given embedding function.
    pub fn process_ready<F>(&mut self, mut embed_fn: F) -> Result<BatchResult>
    where
        F: FnMut(Vec<String>) -> Result<Vec<Vec<f32>>>,
    {
        let mut result = BatchResult::new();

        while let Some(batch) = self.processor.next_batch() {
            let ids = batch.ids.clone();
            let texts = batch.texts;

            match embed_fn(texts) {
                Ok(embeddings) => {
                    for (id, embedding) in ids.iter().zip(embeddings.iter()) {
                        self.results.insert(id.clone(), Some(embedding.clone()));
                        result.add_success(id.clone(), embedding.clone());
                    }
                }
                Err(e) => {
                    for id in ids {
                        let error_msg = e.to_string();
                        result.add_error(id.clone(), error_msg.clone());
                        self.results.remove(&id);
                    }
                }
            }
        }

        Ok(result)
    }

    /// Flush all pending items.
    pub fn flush<F>(&mut self, mut embed_fn: F) -> Result<BatchResult>
    where
        F: FnMut(Vec<String>) -> Result<Vec<Vec<f32>>>,
    {
        let mut result = BatchResult::new();

        if let Some(batch) = self.processor.flush() {
            let ids = batch.ids.clone();
            let texts = batch.texts;

            match embed_fn(texts) {
                Ok(embeddings) => {
                    for (id, embedding) in ids.iter().zip(embeddings.iter()) {
                        self.results.insert(id.clone(), Some(embedding.clone()));
                        result.add_success(id.clone(), embedding.clone());
                    }
                }
                Err(e) => {
                    for id in ids {
                        let error_msg = e.to_string();
                        result.add_error(id.clone(), error_msg);
                        self.results.remove(&id);
                    }
                }
            }
        }

        Ok(result)
    }

    /// Get a specific result by ID.
    pub fn get_result(&self, id: &str) -> Option<Option<Vec<f32>>> {
        self.results.get(id).cloned()
    }

    /// Get all completed results.
    pub fn get_completed_results(&self) -> std::collections::HashMap<String, Vec<f32>> {
        self.results
            .iter()
            .filter_map(|(k, v)| v.as_ref().map(|e| (k.clone(), e.clone())))
            .collect()
    }

    /// Check if a specific ID has completed.
    pub fn is_complete(&self, id: &str) -> bool {
        self.results.get(id).map_or(false, |v| v.is_some())
    }

    /// Get the number of pending items.
    pub fn pending_count(&self) -> usize {
        self.processor.pending_count()
    }

    /// Clear all results.
    pub fn clear_results(&mut self) {
        self.results.clear();
    }
}

/// Split a large list of texts into chunks for batched processing.
pub fn split_into_batches<T>(items: Vec<T>, batch_size: usize) -> Vec<Vec<T>> {
    items
        .chunks(batch_size.max(1))
        .map(|chunk| chunk.to_vec())
        .collect()
}

/// Estimate total processing time for a batch.
pub fn estimate_processing_time(item_count: usize, avg_time_per_item_ms: f64) -> f64 {
    // Batch processing has overhead but parallelizes better
    let base_overhead = 10.0; // 10ms base overhead
    let per_item_overhead = 0.1; // 0.1ms per item overhead
    let total = base_overhead
        + (item_count as f64 * per_item_overhead)
        + (item_count as f64 * avg_time_per_item_ms);
    total
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_batch_config_default() {
        let config = BatchConfig::default();
        assert_eq!(config.max_batch_size, DEFAULT_MAX_BATCH_SIZE);
        assert_eq!(config.max_wait_ms, DEFAULT_MAX_WAIT_MS);
    }

    #[test]
    fn test_batch_config_clamping() {
        let config = BatchConfig::new(1000, 100);
        assert_eq!(config.max_batch_size, MAX_BATCH_SIZE);
    }

    #[test]
    fn test_text_batch_new() {
        let batch = TextBatch::new();
        assert!(batch.is_empty());
        assert_eq!(batch.len(), 0);
    }

    #[test]
    fn test_text_batch_add() {
        let mut batch = TextBatch::new();
        batch.add("id1".to_string(), "text1".to_string());
        batch.add("id2".to_string(), "text2".to_string());
        assert_eq!(batch.len(), 2);
        assert_eq!(batch.ids.len(), 2);
        assert_eq!(batch.texts.len(), 2);
    }

    #[test]
    fn test_text_batch_clear() {
        let mut batch = TextBatch::new();
        batch.add("id1".to_string(), "text1".to_string());
        batch.clear();
        assert!(batch.is_empty());
    }

    #[test]
    fn test_text_batch_estimate_tokens() {
        let mut batch = TextBatch::new();
        batch.add("id1".to_string(), "hello world test".to_string());
        assert_eq!(batch.estimate_tokens(), 3);
    }

    #[test]
    fn test_batch_processor_add() {
        let mut processor = BatchProcessor::default_config();
        let result = processor.add("id1".to_string(), "test text".to_string());
        assert!(result.is_ok());
        assert_eq!(processor.pending_count(), 1);
    }

    #[test]
    fn test_batch_processor_add_empty() {
        let mut processor = BatchProcessor::default_config();
        let result = processor.add("id1".to_string(), "".to_string());
        assert!(result.is_err());
    }

    #[test]
    fn test_batch_processor_flush() {
        let mut processor = BatchProcessor::default_config();
        processor.add("id1".to_string(), "text1".to_string());
        let batch = processor.flush();
        assert!(batch.is_some());
        assert_eq!(batch.unwrap().len(), 1);
    }

    #[test]
    fn test_batch_result_new() {
        let result = BatchResult::new();
        assert!(result.is_fully_successful());
        assert_eq!(result.success_count(), 0);
    }

    #[test]
    fn test_batch_result_add_success() {
        let mut result = BatchResult::new();
        result.add_success("id1".to_string(), vec![0.1, 0.2, 0.3]);
        assert_eq!(result.success_count(), 1);
        assert!(!result.ids.is_empty());
    }

    #[test]
    fn test_batch_result_add_error() {
        let mut result = BatchResult::new();
        result.add_error("id1".to_string(), "test error".to_string());
        assert!(result.has_errors());
        assert_eq!(result.error_count(), 1);
    }

    #[test]
    fn test_batch_result_to_map() {
        let mut result = BatchResult::new();
        result.add_success("id1".to_string(), vec![0.1, 0.2]);
        result.add_success("id2".to_string(), vec![0.3, 0.4]);

        let map = result.to_map();
        assert_eq!(map.len(), 2);
        assert_eq!(map.get("id1"), Some(&vec![0.1, 0.2]));
    }

    #[test]
    fn test_split_into_batches() {
        let items = vec![1, 2, 3, 4, 5, 6, 7];
        let batches = split_into_batches(items, 3);
        assert_eq!(batches.len(), 3);
        assert_eq!(batches[0].len(), 3);
        assert_eq!(batches[2].len(), 1);
    }

    #[test]
    fn test_estimate_processing_time() {
        let time = estimate_processing_time(10, 5.0);
        assert!(time > 50.0); // At least 10 * 5ms
    }

    #[test]
    fn test_batch_manager() {
        let mut manager = BatchManager::default_config();
        manager.submit("id1".to_string(), "text1".to_string()).unwrap();
        manager.submit("id2".to_string(), "text2".to_string()).unwrap();

        assert_eq!(manager.pending_count(), 2);
        assert!(!manager.is_complete("id1"));
    }

    #[test]
    fn test_batch_manager_flush() {
        let mut manager = BatchManager::default_config();
        manager.submit("id1".to_string(), "text1".to_string()).unwrap();

        let embed_fn = |_texts: Vec<String>| -> Result<Vec<Vec<f32>>> {
            Ok(vec![vec![0.1, 0.2]])
        };

        let result = manager.flush(&embed_fn).unwrap();
        assert_eq!(result.success_count(), 1);
        assert!(manager.is_complete("id1"));
    }

    #[test]
    fn test_dynamic_batch_size_calculation() {
        let mut processor = BatchProcessor::new(BatchConfig::new(32, 50));
        // Add items with varying lengths
        for i in 0..32 {
            processor.add(format!("id{}", i), "a b c d e".to_string()).unwrap();
        }
        // Should calculate a batch size
        let batch = processor.next_batch();
        assert!(batch.is_some());
    }
}
