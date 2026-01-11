# Bazaar Marketplace Worker API Documentation

The Bazaar Marketplace Worker powers the community marketplace for user-generated content across SuperInstance.AI. It handles asset publishing, purchasing, ratings, reputation, moderation, licensing, and forking.

**Base URL**: `https://api.superinstance.ai`

**Worker URL**: `/api/marketplace/*`

---

## Overview

The Bazaar Marketplace enables:

- **Asset Publishing**: Share Godot scenes, scripts, textures, models
- **Monetization**: Earn grain tokens from sales
- **Ratings & Reviews**: 5-star rating system with helpful votes
- **Reputation System**: Build creator reputation
- **Content Moderation**: Community-driven moderation queue
- **License Management**: MIT, CC, and commercial licenses
- **Forking**: Fork and improve existing assets
- **Creator Analytics**: Track sales and performance

---

## Authentication

```
Authorization: Bearer <jwt_token>
```

---

## Endpoints

### GET /health

Health check endpoint.

**Response:**

```typescript
{
  status: 'healthy';
  service: 'bazaar-marketplace';
  version: string;
}
```

---

### POST /api/marketplace/publish

Publish a new asset to the marketplace.

**Request Body:**

```typescript
{
  assetId: string;
  type: 'scene' | 'script' | 'texture' | 'model' | 'audio' | 'shader' | 'other';
  metadata: {
    name: string;
    description: string;
    longDescription?: string;
    category: string;
    tags: string[];
    screenshots: string[];  // R2 URLs
    thumbnail: string;
    version: string;
    godotVersion?: string;
  };
  pricing: {
    grainAmount: number;  // 0 for free
    currency?: 'USD' | 'EUR';
    externalPrice?: number;
  };
  license: {
    type: 'MIT' | 'CC0' | 'CC-BY' | 'CC-BY-SA' | 'CC-BY-NC' | 'PROPRIETARY';
    commercialUse: boolean;
    modificationAllowed: boolean;
    redistributionAllowed: boolean;
    attributionRequired: boolean;
  };
  creatorId: string;
  creatorName: string;
  creatorAvatar?: string;
  parentAssetId?: string;  // If this is a fork
}
```

**Response:**

```typescript
{
  success: boolean;
  data: {
    listing: {
      id: string;
      assetId: string;
      metadata: {...};
      status: 'pending_review' | 'approved' | 'rejected';
    };
    approved: boolean;  // Auto-approved if trusted creator
  };
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/marketplace/publish \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "assetId": "asset_neural_net_viz_001",
    "type": "scene",
    "metadata": {
      "name": "Neural Network 3D Visualization",
      "description": "Interactive 3D visualization of neural networks with adjustable layers and connections.",
      "category": "educational",
      "tags": ["neural-network", "visualization", "education", "ai"],
      "screenshots": ["r2://screenshots/thumb1.png"],
      "thumbnail": "r2://thumbnails/nn_viz.png",
      "version": "1.0.0",
      "godotVersion": "4.5"
    },
    "pricing": {
      "grainAmount": 500
    },
    "license": {
      "type": "CC-BY",
      "commercialUse": true,
      "modificationAllowed": true,
      "redistributionAllowed": true,
      "attributionRequired": true
    },
    "creatorId": "creator_abc123",
    "creatorName": "AI Educator"
  }'
```

---

### POST /api/marketplace/purchase

Purchase an asset from the marketplace.

**Request Body:**

```typescript
{
  userId: string;
  userName: string;
  listingId: string;
}
```

**Response:**

```typescript
{
  success: boolean;
  data: {
    success: boolean;
    transaction?: {
      transactionId: string;
      listingId: string;
      amount: number;
      timestamp: string;
    };
    message: string;
  };
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/marketplace/purchase \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user_xyz789",
    "userName": "Learner",
    "listingId": "list_abc123"
  }'
```

---

### GET /api/marketplace/listings

Browse marketplace listings with filtering.

**Query Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `category` | string | Filter by category |
| `type` | string | Asset type filter |
| `tags` | string[] | Tag filter |
| `minRating` | number | Minimum rating (0-5) |
| `maxPrice` | number | Maximum price |
| `freeOnly` | boolean | Free assets only |
| `sort` | string | Sort: `newest`, `popular`, `rating`, `price` |
| `limit` | number | Results per page (default: 20) |
| `offset` | number | Pagination offset |

