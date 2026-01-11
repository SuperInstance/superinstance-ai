//! Error types for the embedding Wasm module.
//!
//! This module defines all error types that can occur during embedding generation,
//! including model loading, tokenization, and inference errors.

use std::fmt;
use wasm_bindgen::JsError;

/// Result type alias for embedding operations.
pub type Result<T> = std::result::Result<T, EmbeddingError>;

/// Main error type for embedding generation.
#[derive(Debug, Clone)]
pub enum EmbeddingError {
    /// Error occurred during model initialization.
    ModelInit(String),

    /// Model file could not be loaded.
    ModelLoad(String),

    /// Tokenization error.
    Tokenization(String),

    /// Inference error during embedding generation.
    Inference(String),

    /// Invalid input text.
    InvalidInput(String),

    /// Model not available (using fallback).
    ModelUnavailable(String),

    /// Buffer size exceeded.
    BufferOverflow(String),

    /// WebGPU error.
    GPU(String),

    /// Network error loading model.
    Network(String),

    /// Generic error with message.
    Generic(String),
}

impl fmt::Display for EmbeddingError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            EmbeddingError::ModelInit(msg) => write!(f, "Model initialization error: {}", msg),
            EmbeddingError::ModelLoad(msg) => write!(f, "Model load error: {}", msg),
            EmbeddingError::Tokenization(msg) => write!(f, "Tokenization error: {}", msg),
            EmbeddingError::Inference(msg) => write!(f, "Inference error: {}", msg),
            EmbeddingError::InvalidInput(msg) => write!(f, "Invalid input: {}", msg),
            EmbeddingError::ModelUnavailable(msg) => write!(f, "Model unavailable: {}", msg),
            EmbeddingError::BufferOverflow(msg) => write!(f, "Buffer overflow: {}", msg),
            EmbeddingError::GPU(msg) => write!(f, "GPU error: {}", msg),
            EmbeddingError::Network(msg) => write!(f, "Network error: {}", msg),
            EmbeddingError::Generic(msg) => write!(f, "Error: {}", msg),
        }
    }
}

impl std::error::Error for EmbeddingError {}

impl From<anyhow::Error> for EmbeddingError {
    fn from(err: anyhow::Error) -> Self {
        EmbeddingError::Generic(err.to_string())
    }
}

impl From<EmbeddingError> for JsError {
    fn from(err: EmbeddingError) -> Self {
        JsError::new(&err.to_string())
    }
}

/// Error codes for JavaScript interop.
#[derive(Debug, Clone, Copy)]
#[repr(i32)]
pub enum ErrorCode {
    /// No error.
    Success = 0,
    /// Model initialization failed.
    ModelInit = 1,
    /// Model loading failed.
    ModelLoad = 2,
    /// Tokenization failed.
    Tokenization = 3,
    /// Inference failed.
    Inference = 4,
    /// Invalid input.
    InvalidInput = 5,
    /// Model not available.
    ModelUnavailable = 6,
    /// Buffer overflow.
    BufferOverflow = 7,
    /// GPU error.
    GPU = 8,
    /// Network error.
    Network = 9,
    /// Unknown error.
    Unknown = 99,
}

impl EmbeddingError {
    /// Get the error code for this error.
    pub fn code(&self) -> ErrorCode {
        match self {
            EmbeddingError::ModelInit(_) => ErrorCode::ModelInit,
            EmbeddingError::ModelLoad(_) => ErrorCode::ModelLoad,
            EmbeddingError::Tokenization(_) => ErrorCode::Tokenization,
            EmbeddingError::Inference(_) => ErrorCode::Inference,
            EmbeddingError::InvalidInput(_) => ErrorCode::InvalidInput,
            EmbeddingError::ModelUnavailable(_) => ErrorCode::ModelUnavailable,
            EmbeddingError::BufferOverflow(_) => ErrorCode::BufferOverflow,
            EmbeddingError::GPU(_) => ErrorCode::GPU,
            EmbeddingError::Network(_) => ErrorCode::Network,
            EmbeddingError::Generic(_) => ErrorCode::Unknown,
        }
    }

    /// Check if this error should trigger fallback embedding.
    pub fn should_fallback(&self) -> bool {
        matches!(
            self,
            EmbeddingError::ModelInit(_) | EmbeddingError::ModelLoad(_) | EmbeddingError::ModelUnavailable(_)
        )
    }

    /// Check if this error is recoverable (retry might succeed).
    pub fn is_recoverable(&self) -> bool {
        matches!(
            self,
            EmbeddingError::Network(_) | EmbeddingError::GPU(_) | EmbeddingError::BufferOverflow(_)
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_error_codes() {
        let err = EmbeddingError::Tokenization("test".to_string());
        assert_eq!(err.code(), ErrorCode::Tokenization);
    }

    #[test]
    fn test_should_fallback() {
        assert!(EmbeddingError::ModelInit("test".to_string()).should_fallback());
        assert!(EmbeddingError::ModelLoad("test".to_string()).should_fallback());
        assert!(!EmbeddingError::Tokenization("test".to_string()).should_fallback());
    }

    #[test]
    fn test_is_recoverable() {
        assert!(EmbeddingError::Network("test".to_string()).is_recoverable());
        assert!(!EmbeddingError::InvalidInput("test".to_string()).is_recoverable());
    }
}
