//! Utility functions for embedding operations.
//!
//! This module provides SIMD-accelerated vector operations and utility functions
//! for working with embeddings efficiently.

use crate::error::{EmbeddingError, Result};
use wide::{f32x8, f32x4};

/// Dot product of two vectors using SIMD where available.
pub fn dot_product(a: &[f32], b: &[f32]) -> Result<f32> {
    if a.len() != b.len() {
        return Err(EmbeddingError::InvalidInput(
            "Vector dimensions must match".to_string(),
        ));
    }

    // Use SIMD for chunks of 8
    let mut sum = f32x8::splat(0.0);
    let mut i = 0;

    // Process 8 elements at a time
    while i + 8 <= a.len() {
        let a_vec = f32x8::from_slice(&a[i..i + 8]);
        let b_vec = f32x8::from_slice(&b[i..i + 8]);
        sum = sum + a_vec * b_vec;
        i += 8;
    }

    // Sum the SIMD result
    let mut result = sum.extract(0)
        + sum.extract(1)
        + sum.extract(2)
        + sum.extract(3)
        + sum.extract(4)
        + sum.extract(5)
        + sum.extract(6)
        + sum.extract(7);

    // Handle remaining elements
    while i < a.len() {
        result += a[i] * b[i];
        i += 1;
    }

    Ok(result)
}

/// Vector addition using SIMD.
pub fn vec_add(a: &[f32], b: &[f32], result: &mut [f32]) -> Result<()> {
    if a.len() != b.len() || a.len() != result.len() {
        return Err(EmbeddingError::InvalidInput(
            "Vector dimensions must match".to_string(),
        ));
    }

    let mut i = 0;

    // Process 8 elements at a time
    while i + 8 <= a.len() {
        let a_vec = f32x8::from_slice(&a[i..i + 8]);
        let b_vec = f32x8::from_slice(&b[i..i + 8]);
        let sum = a_vec + b_vec;
        sum.copy_to_slice(&mut result[i..i + 8]);
        i += 8;
    }

    // Handle remaining elements
    while i < a.len() {
        result[i] = a[i] + b[i];
        i += 1;
    }

    Ok(())
}

/// Vector subtraction using SIMD.
pub fn vec_sub(a: &[f32], b: &[f32], result: &mut [f32]) -> Result<()> {
    if a.len() != b.len() || a.len() != result.len() {
        return Err(EmbeddingError::InvalidInput(
            "Vector dimensions must match".to_string(),
        ));
    }

    let mut i = 0;

    // Process 8 elements at a time
    while i + 8 <= a.len() {
        let a_vec = f32x8::from_slice(&a[i..i + 8]);
        let b_vec = f32x8::from_slice(&b[i..i + 8]);
        let diff = a_vec - b_vec;
        diff.copy_to_slice(&mut result[i..i + 8]);
        i += 8;
    }

    // Handle remaining elements
    while i < a.len() {
        result[i] = a[i] - b[i];
        i += 1;
    }

    Ok(())
}

/// Scalar multiplication of a vector using SIMD.
pub fn vec_scalar_mul(vec: &[f32], scalar: f32, result: &mut [f32]) -> Result<()> {
    if vec.len() != result.len() {
        return Err(EmbeddingError::InvalidInput(
            "Vector dimensions must match".to_string(),
        ));
    }

    let scalar_vec = f32x8::splat(scalar);
    let mut i = 0;

    // Process 8 elements at a time
    while i + 8 <= vec.len() {
        let v = f32x8::from_slice(&vec[i..i + 8]);
        let mul = v * scalar_vec;
        mul.copy_to_slice(&mut result[i..i + 8]);
        i += 8;
    }

    // Handle remaining elements
    while i < vec.len() {
        result[i] = vec[i] * scalar;
        i += 1;
    }

    Ok(())
}

