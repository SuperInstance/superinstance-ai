// distance.rs - Distance metrics for vector similarity search

/// Distance metric type
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum DistanceMetric {
    /// Euclidean distance (L2): sqrt(sum((a - b)^2))
    Euclidean,

    /// Cosine distance: 1 - cos_similarity
    /// Cosine similarity: dot(a, b) / (||a|| * ||b||)
    Cosine,

    /// Dot product similarity: sum(a * b)
    /// Higher values mean more similar (not a true distance)
    DotProduct,

    /// Manhattan distance (L1): sum(|a - b|)
    Manhattan,
}

impl DistanceMetric {
    /// Check if this metric is a distance (lower is better) or similarity (higher is better)
    pub fn is_distance_metric(&self) -> bool {
        !matches!(self, DistanceMetric::DotProduct)
    }

    /// Get the default distance for "no match"
    pub fn worst_value(&self) -> f32 {
        match self {
            DistanceMetric::Euclidean => f32::MAX,
            DistanceMetric::Cosine => 2.0,  // Max cosine distance is 2 (for opposite vectors)
            DistanceMetric::DotProduct => f32::MIN,
            DistanceMetric::Manhattan => f32::MAX,
        }
    }
}

/// Calculate Euclidean distance between two vectors
///
/// sqrt(sum((a - b)^2))
#[inline]
pub fn euclidean_distance(a: &[f32], b: &[f32]) -> f32 {
    debug_assert_eq!(
        a.len(),
        b.len(),
        "Vectors must have same dimension for Euclidean distance"
    );

    let mut sum = 0.0f32;
    let len = a.len();

    // Unroll loop for better performance
    let mut i = 0;
    while i + 4 <= len {
        let diff0 = a[i] - b[i];
        let diff1 = a[i + 1] - b[i + 1];
        let diff2 = a[i + 2] - b[i + 2];
        let diff3 = a[i + 3] - b[i + 3];

        sum += diff0 * diff0 + diff1 * diff1 + diff2 * diff2 + diff3 * diff3;
        i += 4;
    }

    while i < len {
        let diff = a[i] - b[i];
        sum += diff * diff;
        i += 1;
    }

    sum.sqrt()
}

/// Calculate squared Euclidean distance (faster, preserves ordering)
#[inline]
pub fn euclidean_distance_squared(a: &[f32], b: &[f32]) -> f32 {
    debug_assert_eq!(
        a.len(),
        b.len(),
        "Vectors must have same dimension"
    );

    let mut sum = 0.0f32;
    let len = a.len();

    let mut i = 0;
    while i + 4 <= len {
        let diff0 = a[i] - b[i];
        let diff1 = a[i + 1] - b[i + 1];
        let diff2 = a[i + 2] - b[i + 2];
        let diff3 = a[i + 3] - b[i + 3];

        sum += diff0 * diff0 + diff1 * diff1 + diff2 * diff2 + diff3 * diff3;
        i += 4;
    }

    while i < len {
        let diff = a[i] - b[i];
        sum += diff * diff;
        i += 1;
    }

    sum
}

/// Calculate cosine distance between two vectors
///
/// cos_distance = 1 - (dot(a, b) / (||a|| * ||b||))
/// Result is in [0, 2], where 0 means identical direction
#[inline]
pub fn cosine_distance(a: &[f32], b: &[f32]) -> f32 {
    debug_assert_eq!(
        a.len(),
        b.len(),
        "Vectors must have same dimension for cosine distance"
    );

    let mut dot_product = 0.0f32;
    let mut norm_a = 0.0f32;
    let mut norm_b = 0.0f32;

    let len = a.len();

    let mut i = 0;
    while i + 4 <= len {
        dot_product += a[i] * b[i] + a[i + 1] * b[i + 1] + a[i + 2] * b[i + 2] + a[i + 3] * b[i + 3];
        norm_a += a[i] * a[i] + a[i + 1] * a[i + 1] + a[i + 2] * a[i + 2] + a[i + 3] * a[i + 3];
        norm_b += b[i] * b[i] + b[i + 1] * b[i + 1] + b[i + 2] * b[i + 2] + b[i + 3] * b[i + 3];
        i += 4;
    }

    while i < len {
        dot_product += a[i] * b[i];
        norm_a += a[i] * a[i];
        norm_b += b[i] * b[i];
        i += 1;
    }

    let norm_product = (norm_a * norm_b).sqrt();

    if norm_product > 0.0 {
        1.0 - (dot_product / norm_product)
    } else {
        // Both vectors are zero
        0.0
    }
}

/// Calculate cosine similarity between two vectors
///
/// Result is in [-1, 1], where 1 means identical direction
#[inline]
pub fn cosine_similarity(a: &[f32], b: &[f32]) -> f32 {
    1.0 - cosine_distance(a, b)
}

/// Calculate dot product between two vectors
#[inline]
pub fn dot_product(a: &[f32], b: &[f32]) -> f32 {
    debug_assert_eq!(
        a.len(),
        b.len(),
        "Vectors must have same dimension for dot product"
    );

    let mut result = 0.0f32;
    let len = a.len();

    let mut i = 0;
    while i + 4 <= len {
        result += a[i] * b[i] + a[i + 1] * b[i + 1] + a[i + 2] * b[i + 2] + a[i + 3] * b[i + 3];
        i += 4;
    }

    while i < len {
        result += a[i] * b[i];
        i += 1;
    }

    result
}