**Response:**

```typescript
{
  listings: Array<{
    id: string;
    assetId: string;
    metadata: {
      name: string;
      description: string;
      thumbnail: string;
      category: string;
      tags: string[];
    };
    pricing: {
      grainAmount: number;
    };
    stats: {
      averageRating: number;
      ratingCount: number;
      purchaseCount: number;
      viewCount: number;
    };
    creator: {
      id: string;
      name: string;
      avatar?: string;
    };
    createdAt: string;
  }>;
  total: number;
  page: number;
}
```

**Example:**

```bash
curl "https://api.superinstance.ai/api/marketplace/listings?category=educational&sort=rating&limit=10" \
  -H "Authorization: Bearer <token>"
```

---

### GET /api/marketplace/listings/:listingId

Get details for a specific listing.

**Parameters:**
- `listingId` (path) - Listing ID

**Response:**

```typescript
{
  id: string;
  assetId: string;
  metadata: {...};
  pricing: {...};
  license: {...};
  stats: {
    averageRating: number;
    ratingCount: number;
    purchaseCount: number;
    viewCount: number;
    forkCount: number;
  };
  creator: {
    id: string;
    name: string;
    avatar?: string;
    reputation: number;
  };
  createdAt: string;
  updatedAt: string;
}
```

---

### POST /api/marketplace/rate

Rate and review a purchased asset.

**Request Body:**

```typescript
{
  listingId: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  score: number;  // 1-5
  title?: string;
  comment: string;
  verifiedPurchase?: boolean;
}
```

**Response:**

```typescript
{
  success: boolean;
  data: {
    rating: {
      id: string;
      listingId: string;
      userId: string;
      userName: string;
      score: number;
      title?: string;
      comment: string;
      verifiedPurchase: boolean;
      helpfulVotes: number;
      createdAt: string;
    };
  };
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/marketplace/rate \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "listingId": "list_abc123",
    "userId": "user_xyz789",
    "userName": "Learner",
    "score": 5,
    "title": "Excellent visualization!",
    "comment": "Helped me understand backpropagation so much better.",
    "verifiedPurchase": true
  }'
```

---

### POST /api/marketplace/ratings/:ratingId/helpful

Mark a rating as helpful.

**Parameters:**
- `ratingId` (path) - Rating ID

**Request Body:**

```typescript
{
  userId: string;
}
```

**Response:**

```typescript
{
  success: boolean;
  helpfulVotes: number;
}
```

---

### GET /api/marketplace/user/:userId/purchases

Get user's purchased assets.

**Parameters:**
- `userId` (path) - User ID

**Response:**

```typescript
{
  purchases: Array<{
    transactionId: string;
    listingId: string;
    asset: {...};
    purchasedAt: string;
    downloadUrl: string;
    downloadCount: number;
    downloadLimit: number;
  }>;
}
```

---

### GET /api/marketplace/user/:userId/listings

Get user's published listings.

**Parameters:**
- `userId` (path) - User ID

**Response:**

```typescript
{
  listings: Array<{
    id: string;
    assetId: string;
    metadata: {...};
    stats: {...};
    status: string;
    createdAt: string;
  }>;
}
```

---

### GET /api/marketplace/user/:userId/reputation

Get user's reputation details.

**Parameters:**
- `userId` (path) - User ID

**Response:**

```typescript
{
  userId: string;
  reputation: {
    totalScore: number;
    level: string;
    badges: string[];
  };
  stats: {
    totalListings: number;
    totalSales: number;
    totalRevenue: number;
    averageRating: number;
    totalRatings: number;
    helpfulVotes: number;
  };
  history: Array<{
    date: string;
    eventType: string;
    description: string;
    scoreChange: number;
  }>;
}
```

---

### POST /api/marketplace/fork

Fork an existing asset.

**Request Body:**

```typescript
{
  parentListingId: string;
  userId: string;
  changes: string;  // Description of changes
}
```

**Response:**

```typescript
{
  success: boolean;
  fork: {
    forkId: string;
    parentListingId: string;
    newAssetId: string;
    createdAt: string;
  };
}
```

---

### POST /api/marketplace/moderation/submit

Submit content for moderation.

**Request Body:**