/// Manhattan distance (L1 norm) between two vectors.
pub fn manhattan_distance(a: &[f32], b: &[f32]) -> Result<f32> {
    if a.len() != b.len() {
        return Err(EmbeddingError::InvalidInput(
            "Vector dimensions must match".to_string(),
        ));
    }

    let mut sum = 0.0f32;
    let mut i = 0;

    // Use SIMD for chunks of 8
    while i + 8 <= a.len() {
        let a_vec = f32x8::from_slice(&a[i..i + 8]);
        let b_vec = f32x8::from_slice(&b[i..i + 8]);
        let diff = (a_vec - b_vec).abs();
        let arr: [f32; 8] = diff.into();
        sum += arr.iter().sum::<f32>();
        i += 8;
    }

    // Handle remaining elements
    while i < a.len() {
        sum += (a[i] - b[i]).abs();
        i += 1;
    }

    Ok(sum)
}

/// Chebyshev distance (L-infinity norm) between two vectors.
pub fn chebyshev_distance(a: &[f32], b: &[f32]) -> Result<f32> {
    if a.len() != b.len() {
        return Err(EmbeddingError::InvalidInput(
            "Vector dimensions must match".to_string(),
        ));
    }

    let mut max_diff = 0.0f32;
    let mut i = 0;

    // Use SIMD for chunks of 8
    while i + 8 <= a.len() {
        let a_vec = f32x8::from_slice(&a[i..i + 8]);
        let b_vec = f32x8::from_slice(&b[i..i + 8]);
        let diff = (a_vec - b_vec).abs();
        let arr: [f32; 8] = diff.into();
        for &val in arr.iter() {
            max_diff = max_diff.max(val);
        }
        i += 8;
    }

    // Handle remaining elements
    while i < a.len() {
        max_diff = max_diff.max((a[i] - b[i]).abs());
        i += 1;
    }

    Ok(max_diff)
}

/// Minkowski distance between two vectors (generalized Lp distance).
pub fn minkowski_distance(a: &[f32], b: &[f32], p: f32) -> Result<f32> {
    if a.len() != b.len() {
        return Err(EmbeddingError::InvalidInput(
            "Vector dimensions must match".to_string(),
        ));
    }
    if p <= 0.0 {
        return Err(EmbeddingError::InvalidInput("p must be positive".to_string()));
    }

    let mut sum = 0.0f32;
    for i in 0..a.len() {
        sum += (a[i] - b[i]).abs().powf(p);
    }

    Ok(sum.powf(1.0 / p))
}

/// Pearson correlation coefficient between two vectors.
pub fn pearson_correlation(a: &[f32], b: &[f32]) -> Result<f32> {
    if a.len() != b.len() || a.len() < 2 {
        return Err(EmbeddingError::InvalidInput(
            "Vectors must have at least 2 elements".to_string(),
        ));
    }

    let n = a.len() as f32;

    // Calculate means
    let mean_a: f32 = a.iter().sum::<f32>() / n;
    let mean_b: f32 = b.iter().sum::<f32>() / n;

    // Calculate covariance and standard deviations
    let mut covariance = 0.0f32;
    let mut var_a = 0.0f32;
    let mut var_b = 0.0f32;

    for i in 0..a.len() {
        let diff_a = a[i] - mean_a;
        let diff_b = b[i] - mean_b;
        covariance += diff_a * diff_b;
        var_a += diff_a * diff_a;
        var_b += diff_b * diff_b;
    }

    let denominator = var_a.sqrt() * var_b.sqrt();
    if denominator < 1e-10 {
        return Ok(0.0);
    }

    Ok(covariance / denominator)
}

/// Vector normalization using SIMD.
pub fn l2_normalize_in_place(vec: &mut [f32]) {
    let mut sum_sq = f32x8::splat(0.0);
    let mut i = 0;

    // Process 8 elements at a time
    while i + 8 <= vec.len() {
        let v = f32x8::from_slice(&vec[i..i + 8]);
        sum_sq = sum_sq + v * v;
        i += 8;
    }

    // Sum the SIMD result
    let mut result = sum_sq.extract(0)
        + sum_sq.extract(1)
        + sum_sq.extract(2)
        + sum_sq.extract(3)
        + sum_sq.extract(4)
        + sum_sq.extract(5)
        + sum_sq.extract(6)
        + sum_sq.extract(7);

    // Handle remaining elements
    while i < vec.len() {
        result += vec[i] * vec[i];
        i += 1;
    }

    let norm = result.sqrt();
    if norm > 1e-6 {
        let inv_norm = 1.0 / norm;
        let scalar_vec = f32x8::splat(inv_norm);
        let mut i = 0;

        // Process 8 elements at a time
        while i + 8 <= vec.len() {
            let v = f32x8::from_slice(&vec[i..i + 8]);
            let mul = v * scalar_vec;
            mul.copy_to_slice(&mut vec[i..i + 8]);
            i += 8;
        }

        // Handle remaining elements
        while i < vec.len() {
            vec[i] *= inv_norm;
            i += 1;
        }
    }
}

