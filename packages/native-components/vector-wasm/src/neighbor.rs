// neighbor.rs - Neighbor and layer structures for HNSW

use std::collections::HashSet;

/// A neighbor in the HNSW graph with its distance
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Neighbor {
    /// Index of the neighbor vector
    pub index: usize,

    /// Distance/similarity score (lower is closer for distance, higher for similarity)
    pub distance: f32,
}

impl Neighbor {
    pub fn new(index: usize, distance: f32) -> Self {
        Self { index, distance }
    }

    /// For distance-based metrics (lower is better)
    pub fn is_closer_than(&self, other: &Neighbor) -> bool {
        self.distance < other.distance
    }

    /// For similarity-based metrics (higher is better)
    pub fn is_more_similar_than(&self, other: &Neighbor) -> bool {
        self.distance > other.distance
    }
}

/// A candidate for insertion into the neighbor list
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Candidate {
    index: usize,
    distance: f32,
}

impl Candidate {
    fn new(index: usize, distance: f32) -> Self {
        Self { index, distance }
    }

    fn as_neighbor(&self) -> Neighbor {
        Neighbor::new(self.index, self.distance)
    }
}

/// A layer in the HNSW hierarchy
#[derive(Debug, Clone)]
pub struct HNSWLayer {
    /// The maximum number of neighbors per node in this layer
    max_connections: usize,

    /// The maximum number of neighbors per node during construction (ef_construction)
    max_candidates: usize,

    /// Adjacency list: node index -> list of neighbors
    neighbors: Vec<Vec<Neighbor>>,

    /// Set of nodes marked as deleted
    deleted: HashSet<usize>,
}

impl HNSWLayer {
    /// Create a new HNSW layer
    pub fn new(max_connections: usize, max_candidates: usize) -> Self {
        Self {
            max_connections,
            max_candidates,
            neighbors: Vec::new(),
            deleted: HashSet::new(),
        }
    }

    /// Add a new node to this layer
    pub fn add_node(&mut self) -> usize {
        let index = self.neighbors.len();
        self.neighbors.push(Vec::with_capacity(self.max_connections));
        index
    }

    /// Get the number of (non-deleted) nodes in this layer
    pub fn len(&self) -> usize {
        self.neighbors.len() - self.deleted.len()
    }

    /// Check if the layer is empty
    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    /// Get neighbors for a node
    pub fn get_neighbors(&self, index: usize) -> Option<&[Neighbor]> {
        if self.is_deleted(index) {
            Some(&[])
        } else {
            self.neighbors.get(index).map(|v| v.as_slice())
        }
    }

    /// Mark a node as deleted
    pub fn mark_deleted(&mut self, index: usize) -> bool {
        if index < self.neighbors.len() {
            self.deleted.insert(index);
            true
        } else {
            false
        }
    }

    /// Check if a node is deleted
    pub fn is_deleted(&self, index: usize) -> bool {
        self.deleted.contains(&index)
    }

    /// Select neighbors for a new node using heuristic selection
    ///
    /// This implements the "select-neighbors heuristic" from the HNSW paper:
    /// "We select only those neighbors which are closer to the new point than
    /// to the respective candidate neighbor."
    pub fn select_neighbors(
        &self,
        candidates: &[Candidate],
        is_distance_metric: bool,
    ) -> Vec<Neighbor> {
        if candidates.is_empty() {
            return Vec::new();
        }

        let mut selected = Vec::with_capacity(self.max_connections.min(candidates.len()));
        let mut visited = HashSet::new();

        for &candidate in candidates.iter().take(self.max_connections) {
            if visited.contains(&candidate.index) {
                continue;
            }

            let mut is_good = true;
            let base_distance = candidate.distance;

            for &existing in &selected {
                // In a real implementation, we'd check the distance between
                // the candidate and existing neighbors
                // For simplicity, we use a basic heuristic here
                if is_distance_metric {
                    // For distance: prefer diverse neighbors
                    if (base_distance - existing.distance).abs() < 0.01 {
                        is_good = false;
                        break;
                    }
                }
            }

            if is_good {
                selected.push(candidate.as_neighbor());
                visited.insert(candidate.index);
            }

            if selected.len() >= self.max_connections {
                break;
            }
        }

        selected
    }

