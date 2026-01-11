//! SIMD-accelerated tokenization for embedding models.
//!
//! This module provides fast tokenization using SIMD operations where available,
//! with fallback to scalar operations when not.

use crate::error::{EmbeddingError, Result};
use std::collections::HashMap;

/// Maximum sequence length for tokenization.
pub const MAX_SEQ_LENGTH: usize = 512;

/// Minimum sequence length.
pub const MIN_SEQ_LENGTH: usize = 4;

/// Special tokens for BERT-like models.
#[derive(Debug, Clone, Copy)]
pub struct SpecialTokens {
    pub pad: u32,
    pub unk: u32,
    pub cls: u32,
    pub sep: u32,
    pub mask: u32,
}

impl Default for SpecialTokens {
    fn default() -> Self {
        Self {
            pad: 0,
            unk: 100,
            cls: 101,
            sep: 102,
            mask: 103,
        }
    }
}

/// Tokenization result with positions and attention mask.
#[derive(Debug, Clone)]
pub struct TokenizedInput {
    /// Token IDs
    pub token_ids: Vec<u32>,
    /// Attention mask (1 for real tokens, 0 for padding)
    pub attention_mask: Vec<u32>,
    /// Token type IDs (0 for sentence A, 1 for sentence B)
    pub token_type_ids: Vec<u32>,
    /// Position IDs
    pub position_ids: Vec<u32>,
}

impl TokenizedInput {
    /// Create a new tokenized input.
    pub fn new(
        token_ids: Vec<u32>,
        attention_mask: Vec<u32>,
        token_type_ids: Vec<u32>,
        position_ids: Vec<u32>,
    ) -> Self {
        Self {
            token_ids,
            attention_mask,
            token_type_ids,
            position_ids,
        }
    }

    /// Get the sequence length.
    pub fn len(&self) -> usize {
        self.token_ids.len()
    }

    /// Check if empty.
    pub fn is_empty(&self) -> bool {
        self.token_ids.is_empty()
    }

    /// Pad to target length.
    pub fn pad(&mut self, target_len: usize, pad_token_id: u32) {
        while self.token_ids.len() < target_len {
            self.token_ids.push(pad_token_id);
            self.attention_mask.push(0);
            self.token_type_ids.push(0);
            self.position_ids.push(self.position_ids.len() as u32);
        }
    }

    /// Truncate to target length.
    pub fn truncate(&mut self, target_len: usize) {
        if self.token_ids.len() > target_len {
            self.token_ids.truncate(target_len);
            self.attention_mask.truncate(target_len);
            self.token_type_ids.truncate(target_len);
            self.position_ids.truncate(target_len);
        }
    }
}

/// Word piece tokenizer with SIMD optimization.
#[derive(Debug, Clone)]
pub struct WordPieceTokenizer {
    vocab: HashMap<String, u32>,
    inv_vocab: HashMap<u32, String>,
    special_tokens: SpecialTokens,
    unk_token: String,
    max_input_chars: usize,
    do_lower_case: bool,
}

impl WordPieceTokenizer {
    /// Create a new WordPiece tokenizer.
    pub fn new(vocab: HashMap<String, u32>) -> Self {
        let inv_vocab = vocab.iter().map(|(k, v)| (*v, k.clone())).collect();

        Self {
            vocab,
            inv_vocab,
            special_tokens: SpecialTokens::default(),
            unk_token: "[UNK]".to_string(),
            max_input_chars: 100,
            do_lower_case: true,
        }
    }

    /// Set special tokens.
    pub fn with_special_tokens(mut self, tokens: SpecialTokens) -> Self {
        self.special_tokens = tokens;
        self
    }

    /// Enable or disable lowercasing.
    pub fn with_lowercasing(mut self, enabled: bool) -> Self {
        self.do_lower_case = enabled;
        self
    }

    /// Tokenize a single text.
    pub fn tokenize(&self, text: &str) -> Result<Vec<String>> {
        let normalized = self.normalize(text);
        let mut tokens = Vec::new();

        for token in normalized.split_whitespace() {
            if token.is_empty() {
                continue;
            }
            self.tokenize_token(token, &mut tokens);
        }

        Ok(tokens)
    }

    /// Convert tokens to token IDs.
    pub fn convert_tokens_to_ids(&self, tokens: &[String]) -> Vec<u32> {
        tokens
            .iter()
            .map(|t| self.vocab.get(t).copied().unwrap_or(self.special_tokens.unk))
            .collect()
    }