/// L1 normalize a vector in place.
pub fn l1_normalize_in_place(vec: &mut [f32]) {
    let mut sum = 0.0f32;
    for &v in vec.iter() {
        sum += v.abs();
    }

    if sum > 1e-6 {
        let inv_sum = 1.0 / sum;
        for v in vec.iter_mut() {
            *v *= inv_sum;
        }
    }
}

/// Max normalize a vector in place.
pub fn max_normalize_in_place(vec: &mut [f32]) {
    let max_val = vec.iter().fold(0.0f32, |a, &b| a.max(b.abs()));
    if max_val > 1e-6 {
        let inv_max = 1.0 / max_val;
        for v in vec.iter_mut() {
            *v *= inv_max;
        }
    }
}

/// Softmax normalization of a vector.
pub fn softmax(vec: &mut [f32]) {
    // Find max for numerical stability
    let max_val = vec.iter().fold(f32::NEG_INFINITY, |a, &b| a.max(b));

    // Calculate exp and sum
    let mut sum = 0.0f32;
    for v in vec.iter_mut() {
        *v = (*v - max_val).exp();
        sum += *v;
    }

    // Normalize
    if sum > 1e-6 {
        let inv_sum = 1.0 / sum;
        for v in vec.iter_mut() {
            *v *= inv_sum;
        }
    }
}

/// Weighted average of multiple embeddings.
pub fn weighted_average(embeddings: &[Vec<f32>], weights: &[f32]) -> Result<Vec<f32>> {
    if embeddings.is_empty() {
        return Err(EmbeddingError::InvalidInput(
            "At least one embedding required".to_string(),
        ));
    }
    if embeddings.len() != weights.len() {
        return Err(EmbeddingError::InvalidInput(
            "Number of embeddings must match number of weights".to_string(),
        ));
    }

    let dim = embeddings[0].len();
    if !embeddings.iter().all(|e| e.len() == dim) {
        return Err(EmbeddingError::InvalidInput(
            "All embeddings must have the same dimension".to_string(),
        ));
    }

    let mut result = vec![0.0f32; dim];
    let weight_sum: f32 = weights.iter().sum();

    if weight_sum.abs() < 1e-6 {
        return Err(EmbeddingError::InvalidInput(
            "Weight sum cannot be zero".to_string(),
        ));
    }

    for (embedding, &weight) in embeddings.iter().zip(weights.iter()) {
        for (i, &val) in embedding.iter().enumerate() {
            result[i] += val * weight;
        }
    }

    // Normalize by weight sum
    for v in result.iter_mut() {
        *v /= weight_sum;
    }

    Ok(result)
}

/// Concatenate multiple embeddings.
pub fn concat_embeddings(embeddings: &[Vec<f32>]) -> Result<Vec<f32>> {
    if embeddings.is_empty() {
        return Err(EmbeddingError::InvalidInput(
            "At least one embedding required".to_string(),
        ));
    }

    let total_dim = embeddings.iter().map(|e| e.len()).sum();
    let mut result = Vec::with_capacity(total_dim);

    for embedding in embeddings {
        result.extend(embedding);
    }

    Ok(result)
}

/// Apply a projection matrix to an embedding.
pub fn apply_projection(embedding: &[f32], projection: &[f32], output_dim: usize) -> Vec<f32> {
    let mut result = vec![0.0f32; output_dim];
    let input_dim = embedding.len();

    for i in 0..output_dim {
        let mut sum = 0.0;
        for j in 0..input_dim {
            let idx = i * input_dim + j;
            if idx < projection.len() {
                sum += embedding[j] * projection[idx];
            }
        }
        result[i] = sum;
    }

    result
}