```typescript
{
  listingId: string;
  submitterId: string;
  type: 'new_listing' | 'report' | 'appeal';
  reason?: string;
  autoModerate: boolean;
}
```

**Response:**

```typescript
{
  success: boolean;
  data: {
    moderationId: string;
    approved: boolean;
    confidence?: number;
  };
}
```

---

### GET /api/marketplace/moderation/queue

Get moderation queue (admin only).

**Query Parameters:**
- `status` - `pending`, `approved`, `rejected`
- `limit` - Results per page

**Response:**

```typescript
{
  items: Array<{
    moderationId: string;
    listingId: string;
    type: string;
    reason?: string;
    submittedAt: string;
    submittedBy: string;
  }>;
}
```

---

### POST /api/marketplace/moderation/:moderationId/resolve

Resolve a moderation item.

**Parameters:**
- `moderationId` (path) - Moderation ID

**Request Body:**

```typescript
{
  action: 'approve' | 'reject';
  moderatorId: string;
  notes?: string;
}
```

**Response:**

```typescript
{
  success: boolean;
}
```

---

### GET /api/marketplace/stats

Get marketplace statistics.

**Response:**

```typescript
{
  totalListings: number;
  totalUsers: number;
  totalTransactions: number;
  totalGrainVolume: number;
  pendingModerations: number;
  activeReports: number;
  topCategories: Array<{
    category: string;
    count: number;
  }>;
  recentActivity: Array<{
    type: string;
    description: string;
    timestamp: string;
  }>;
}
```

---

## Data Models

### Listing

```typescript
interface Listing {
  id: string;
  assetId: string;
  type: AssetType;
  metadata: {
    name: string;
    description: string;
    longDescription?: string;
    category: string;
    tags: string[];
    screenshots: string[];
    thumbnail: string;
    version: string;
    godotVersion?: string;
  };
  pricing: {
    grainAmount: number;
    currency?: string;
    externalPrice?: number;
  };
  license: License;
  creatorId: string;
  creatorName: string;
  creatorAvatar?: string;
  status: 'pending_review' | 'approved' | 'rejected' | 'delisted';
  stats: {
    averageRating: number;
    ratingCount: number;
    purchaseCount: number;
    viewCount: number;
    forkCount: number;
  };
  parentAssetId?: string;
  createdAt: string;
  updatedAt: string;
}
```

### License

```typescript
interface License {
  type: 'MIT' | 'CC0' | 'CC-BY' | 'CC-BY-SA' | 'CC-BY-NC' | 'PROPRIETARY';
  commercialUse: boolean;
  modificationAllowed: boolean;
  redistributionAllowed: boolean;
  attributionRequired: boolean;
  shareAlike?: boolean;  // For CC-BY-SA
  nonCommercial?: boolean;  // For CC-BY-NC
}
```

### Rating

```typescript
interface Rating {
  id: string;
  listingId: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  score: number;  // 1-5
  title?: string;
  comment: string;
  verifiedPurchase: boolean;
  helpfulVotes: number;
  createdAt: string;
  updatedAt: string;
}
```

### Reputation

```typescript
interface Reputation {
  userId: string;
  totalScore: number;
  level: 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond';
  badges: Badge[];
  stats: {
    totalListings: number;
    totalSales: number;
    totalRevenue: number;
    averageRating: number;
    totalRatings: number;
    helpfulVotes: number;
  };
}
```

---

## Grain Token System

Grain tokens are the marketplace currency:

| Action | Grain Earned |
|--------|--------------|
| Asset sale | Listing price |
| Helpful review | 10 grains |
| Quality badge awarded | 50 grains |
| Weekly top creator | 500 grains |

| Action | Grain Cost |
|--------|-------------|
| Purchase asset | Listing price |
| Publish listing | Free (subject to moderation) |

---

## Moderation Rules

Content is moderated based on:

1. **Quality Standards**: Assets must be functional and well-documented
2. **Intellectual Property**: No stolen or plagiarized content
3. **Appropriateness**: No offensive or inappropriate content
4. **Accuracy**: Descriptions must match actual content
5. **Licensing**: Proper license attribution required

---

## See Also

- [Godot Integration](./godot-integration.md) - Asset loading
- [Gamification Worker](./gamification.md) - Marketplace badges
- [Asset Generation](./asset-audio.md) - Audio asset generation

---

*Last updated: 2026-01-11*