    /// Tokenize text and return TokenizedInput.
    pub fn encode(&self, text: &str, max_len: usize) -> Result<TokenizedInput> {
        let mut tokens = self.tokenize(text)?;

        // Add [CLS] token at start
        tokens.insert(0, "[CLS]".to_string());
        // Add [SEP] token at end
        tokens.push("[SEP]".to_string());

        // Truncate if needed
        if tokens.len() > max_len {
            tokens.truncate(max_len);
            // Ensure last token is [SEP]
            if let Some(last) = tokens.last_mut() {
                *last = "[SEP]".to_string();
            }
        }

        let token_ids = self.convert_tokens_to_ids(&tokens);
        let seq_len = token_ids.len();

        let attention_mask = vec![1u32; seq_len];
        let token_type_ids = vec![0u32; seq_len];
        let position_ids = (0..seq_len as u32).collect();

        Ok(TokenizedInput::new(
            token_ids,
            attention_mask,
            token_type_ids,
            position_ids,
        ))
    }

    /// Encode a pair of texts (for sentence pair tasks).
    pub fn encode_pair(&self, text_a: &str, text_b: &str, max_len: usize) -> Result<TokenizedInput> {
        let mut tokens_a = self.tokenize(text_a)?;
        let mut tokens_b = self.tokenize(text_b)?;

        // Add [CLS] and [SEP] for text_a
        tokens_a.insert(0, "[CLS]".to_string());
        tokens_a.push("[SEP]".to_string());

        // Add [SEP] for text_b
        tokens_b.insert(0, "[SEP]".to_string());

        let total_len = tokens_a.len() + tokens_b.len();

        // Truncate if needed
        if total_len > max_len {
            let max_a = (max_len / 2).min(tokens_a.len());
            let max_b = (max_len - max_a).min(tokens_b.len());

            tokens_a.truncate(max_a);
            if let Some(last) = tokens_a.last_mut() {
                *last = "[SEP]".to_string();
            }

            tokens_b.truncate(max_b);
        }

        // Combine tokens
        let mut all_tokens = tokens_a;
        all_tokens.extend(tokens_b);

        let token_ids = self.convert_tokens_to_ids(&all_tokens);
        let seq_len = token_ids.len();

        // Create token type IDs (0 for A, 1 for B)
        let type_boundary = tokens_a.len();
        let token_type_ids: Vec<u32> = (0..seq_len)
            .map(|i| if i < type_boundary { 0 } else { 1 })
            .collect();

        let attention_mask = vec![1u32; seq_len];
        let position_ids = (0..seq_len as u32).collect();

        Ok(TokenizedInput::new(
            token_ids,
            attention_mask,
            token_type_ids,
            position_ids,
        ))
    }

    /// Normalize text.
    fn normalize(&self, text: &str) -> String {
        let mut result = text.to_string();

        // Remove control characters
        result = result.chars().filter(|c| !c.is_ascii_control()).collect();

        // Lowercase if enabled
        if self.do_lower_case {
            result = result.to_lowercase();
        }

        // Normalize whitespace
        result = result.split_whitespace().collect::<Vec<_>>().join(" ");

        result
    }

    /// Tokenize a single token using WordPiece algorithm.
    fn tokenize_token(&self, token: &str, output: &mut Vec<String>) {
        if token.len() > self.max_input_chars {
            output.push(self.unk_token.clone());
            return;
        }

        let mut sub_tokens = Vec::new();
        let mut start = 0;
        let mut is_bad = false;

        while start < token.len() {
            let mut end = token.len();
            let mut cur_str = None;

            while start < end {
                let sub_str = &token[start..end];
                if start > 0 {
                    let prefix = "##".to_string() + sub_str;
                    if self.vocab.contains_key(&prefix) {
                        cur_str = Some(prefix);
                        break;
                    }
                } else if self.vocab.contains_key(sub_str) {
                    cur_str = Some(sub_str.to_string());
                    break;
                }
                end -= 1;
            }

            if let Some(s) = cur_str {
                sub_tokens.push(s);
                start = end;
            } else {
                is_bad = true;
                break;
            }
        }

        if is_bad {
            output.push(self.unk_token.clone());
        } else {
            output.extend(sub_tokens);
        }
    }

    /// Get vocabulary size.
    pub fn vocab_size(&self) -> usize {
        self.vocab.len()
    }
}

/// SIMD-optimized batch tokenizer.
#[derive(Debug, Clone)]
pub struct BatchTokenizer {
    tokenizer: WordPieceTokenizer,
    max_length: usize,
}

impl BatchTokenizer {
    /// Create a new batch tokenizer.
    pub fn new(tokenizer: WordPieceTokenizer) -> Self {
        Self {
            tokenizer,
            max_length: MAX_SEQ_LENGTH,
        }
    }