    /// Add a bidirectional connection between two nodes
    pub fn connect(&mut self, a: usize, b: usize, distance: f32) -> bool {
        if a >= self.neighbors.len() || b >= self.neighbors.len() {
            return false;
        }

        if self.is_deleted(a) || self.is_deleted(b) {
            return false;
        }

        // Add b as neighbor of a
        let neighbor_a = Neighbor::new(b, distance);
        if !self.neighbors[a].iter().any(|n| n.index == b) {
            self.neighbors[a].push(neighbor_a);
        }

        // Add a as neighbor of b
        let neighbor_b = Neighbor::new(a, distance);
        if !self.neighbors[b].iter().any(|n| n.index == a) {
            self.neighbors[b].push(neighbor_b);
        }

        true
    }

    /// Prune neighbors to maintain max_connections limit
    pub fn prune_neighbors(&mut self, index: usize, is_distance_metric: bool) {
        if index >= self.neighbors.len() {
            return;
        }

        let neighbors = &mut self.neighbors[index];
        if neighbors.len() <= self.max_connections {
            return;
        }

        // Sort by distance and keep only the best ones
        if is_distance_metric {
            neighbors.sort_by(|a, b| a.distance.partial_cmp(&b.distance).unwrap());
        } else {
            neighbors.sort_by(|a, b| b.distance.partial_cmp(&a.distance).unwrap());
        }

        neighbors.truncate(self.max_connections);
    }

    /// Shrink the capacity of neighbors to save memory
    pub fn shrink(&mut self) {
        for neighbors in &mut self.neighbors {
            neighbors.shrink_to_fit();
        }
        self.neighbors.shrink_to_fit();
    }

    /// Get the total number of edges in this layer
    pub fn edge_count(&self) -> usize {
        self.neighbors
            .iter()
            .map(|n| n.len())
            .sum::<usize>() / 2
    }

    /// Clear all deleted nodes (actually removes them from the graph)
    pub fn clear_deleted(&mut self) {
        if self.deleted.is_empty() {
            return;
        }

        // Create a mapping from old to new indices
        let mut index_map = Vec::with_capacity(self.neighbors.len());
        let mut new_index = 0;

        for i in 0..self.neighbors.len() {
            if self.deleted.contains(&i) {
                index_map.push(usize::MAX); // Marker for deleted
            } else {
                index_map.push(new_index);
                new_index += 1;
            }
        }

        // Rebuild neighbors list without deleted nodes
        let mut new_neighbors = Vec::with_capacity(new_index);
        let mut new_deleted = HashSet::new();

        for (old_i, neighbors) in self.neighbors.iter().enumerate() {
            if self.deleted.contains(&old_i) {
                continue;
            }

            let mut remapped = Vec::new();
            for neighbor in neighbors {
                if let Some(&new_idx) = index_map.get(neighbor.index) {
                    if new_idx != usize::MAX {
                        remapped.push(Neighbor::new(new_idx, neighbor.distance));
                    }
                }
            }
            new_neighbors.push(remapped);
        }

        self.neighbors = new_neighbors;
        self.deleted = new_deleted;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_layer_creation() {
        let layer = HNSWLayer::new(16, 200);
        assert_eq!(layer.len(), 0);
        assert!(layer.is_empty());
    }

    #[test]
    fn test_add_node() {
        let mut layer = HNSWLayer::new(16, 200);
        let idx = layer.add_node();
        assert_eq!(idx, 0);
        assert_eq!(layer.len(), 1);
        assert!(!layer.is_empty());
    }

    #[test]
    fn test_connect() {
        let mut layer = HNSWLayer::new(16, 200);
        layer.add_node();
        layer.add_node();
        assert!(layer.connect(0, 1, 0.5));

        let neighbors = layer.get_neighbors(0).unwrap();
        assert_eq!(neighbors.len(), 1);
        assert_eq!(neighbors[0].index, 1);
    }

    #[test]
    fn test_mark_deleted() {
        let mut layer = HNSWLayer::new(16, 200);
        layer.add_node();
        layer.add_node();

        assert!(layer.mark_deleted(0));
        assert!(layer.is_deleted(0));
        assert!(!layer.is_deleted(1));
        assert_eq!(layer.len(), 1);
    }

    #[test]
    fn test_prune_neighbors() {
        let mut layer = HNSWLayer::new(2, 200);
        layer.add_node();

        // Add more neighbors than max_connections
        for i in 1..=5 {
            layer.neighbors[0].push(Neighbor::new(i, i as f32));
        }

        layer.prune_neighbors(0, true);

        let neighbors = layer.get_neighbors(0).unwrap();
        assert_eq!(neighbors.len(), 2);
        // Should keep the closest (smallest distance)
        assert_eq!(neighbors[0].index, 1);
        assert_eq!(neighbors[1].index, 2);
    }
}
