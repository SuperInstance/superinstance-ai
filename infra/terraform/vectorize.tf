# Cloudflare Vectorize Index Resources
# Defines all vector search indexes for semantic search and embeddings

# Memory Vector Index - For semantic memory search
resource "cloudflare_vectorize_index" "memory" {
  account_id = var.account_id
  name       = "${local.prefix}-memory-index"
  config     = {
    # OpenAI text-embedding-3-small dimensions (1536)
    dimensions = 1536
    metric     = "cosine"

    # HNSW parameters for performance
    hnsw_config = {
      m              = 16
      ef_construction = 200
    }
  }

  # Preserve original vectors for re-indexing
  preserve_existing_vector_properties = true
}

# Assets Vector Index - For asset search and discovery
resource "cloudflare_vectorize_index" "assets" {
  account_id = var.account_id
  name       = "${local.prefix}-assets-index"
  config     = {
    # CLIP/Visual embedding dimensions (512)
    dimensions = 512
    metric     = "cosine"

    hnsw_config = {
      m              = 24
      ef_construction = 300
    }
  }
}

# Bazaar Vector Index - For marketplace search
resource "cloudflare_vectorize_index" "bazaar" {
  account_id = var.account_id
  name       = "${local.prefix}-bazaar-index"
  config     = {
    # Hybrid text+metadata embedding dimensions (768)
    dimensions = 768
    metric     = "euclidean"

    hnsw_config = {
      m              = 32
      ef_construction = 400
    }
  }
}

# Tutorials Vector Index - For educational content search
resource "cloudflare_vectorize_index" "tutorials" {
  account_id = var.account_id
  name       = "${local.prefix}-tutorials-index"
  config     = {
    dimensions = 1536
    metric     = "cosine"

    hnsw_config = {
      m              = 16
      ef_construction = 200
    }
  }
}

# Characters Vector Index - For character/persona search
resource "cloudflare_vectorize_index" "characters" {
  account_id = var.account_id
  name       = "${local.prefix}-characters-index"
  config     = {
    dimensions = 1536
    metric     = "cosine"

    hnsw_config = {
      m              = 20
      ef_construction = 250
    }
  }
}

# Code Snippets Vector Index - For code search
resource "cloudflare_vectorize_index" "code" {
  account_id = var.account_id
  name       = "${local.prefix}-code-index"
  config     = {
    # Code-specific embedding dimensions
    dimensions = 1024
    metric     = "cosine"

    hnsw_config = {
      m              = 32
      ef_construction = 400
    }
  }
}

# Vectorize Index Bindings to Workers
resource "cloudflare_worker_binding" "memory_vectorize" {
  name        = "MEMORY_INDEX"
  type        = "vectorize_index"
  namespace_id = cloudflare_vectorize_index.memory.id
  script_name = cloudflare_worker_script.memory.name
}

resource "cloudflare_worker_binding" "assets_vectorize" {
  name        = "ASSETS_INDEX"
  type        = "vectorize_index"
  namespace_id = cloudflare_vectorize_index.assets.id
  script_name = cloudflare_worker_script.asset_3d.name
}

resource "cloudflare_worker_binding" "bazaar_vectorize" {
  name        = "BAZAAR_INDEX"
  type        = "vectorize_index"
  namespace_id = cloudflare_vectorize_index.bazaar.id
  script_name = cloudflare_worker_script.bazaar.name
}

# Vectorize Index Configuration for Reindexing
resource "cloudflare_vectorize_index_configuration" "memory_reindex" {
  account_id = var.account_id
  index_id   = cloudflare_vectorize_index.memory.id

  # Automatic reindexing on parameter changes
  auto_reindex = true

  # Reindex schedule
  schedule = "0 2 * * 0"  # Weekly on Sunday at 2 AM
}

# Pinecone Integration (Alternative/Backup)
# Uncomment to use Pinecone as backup vector database
/*
resource "pinecone_index" "memory_backup" {
  name      = "${local.prefix}-memory-backup"
  dimension = 1536
  metric    = "cosine"
  pods      = 1
  replicas  = 1
  pod_type  = "p1.x1"

  environment = "us-east1-gcp"
}
*/

# Weaviate Integration (Alternative)
/*
resource "weaviate_class" "memory_objects" {
  class = "MemoryObject"

  vectorizer = "text2vec-openai"
  module_config = {
    "text2vec-openai" = {
      model        = "ada"
      modelVersion  = "TEXT-EMBEDDING-ADA-002"
      type          = "text"
      vectorizeClassName = false
    }
  }

  properties {
    name = "content"
    dataType = ["text"]
  }

  properties {
    name = "userId"
    dataType = ["string"]
  }

  properties {
    name = "timestamp"
    dataType = ["number"]
  }
}
*/