/// Calculate Manhattan (L1) distance between two vectors
#[inline]
pub fn manhattan_distance(a: &[f32], b: &[f32]) -> f32 {
    debug_assert_eq!(
        a.len(),
        b.len(),
        "Vectors must have same dimension for Manhattan distance"
    );

    let mut sum = 0.0f32;
    let len = a.len();

    let mut i = 0;
    while i + 4 <= len {
        sum += (a[i] - b[i]).abs()
            + (a[i + 1] - b[i + 1]).abs()
            + (a[i + 2] - b[i + 2]).abs()
            + (a[i + 3] - b[i + 3]).abs();
        i += 4;
    }

    while i < len {
        sum += (a[i] - b[i]).abs();
        i += 1;
    }

    sum
}

/// Calculate distance between two vectors using the specified metric
#[inline]
pub fn distance(a: &[f32], b: &[f32], metric: DistanceMetric) -> f32 {
    match metric {
        DistanceMetric::Euclidean => euclidean_distance(a, b),
        DistanceMetric::Cosine => cosine_distance(a, b),
        DistanceMetric::DotProduct => dot_product(a, b),
        DistanceMetric::Manhattan => manhattan_distance(a, b),
    }
}

/// Normalize a vector to unit length (L2 normalization)
///
/// Returns a new vector with ||v|| = 1
#[inline]
pub fn normalize(v: &[f32]) -> Vec<f32> {
    let mut norm = 0.0f32;
    let len = v.len();

    let mut i = 0;
    while i + 4 <= len {
        norm += v[i] * v[i] + v[i + 1] * v[i + 1] + v[i + 2] * v[i + 2] + v[i + 3] * v[i + 3];
        i += 4;
    }

    while i < len {
        norm += v[i] * v[i];
        i += 1;
    }

    let scale = if norm > 0.0 { 1.0 / norm.sqrt() } else { 0.0 };

    let mut result = Vec::with_capacity(len);
    for &val in v {
        result.push(val * scale);
    }

    result
}

/// Calculate L2 norm of a vector
#[inline]
pub fn l2_norm(v: &[f32]) -> f32 {
    let mut sum = 0.0f32;
    let len = v.len();

    let mut i = 0;
    while i + 4 <= len {
        sum += v[i] * v[i] + v[i + 1] * v[i + 1] + v[i + 2] * v[i + 2] + v[i + 3] * v[i + 3];
        i += 4;
    }

    while i < len {
        sum += v[i] * v[i];
        i += 1;
    }

    sum.sqrt()
}

/// Compare two distances based on the metric type
///
/// Returns true if a is "better" than b (closer for distance, higher for similarity)
#[inline]
pub fn is_better_distance(a: f32, b: f32, metric: DistanceMetric) -> bool {
    if metric.is_distance_metric() {
        a < b  // Lower is better
    } else {
        a > b  // Higher is better (similarity)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_euclidean_distance() {
        let a = vec![1.0, 2.0, 3.0];
        let b = vec![4.0, 5.0, 6.0];
        // sqrt((4-1)^2 + (5-2)^2 + (6-3)^2) = sqrt(9+9+9) = sqrt(27) ≈ 5.196
        let dist = euclidean_distance(&a, &b);
        assert!((dist - 5.196).abs() < 0.01);
    }

    #[test]
    fn test_euclidean_distance_same() {
        let a = vec![1.0, 2.0, 3.0];
        let b = vec![1.0, 2.0, 3.0];
        assert_eq!(euclidean_distance(&a, &b), 0.0);
    }

    #[test]
    fn test_cosine_distance_same() {
        let a = vec![1.0, 2.0, 3.0];
        let b = vec![1.0, 2.0, 3.0];
        // Same vectors have cosine distance 0
        assert_eq!(cosine_distance(&a, &b), 0.0);
    }

    #[test]
    fn test_cosine_distance_opposite() {
        let a = vec![1.0, 0.0, 0.0];
        let b = vec![-1.0, 0.0, 0.0];
        // Opposite vectors have cosine distance 2
        assert_eq!(cosine_distance(&a, &b), 2.0);
    }

    #[test]
    fn test_cosine_similarity_perpendicular() {
        let a = vec![1.0, 0.0];
        let b = vec![0.0, 1.0];
        // Perpendicular vectors have cosine similarity 0
        assert_eq!(cosine_similarity(&a, &b), 0.0);
    }

    #[test]
    fn test_dot_product() {
        let a = vec![1.0, 2.0, 3.0];
        let b = vec![4.0, 5.0, 6.0];
        // 1*4 + 2*5 + 3*6 = 4 + 10 + 18 = 32
        assert_eq!(dot_product(&a, &b), 32.0);
    }

    #[test]
    fn test_manhattan_distance() {
        let a = vec![1.0, 2.0, 3.0];
        let b = vec![4.0, 5.0, 6.0];
        // |4-1| + |5-2| + |6-3| = 3 + 3 + 3 = 9
        assert_eq!(manhattan_distance(&a, &b), 9.0);
    }

    #[test]
    fn test_normalize() {
        let v = vec![3.0, 4.0];
        let normalized = normalize(&v);
        // Norm is 5, so normalized should be [0.6, 0.8]
        assert_eq!(normalized[0], 0.6);
        assert_eq!(normalized[1], 0.8);
        assert_eq!(l2_norm(&normalized), 1.0);
    }

    #[test]
    fn test_l2_norm() {
        let v = vec![3.0, 4.0];
        assert_eq!(l2_norm(&v), 5.0);
    }

    #[test]
    fn test_is_better_distance() {
        // For distance metrics, lower is better
        assert!(is_better_distance(0.1, 0.5, DistanceMetric::Euclidean));
        assert!(!is_better_distance(0.5, 0.1, DistanceMetric::Euclidean));

        // For similarity metrics, higher is better
        assert!(is_better_distance(0.9, 0.5, DistanceMetric::DotProduct));
        assert!(!is_better_distance(0.5, 0.9, DistanceMetric::DotProduct));
    }
}