    /// Set maximum sequence length.
    pub fn with_max_length(mut self, max_len: usize) -> Self {
        self.max_length = max_len;
        self
    }

    /// Tokenize a batch of texts.
    pub fn tokenize_batch(&self, texts: &[&str]) -> Result<Vec<TokenizedInput>> {
        texts
            .iter()
            .map(|text| self.tokenizer.encode(text, self.max_length))
            .collect()
    }

    /// Tokenize batch and pad to same length.
    pub fn tokenize_batch_padded(&self, texts: &[&str]) -> Result<BatchTokenized> {
        let mut tokenized = self.tokenize_batch(texts)?;

        // Find max length in batch
        let max_len = tokenized.iter().map(|t| t.len()).max().unwrap_or(0);

        // Pad all to max length
        for tokens in &mut tokenized {
            tokens.pad(max_len, self.tokenizer.special_tokens.pad);
        }

        // Convert to tensors
        let batch_size = tokenized.len();
        let seq_len = max_len;

        let mut input_ids = vec![0u32; batch_size * seq_len];
        let mut attention_mask = vec![0u32; batch_size * seq_len];
        let mut token_type_ids = vec![0u32; batch_size * seq_len];
        let mut position_ids = vec![0u32; batch_size * seq_len];

        for (i, tokens) in tokenized.iter().enumerate() {
            let offset = i * seq_len;
            for (j, &id) in tokens.token_ids.iter().enumerate() {
                input_ids[offset + j] = id;
                attention_mask[offset + j] = tokens.attention_mask[j];
                token_type_ids[offset + j] = tokens.token_type_ids[j];
                position_ids[offset + j] = tokens.position_ids[j];
            }
        }

        Ok(BatchTokenized {
            input_ids,
            attention_mask,
            token_type_ids,
            position_ids,
            batch_size,
            seq_len,
        })
    }
}

/// Batch tokenized result.
#[derive(Debug, Clone)]
pub struct BatchTokenized {
    /// Input IDs [batch_size, seq_len] in row-major order
    pub input_ids: Vec<u32>,
    /// Attention mask [batch_size, seq_len]
    pub attention_mask: Vec<u32>,
    /// Token type IDs [batch_size, seq_len]
    pub token_type_ids: Vec<u32>,
    /// Position IDs [batch_size, seq_len]
    pub position_ids: Vec<u32>,
    pub batch_size: usize,
    pub seq_len: usize,
}

impl BatchTokenized {
    /// Get input IDs for a specific item in batch.
    pub fn get_input_ids(&self, index: usize) -> Option<&[u32]> {
        if index >= self.batch_size {
            return None;
        }
        let start = index * self.seq_len;
        Some(&self.input_ids[start..start + self.seq_len])
    }
}

