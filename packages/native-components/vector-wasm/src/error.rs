// error.rs - Error types for vector-wasm

use std::fmt;

/// Error types for vector search operations
#[derive(Debug, Clone, PartialEq)]
pub enum VectorError {
    /// The dimension of the vector does not match the index dimension
    DimensionMismatch {
        expected: usize,
        actual: usize,
    },

    /// The index is empty
    EmptyIndex,

    /// The requested number of results (k) is larger than the index size
    InvalidK {
        requested: usize,
        available: usize,
    },

    /// Invalid parameter value
    InvalidParameter {
        parameter: String,
        value: String,
        reason: String,
    },

    /// Vector ID not found
    NotFound(String),

    /// Vector already exists
    AlreadyExists(String),

    /// Serialization/deserialization error
    SerializationError(String),

    /// Generic error with message
    Generic(String),
}

impl fmt::Display for VectorError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            VectorError::DimensionMismatch { expected, actual } => {
                write!(
                    f,
                    "Dimension mismatch: expected {}, got {}",
                    expected, actual
                )
            }
            VectorError::EmptyIndex => {
                write!(f, "Cannot search empty index")
            }
            VectorError::InvalidK { requested, available } => {
                write!(
                    f,
                    "Invalid k: requested {} results, but only {} vectors available",
                    requested, available
                )
            }
            VectorError::InvalidParameter {
                parameter,
                value,
                reason,
            } => {
                write!(
                    f,
                    "Invalid parameter '{}': value {} - {}",
                    parameter, value, reason
                )
            }
            VectorError::NotFound(id) => {
                write!(f, "Vector with id '{}' not found", id)
            }
            VectorError::AlreadyExists(id) => {
                write!(f, "Vector with id '{}' already exists", id)
            }
            VectorError::SerializationError(msg) => {
                write!(f, "Serialization error: {}", msg)
            }
            VectorError::Generic(msg) => {
                write!(f, "{}", msg)
            }
        }
    }
}

impl std::error::Error for VectorError {}

/// Result type for vector operations
pub type Result<T> = std::result::Result<T, VectorError>;

/// Convert VectorError to a JavaScript-compatible error message
impl VectorError {
    pub fn to_js_error(&self) -> String {
        format!("VectorError: {}", self)
    }

    pub fn error_code(&self) -> u32 {
        match self {
            VectorError::DimensionMismatch { .. } => 1001,
            VectorError::EmptyIndex => 1002,
            VectorError::InvalidK { .. } => 1003,
            VectorError::InvalidParameter { .. } => 1004,
            VectorError::NotFound(_) => 1005,
            VectorError::AlreadyExists(_) => 1006,
            VectorError::SerializationError(_) => 1007,
            VectorError::Generic(_) => 1000,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_dimension_mismatch_display() {
        let err = VectorError::DimensionMismatch {
            expected: 1536,
            actual: 512,
        };
        assert_eq!(
            err.to_string(),
            "Dimension mismatch: expected 1536, got 512"
        );
    }

    #[test]
    fn test_not_found_display() {
        let err = VectorError::NotFound("test-id".to_string());
        assert_eq!(err.to_string(), "Vector with id 'test-id' not found");
    }

    #[test]
    fn test_error_codes() {
        assert_eq!(VectorError::EmptyIndex.error_code(), 1002);
        assert_eq!(VectorError::NotFound("x".to_string()).error_code(), 1005);
    }
}