/// Quantize an embedding to lower precision (int8).
pub fn quantize_i8(embedding: &[f32], scale: f32) -> Vec<i8> {
    embedding
        .iter()
        .map(|&v| {
            let scaled = v / scale;
            scaled.clamp(-128.0, 127.0) as i8
        })
        .collect()
}

/// Dequantize an int8 embedding back to f32.
pub fn dequantize_i8(quantized: &[i8], scale: f32) -> Vec<f32> {
    quantized.iter().map(|&v| v as f32 * scale).collect()
}

/// Hamming distance between two binary vectors (represented as bytes).
pub fn hamming_distance(a: &[u8], b: &[u8]) -> Result<usize> {
    if a.len() != b.len() {
        return Err(EmbeddingError::InvalidInput(
            "Vector dimensions must match".to_string(),
        ));
    }

    Ok(a.iter()
        .zip(b.iter())
        .map(|(&x, &y)| (x ^ y).count_ones() as usize)
        .sum())
}

/// Jaccard similarity between two binary vectors.
pub fn jaccard_similarity(a: &[u8], b: &[u8]) -> Result<f32> {
    if a.len() != b.len() {
        return Err(EmbeddingError::InvalidInput(
            "Vector dimensions must match".to_string(),
        ));
    }

    let mut intersection = 0usize;
    let mut union = 0usize;

    for (&x, &y) in a.iter().zip(b.iter()) {
        let x_bits = x.count_ones();
        let y_bits = y.count_ones();
        let and_bits = (x & y).count_ones();
        let or_bits = (x | y).count_ones();

        intersection += and_bits as usize;
        union += or_bits as usize;
    }

    if union == 0 {
        return Ok(if intersection == 0 { 1.0 } else { 0.0 });
    }

    Ok(intersection as f32 / union as f32)
}

/// Batch cosine similarity - compare one query against multiple embeddings.
pub fn batch_cosine_similarity(query: &[f32], embeddings: &[Vec<f32>]) -> Result<Vec<f32>> {
    // Normalize query once
    let mut query_norm = query.to_vec();
    l2_normalize_in_place(&mut query_norm);

    let mut results = Vec::with_capacity(embeddings.len());

    for embedding in embeddings {
        if embedding.len() != query.len() {
            return Err(EmbeddingError::InvalidInput(
                "All embeddings must have the same dimension".to_string(),
            ));
        }

        let mut emb_norm = embedding.clone();
        l2_normalize_in_place(&mut emb_norm);

        let sim = dot_product(&query_norm, &emb_norm)?;
        results.push(sim);
    }

    Ok(results)
}

/// Find top-k most similar embeddings.
pub fn top_k_similar(
    query: &[f32],
    embeddings: &[Vec<f32>],
    k: usize,
) -> Result<Vec<(usize, f32)>> {
    if k > embeddings.len() {
        return Err(EmbeddingError::InvalidInput(
            "k cannot be larger than number of embeddings".to_string(),
        ));
    }

    let similarities = batch_cosine_similarity(query, embeddings)?;

    let mut indexed: Vec<(usize, f32)> = similarities.into_iter().enumerate().collect();

    // Partial sort for top-k (more efficient than full sort)
    indexed.select_nth_unstable_by(k, |a, b| {
        b.1.partial_cmp(&a.1).unwrap_or(std::cmp::Ordering::Equal)
    });

    Ok(indexed[..k].to_vec())
}

/// Compute pairwise distance matrix for a set of embeddings.
pub fn pairwise_distances(embeddings: &[Vec<f32>]) -> Result<Vec<Vec<f32>>> {
    let n = embeddings.len();
    let mut distances = vec![vec![0.0f32; n]; n];

    for i in 0..n {
        distances[i][i] = 0.0;
        for j in (i + 1)..n {
            let dist = crate::fallback::euclidean_distance(&embeddings[i], &embeddings[j])?;
            distances[i][j] = dist;
            distances[j][i] = dist;
        }
    }

    Ok(distances)
}

