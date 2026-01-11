// persistence.rs - Index save/load functionality

use crate::distance::DistanceMetric;
use crate::error::{Result, VectorError};
use crate::hnsw::{HNSWConfig, HNSWIndex, StoredVector};
use crate::neighbor::HNSWLayer;
use crate::neighbor::Neighbor;
use bincode::{deserialize, serialize};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

/// Serializable representation of the HNSW index
#[derive(Serialize, Deserialize)]
struct SerializedIndex {
    /// Version of the serialization format
    version: u32,

    /// Configuration
    config: SerializedConfig,

    /// Vector dimension
    dimension: usize,

    /// All stored vectors
    vectors: Vec<SerializedVector>,

    /// ID to index mapping
    id_map: HashMap<String, usize>,

    /// Serialized layers
    layers: Vec<SerializedLayer>,

    /// Entry point index
    entry_point: Option<usize>,

    /// Maximum level
    max_level: usize,

    /// Count of active vectors
    count: usize,
}

#[derive(Serialize, Deserialize)]
struct SerializedConfig {
    m: usize,
    ef_construction: usize,
    ef_search: usize,
    metric: u8, // 0=Euclidean, 1=Cosine, 2=DotProduct, 3=Manhattan
}

#[derive(Serialize, Deserialize)]
struct SerializedVector {
    id: String,
    vector: Vec<f32>,
    deleted: bool,
}

#[derive(Serialize, Deserialize)]
struct SerializedLayer {
    max_connections: usize,
    max_candidates: usize,
    neighbors: Vec<Vec<SerializedNeighbor>>,
    deleted: Vec<usize>,
}

#[derive(Serialize, Deserialize)]
struct SerializedNeighbor {
    index: usize,
    distance: f32,
}

impl From<DistanceMetric> for u8 {
    fn from(metric: DistanceMetric) -> Self {
        match metric {
            DistanceMetric::Euclidean => 0,
            DistanceMetric::Cosine => 1,
            DistanceMetric::DotProduct => 2,
            DistanceMetric::Manhattan => 3,
        }
    }
}

impl From<u8> for DistanceMetric {
    fn from(value: u8) -> Self {
        match value {
            0 => DistanceMetric::Euclidean,
            1 => DistanceMetric::Cosine,
            2 => DistanceMetric::DotProduct,
            3 => DistanceMetric::Manhattan,
            _ => DistanceMetric::Cosine,
        }
    }
}

impl From<&HNSWConfig> for SerializedConfig {
    fn from(config: &HNSWConfig) -> Self {
        Self {
            m: config.m,
            ef_construction: config.ef_construction,
            ef_search: config.ef_search,
            metric: config.metric.into(),
        }
    }
}

impl From<SerializedConfig> for HNSWConfig {
    fn from(config: SerializedConfig) -> Self {
        Self {
            m: config.m,
            ef_construction: config.ef_construction,
            ef_search: config.ef_search,
            metric: config.metric.into(),
            seed: None,
        }
    }
}

impl From<&StoredVector> for SerializedVector {
    fn from(v: &StoredVector) -> Self {
        Self {
            id: v.id.clone(),
            vector: v.vector.clone(),
            deleted: v.deleted,
        }
    }
}

impl From<SerializedVector> for StoredVector {
    fn from(v: SerializedVector) -> Self {
        Self {
            id: v.id,
            vector: v.vector,
            index: 0, // Will be set during loading
            deleted: v.deleted,
        }
    }
}

impl From<&HNSWLayer> for SerializedLayer {
    fn from(layer: &HNSWLayer) -> Self {
        let neighbors = layer
            .neighbors
            .iter()
            .map(|n| n.iter().map(|nb| SerializedNeighbor {
                index: nb.index,
                distance: nb.distance,
            })
            .collect::<Vec<_>>())
            .collect();

        let deleted = layer.deleted.iter().copied().collect();

        Self {
            max_connections: layer.max_connections,
            max_candidates: layer.max_candidates,
            neighbors,
            deleted,
        }
    }
}

impl From<SerializedLayer> for HNSWLayer {
    fn from(layer: SerializedLayer) -> Self {
        let neighbors = layer
            .neighbors
            .into_iter()
            .map(|n| {
                n.into_iter()
                    .map(|nb| Neighbor::new(nb.index, nb.distance))
                    .collect()
            })
            .collect();

        let deleted = layer.deleted.into_iter().collect();

        let mut hnsw_layer = HNSWLayer::new(layer.max_connections, layer.max_candidates);
        hnsw_layer.neighbors = neighbors;
        hnsw_layer.deleted = deleted;

        hnsw_layer
    }
}