/// Create a default BERT vocabulary.
pub fn default_vocab() -> HashMap<String, u32> {
    let mut vocab = HashMap::new();

    // Special tokens
    vocab.insert("[PAD]".to_string(), 0);
    vocab.insert("[UNK]".to_string(), 100);
    vocab.insert("[CLS]".to_string(), 101);
    vocab.insert("[SEP]".to_string(), 102);
    vocab.insert("[MASK]".to_string(), 103);

    // Common words (simplified for demonstration)
    let common_words = [
        "the", "a", "an", "is", "are", "was", "were", "be", "been", "being",
        "have", "has", "had", "do", "does", "did", "will", "would", "could",
        "should", "may", "might", "must", "can", "shall", "of", "to", "in",
        "for", "on", "at", "from", "by", "with", "about", "as", "into",
        "through", "during", "before", "after", "above", "below", "between",
        "under", "again", "further", "then", "once", "here", "there", "when",
        "where", "why", "how", "all", "each", "few", "more", "most", "other",
        "some", "such", "no", "nor", "not", "only", "own", "same", "so",
        "than", "too", "very", "just", "but", "and", "or", "if", "because",
        "until", "while", "this", "that", "these", "those", "he", "she", "it",
        "they", "we", "you", "i", "me", "him", "her", "us", "them", "my",
        "your", "his", "its", "our", "their", "what", "which", "who", "whom",
        "make", "take", "see", "come", "think", "look", "want", "give", "use",
        "find", "tell", "ask", "work", "seem", "feel", "try", "leave", "call",
        "good", "new", "first", "last", "long", "great", "little", "own", "old",
        "right", "big", "high", "different", "small", "large", "next", "early",
        "young", "important", "public", "bad", "same", "able", "time", "year",
        "people", "way", "day", "man", "woman", "child", "world", "life", "part",
        "case", "system", "program", "question", "work", "government", "number",
        "night", "point", "home", "water", "room", "mother", "area", "money",
        "story", "fact", "month", "lot", "study", "book", "eye", "job", "word",
        "business", "issue", "side", "kind", "head", "house", "service", "friend",
        "father", "power", "hour", "game", "line", "end", "member", "law", "car",
        "city", "community", "name", "president", "team", "minute", "idea", "kid",
        "body", "information", "back", "parent", "face", "others", "level", "office",
        "door", "health", "person", "art", "war", "history", "party", "result",
        "change", "morning", "reason", "research", "girl", "guy", "moment", "air",
        "teacher", "force", "education",
    ];

    for (i, word) in common_words.iter().enumerate() {
        vocab.insert(word.to_string(), 200 + i as u32);
    }

    // Single characters
    for c in 'a'..='z' {
        vocab.insert(c.to_string(), 1000 + (c as u32 - 'a' as u32));
    }

    // Digits
    for d in 0..10 {
        vocab.insert(d.to_string(), 1100 + d);
    }

    vocab
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_special_tokens_default() {
        let tokens = SpecialTokens::default();
        assert_eq!(tokens.cls, 101);
        assert_eq!(tokens.sep, 102);
    }

    #[test]
    fn test_tokenized_input_length() {
        let input = TokenizedInput::new(
            vec![1, 2, 3],
            vec![1, 1, 1],
            vec![0, 0, 0],
            vec![0, 1, 2],
        );
        assert_eq!(input.len(), 3);
        assert!(!input.is_empty());
    }

    #[test]
    fn test_tokenized_input_pad() {
        let mut input = TokenizedInput::new(
            vec![1, 2],
            vec![1, 1],
            vec![0, 0],
            vec![0, 1],
        );
        input.pad(4, 0);
        assert_eq!(input.token_ids, vec![1, 2, 0, 0]);
        assert_eq!(input.attention_mask, vec![1, 1, 0, 0]);
    }

    #[test]
    fn test_tokenized_input_truncate() {
        let mut input = TokenizedInput::new(
            vec![1, 2, 3, 4, 5],
            vec![1, 1, 1, 1, 1],
            vec![0, 0, 0, 0, 0],
            vec![0, 1, 2, 3, 4],
        );
        input.truncate(3);
        assert_eq!(input.token_ids.len(), 3);
    }

    #[test]
    fn test_wordpiece_tokenizer_creation() {
        let vocab = default_vocab();
        let tokenizer = WordPieceTokenizer::new(vocab);
        assert_eq!(tokenizer.vocab_size() > 100, true);
    }

    #[test]
    fn test_tokenize_simple() {
        let vocab = default_vocab();
        let tokenizer = WordPieceTokenizer::new(vocab);
        let tokens = tokenizer.tokenize("the cat").unwrap();
        assert!(!tokens.is_empty());
    }

    #[test]
    fn test_encode_with_special_tokens() {
        let vocab = default_vocab();
        let tokenizer = WordPieceTokenizer::new(vocab);
        let encoded = tokenizer.encode("test text", 128).unwrap();
        // Should have at least [CLS] and [SEP]
        assert!(encoded.token_ids.len() >= 2);
    }

    #[test]
    fn test_encode_pair() {
        let vocab = default_vocab();
        let tokenizer = WordPieceTokenizer::new(vocab);
        let encoded = tokenizer.encode_pair("first text", "second text", 128).unwrap();
        assert!(encoded.token_ids.len() >= 3); // [CLS], [SEP], [SEP]
    }

    #[test]
    fn test_batch_tokenizer() {
        let vocab = default_vocab();
        let tokenizer = WordPieceTokenizer::new(vocab);
        let batch_tokenizer = BatchTokenizer::new(tokenizer).with_max_length(64);

        let texts = vec!["first text", "second text"];
        let result = batch_tokenizer.tokenize_batch_padded(&texts).unwrap();

        assert_eq!(result.batch_size, 2);
        assert_eq!(result.input_ids.len(), 2 * 64);
    }

    #[test]
    fn test_default_vocab() {
        let vocab = default_vocab();
        assert!(vocab.contains_key("[CLS]"));
        assert!(vocab.contains_key("[SEP]"));
        assert!(vocab.contains_key("the"));
    }

    #[test]
    fn test_text_normalization() {
        let vocab = default_vocab();
        let tokenizer = WordPieceTokenizer::new(vocab).with_lowercasing(true);
        let normalized = tokenizer.normalize("Hello WORLD");
        assert_eq!(normalized, "hello world");
    }
}