/// K-means clustering initialization using k-means++ algorithm.
pub fn kmeans_plusplus_init(data: &[Vec<f32>], k: usize) -> Result<Vec<Vec<f32>>> {
    if k == 0 || k > data.len() {
        return Err(EmbeddingError::InvalidInput(
            "k must be between 1 and number of data points".to_string(),
        ));
    }

    let dim = data[0].len();
    let mut centroids = Vec::with_capacity(k);

    // Choose first centroid randomly
    let first_idx = fastrand::usize(..data.len());
    centroids.push(data[first_idx].clone());

    // Choose remaining centroids
    for _ in 1..k {
        let mut distances = Vec::with_capacity(data.len());

        // Compute squared distance to nearest centroid for each point
        for point in data {
            let min_dist = centroids
                .iter()
                .map(|c| {
                    let mut diff = 0.0f32;
                    for (&a, &b) in point.iter().zip(c.iter()) {
                        diff += (a - b) * (a - b);
                    }
                    diff
                })
                .fold(f32::INFINITY, |a, b| a.min(b));

            distances.push(min_dist);
        }

        // Choose next centroid with probability proportional to distance squared
        let total_dist: f32 = distances.iter().sum();
        let mut rand = fastrand::f32();
        let mut cumsum = 0.0;
        let mut selected_idx = 0;

        for (i, &dist) in distances.iter().enumerate() {
            cumsum += dist / total_dist;
            if cumsum >= rand {
                selected_idx = i;
                break;
            }
        }

        centroids.push(data[selected_idx].clone());
    }

    Ok(centroids)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_dot_product() {
        let a = vec![1.0, 2.0, 3.0];
        let b = vec![4.0, 5.0, 6.0];
        let result = dot_product(&a, &b).unwrap();
        assert_eq!(result, 32.0); // 1*4 + 2*5 + 3*6
    }

    #[test]
    fn test_vec_add() {
        let a = vec![1.0, 2.0, 3.0];
        let b = vec![4.0, 5.0, 6.0];
        let mut result = vec![0.0; 3];
        vec_add(&a, &b, &mut result).unwrap();
        assert_eq!(result, vec![5.0, 7.0, 9.0]);
    }

    #[test]
    fn test_vec_sub() {
        let a = vec![4.0, 5.0, 6.0];
        let b = vec![1.0, 2.0, 3.0];
        let mut result = vec![0.0; 3];
        vec_sub(&a, &b, &mut result).unwrap();
        assert_eq!(result, vec![3.0, 3.0, 3.0]);
    }

    #[test]
    fn test_vec_scalar_mul() {
        let vec = vec![1.0, 2.0, 3.0];
        let mut result = vec![0.0; 3];
        vec_scalar_mul(&vec, 2.0, &mut result).unwrap();
        assert_eq!(result, vec![2.0, 4.0, 6.0]);
    }

    #[test]
    fn test_manhattan_distance() {
        let a = vec![1.0, 2.0, 3.0];
        let b = vec![4.0, 6.0, 8.0];
        let result = manhattan_distance(&a, &b).unwrap();
        assert_eq!(result, 12.0); // |1-4| + |2-6| + |3-8|
    }

    #[test]
    fn test_chebyshev_distance() {
        let a = vec![1.0, 2.0, 3.0];
        let b = vec![4.0, 6.0, 8.0];
        let result = chebyshev_distance(&a, &b).unwrap();
        assert_eq!(result, 5.0); // max(|1-4|, |2-6|, |3-8|)
    }

    #[test]
    fn test_minkowski_distance() {
        let a = vec![1.0, 2.0];
        let b = vec![4.0, 6.0];
        let result = minkowski_distance(&a, &b, 2.0).unwrap();
        let expected = 25.0_f32.sqrt(); // sqrt((1-4)^2 + (2-6)^2)
        assert!((result - expected).abs() < 1e-5);
    }

    #[test]
    fn test_pearson_correlation() {
        let a = vec![1.0, 2.0, 3.0, 4.0];
        let b = vec![2.0, 4.0, 6.0, 8.0];
        let result = pearson_correlation(&a, &b).unwrap();
        // Perfect positive correlation
        assert!((result - 1.0).abs() < 1e-5);
    }

    #[test]
    fn test_l2_normalize() {
        let mut vec = vec![3.0, 4.0];
        l2_normalize_in_place(&mut vec);
        let norm = (vec[0] * vec[0] + vec[1] * vec[1]).sqrt();
        assert!((norm - 1.0).abs() < 1e-5);
    }

    #[test]
    fn test_l1_normalize() {
        let mut vec = vec![1.0, 2.0, 3.0];
        l1_normalize_in_place(&mut vec);
        let sum: f32 = vec.iter().sum();
        assert!((sum - 1.0).abs() < 1e-5);
    }

    #[test]
    fn test_max_normalize() {
        let mut vec = vec![1.0, 2.0, 3.0];
        max_normalize_in_place(&mut vec);
        let max = vec.iter().fold(0.0f32, |a, &b| a.max(b.abs()));
        assert_eq!(max, 1.0);
    }

    #[test]
    fn test_softmax() {
        let mut vec = vec![1.0, 2.0, 3.0];
        softmax(&mut vec);
        let sum: f32 = vec.iter().sum();
        assert!((sum - 1.0).abs() < 1e-5);
    }

    #[test]
    fn test_weighted_average() {
        let embeddings = vec![
            vec![1.0, 2.0],
            vec![3.0, 4.0],
        ];
        let weights = vec![0.5, 0.5];
        let result = weighted_average(&embeddings, &weights).unwrap();
        assert_eq!(result, vec![2.0, 3.0]);
    }

    #[test]
    fn test_concat_embeddings() {
        let embeddings = vec![
            vec![1.0, 2.0],
            vec![3.0, 4.0],
        ];
        let result = concat_embeddings(&embeddings).unwrap();
        assert_eq!(result, vec![1.0, 2.0, 3.0, 4.0]);
    }

    #[test]
    fn test_quantize_dequantize() {
        let embedding = vec![1.0, 2.0, -3.0];
        let scale = 0.01;
        let quantized = quantize_i8(&embedding, scale);
        let dequantized = dequantize_i8(&quantized, scale);
        assert_eq!(dequantized.len(), embedding.len());
    }

    #[test]
    fn test_hamming_distance() {
        let a = vec![0b11110000u8];
        let b = vec![0b11001100u8];
        let result = hamming_distance(&a, &b).unwrap();
        assert_eq!(result, 4);
    }

    #[test]
    fn test_jaccard_similarity() {
        let a = vec![0b11110000u8];
        let b = vec![0b11110000u8];
        let result = jaccard_similarity(&a, &b).unwrap();
        assert_eq!(result, 1.0);
    }

    #[test]
    fn test_batch_cosine_similarity() {
        let query = vec![1.0, 0.0];
        let embeddings = vec![
            vec![1.0, 0.0],
            vec![0.0, 1.0],
            vec![-1.0, 0.0],
        ];
        let results = batch_cosine_similarity(&query, &embeddings).unwrap();
        assert!((results[0] - 1.0).abs() < 1e-5);
        assert!((results[1] - 0.0).abs() < 1e-5);
        assert!((results[2] - (-1.0)).abs() < 1e-5);
    }

    #[test]
    fn test_top_k_similar() {
        let query = vec![1.0, 0.0];
        let embeddings = vec![
            vec![1.0, 0.0],
            vec![0.9, 0.1],
            vec![0.5, 0.5],
            vec![0.0, 1.0],
        ];
        let results = top_k_similar(&query, &embeddings, 2).unwrap();
        assert_eq!(results.len(), 2);
        assert_eq!(results[0].0, 0); // First embedding is most similar
    }

    #[test]
    fn test_pairwise_distances() {
        let embeddings = vec![
            vec![0.0, 0.0],
            vec![3.0, 4.0],
        ];
        let distances = pairwise_distances(&embeddings).unwrap();
        assert!((distances[0][1] - 5.0).abs() < 1e-5);
        assert!((distances[1][0] - 5.0).abs() < 1e-5);
    }
}