/// Serialize the HNSW index to bytes
pub fn save_index(index: &HNSWIndex) -> Result<Vec<u8>> {
    let serialized = SerializedIndex {
        version: 1,
        config: index.config().into(),
        dimension: index.dimension(),
        vectors: index
            .vectors
            .iter()
            .map(|v| v.into())
            .collect(),
        id_map: index.id_map.clone(),
        layers: index.layers.iter().map(|l| l.into()).collect(),
        entry_point: index.entry_point,
        max_level: index.max_level,
        count: index.count,
    };

    serialize(&serialized)
        .map_err(|e| VectorError::SerializationError(format!("Failed to serialize: {}", e)))
}

/// Deserialize the HNSW index from bytes
pub fn load_index(data: &[u8]) -> Result<HNSWIndex> {
    let serialized: SerializedIndex = deserialize(data)
        .map_err(|e| VectorError::SerializationError(format!("Failed to deserialize: {}", e)))?;

    // Validate version
    if serialized.version != 1 {
        return Err(VectorError::SerializationError(
            format!("Unsupported version: {}", serialized.version)
        ));
    }

    let config: HNSWConfig = serialized.config.into();
    config.validate()?;

    let vectors: Vec<StoredVector> = serialized
        .vectors
        .into_iter()
        .enumerate()
        .map(|(i, v)| {
            let mut sv: StoredVector = v.into();
            sv.index = i;
            sv
        })
        .collect();

    let layers: Vec<HNSWLayer> = serialized.layers.into_iter().map(|l| l.into()).collect();

    let index = HNSWIndex {
        config,
        dimension: serialized.dimension,
        vectors,
        id_map: serialized.id_map,
        layers,
        entry_point: serialized.entry_point,
        max_level: serialized.max_level,
        count: serialized.count,
    };

    Ok(index)
}

/// Get the size in bytes of the serialized index
pub fn get_serialized_size(index: &HNSWIndex) -> Result<usize> {
    let data = save_index(index)?;
    Ok(data.len())
}

/// Export index to a JSON-like string representation
/// Useful for debugging or human-readable export
pub fn export_to_debug_string(index: &HNSWIndex) -> String {
    let stats = index.stats();

    let mut output = String::new();
    output.push_str("HNSW Index Debug Info\n");
    output.push_str("=====================\n");
    output.push_str(&format!("Dimension: {}\n", stats.dimension));
    output.push_str(&format!("Count: {}\n", stats.count));
    output.push_str(&format!("Layers: {}\n", stats.num_layers));
    output.push_str(&format!("Max Level: {}\n", stats.max_level));
    output.push_str(&format!("Memory: {} bytes\n", stats.memory_bytes));
    output.push_str("\nLayer Edges:\n");

    for (i, edges) in stats.edge_counts.iter().enumerate() {
        output.push_str(&format!("  Layer {}: {} edges\n", i, edges));
    }

    output.push_str("\nVectors:\n");
    for (i, v) in index.vectors.iter().enumerate() {
        let status = if v.deleted { " [DELETED]" } else { "" };
        output.push_str(&format!("  [{}] {}{} - dim: {}\n", i, v.id, status, v.vector.len()));
    }

    output
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::hnsw::HNSWConfig;

    #[test]
    fn test_save_load_roundtrip() {
        let mut index = HNSWIndex::new(3, HNSWConfig::default()).unwrap();

        // Insert some vectors
        index.insert("a".to_string(), vec![1.0, 0.0, 0.0]).unwrap();
        index.insert("b".to_string(), vec![0.0, 1.0, 0.0]).unwrap();
        index.insert("c".to_string(), vec![0.0, 0.0, 1.0]).unwrap();

        // Save
        let data = save_index(&index).unwrap();
        assert!(data.len() > 0);

        // Load
        let loaded = load_index(&data).unwrap();

        // Verify
        assert_eq!(loaded.dimension(), index.dimension());
        assert_eq!(loaded.len(), index.len());
        assert_eq!(loaded.count, index.count);

        // Check vectors are preserved
        assert_eq!(loaded.vectors.len(), index.vectors.len());
        for (orig, loaded_vec) in index.vectors.iter().zip(loaded.vectors.iter()) {
            assert_eq!(orig.id, loaded_vec.id);
            assert_eq!(orig.vector, loaded_vec.vector);
            assert_eq!(orig.deleted, loaded_vec.deleted);
        }
    }

    #[test]
    fn test_export_debug_string() {
        let mut index = HNSWIndex::new(2, HNSWConfig::default()).unwrap();
        index.insert("test".to_string(), vec![1.0, 0.0]).unwrap();

        let debug_str = export_to_debug_string(&index);
        assert!(debug_str.contains("Dimension: 2"));
        assert!(debug_str.contains("test"));
    }

    #[test]
    fn test_serialized_size() {
        let mut index = HNSWIndex::new(3, HNSWConfig::default()).unwrap();
        index.insert("a".to_string(), vec![1.0, 0.0, 0.0]).unwrap();

        let size = get_serialized_size(&index).unwrap();
        assert!(size > 0);
    }
}
