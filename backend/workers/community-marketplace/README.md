# Community Marketplace Backend

Complete marketplace system for SuperInstance.AI with collaboration, education, and social features.

## Features

### Core Marketplace
- Item publishing and management
- Search and filtering with faceted navigation
- Reviews and ratings system
- Download tracking and analytics
- Version management

### Real-time Collaboration
- Multi-user editing sessions
- Cursor position synchronization
- Selection tracking
- Voice/video support hooks
- Session management

### Educational Features
- Classroom creation and management
- Student enrollment
- Assignment creation and submission
- Grading system
- Progress tracking
- Achievement system

### Social Features
- User following/followers
- Bookmarks and collections
- Likes and engagement
- Notifications
- User profiles

### Recommendations
- Collaborative filtering
- Content-based recommendations
- Trending items
- Similar items
- Click/install tracking

### Moderation
- Content reporting
- Moderation queue
- AI-assisted moderation
- Automated quality checks
- Reputation system

## Database Schema

See `schema.sql` for complete D1 database schema.

## API Endpoints

### Marketplace
- `GET /api/marketplace/items` - Search items
- `GET /api/marketplace/items/:id` - Get item by ID
- `POST /api/marketplace/items` - Create item
- `PUT /api/marketplace/items/:id` - Update item
- `DELETE /api/marketplace/items/:id` - Delete item
- `POST /api/marketplace/items/:id/download` - Record download
- `GET /api/marketplace/items/:id/reviews` - Get reviews
- `POST /api/marketplace/items/:id/reviews` - Add review

### Collaboration
- `POST /api/collaboration/sessions` - Create session
- `GET /api/collaboration/sessions/:id` - Get session
- `POST /api/collaboration/sessions/:id/join` - Join session
- `POST /api/collaboration/sessions/:id/leave` - Leave session
- `POST /api/collaboration/sessions/:id/cursor` - Update cursor
- `GET /api/collaboration/sessions/:id/sync` - Get changes

### Education
- `POST /api/education/classrooms` - Create classroom
- `GET /api/education/classrooms/:id` - Get classroom
- `POST /api/education/classrooms/:id/join` - Join classroom
- `POST /api/education/classrooms/:id/assignments` - Create assignment
- `POST /api/education/assignments/:id/submit` - Submit assignment
- `POST /api/education/assignments/:id/grade/:studentId` - Grade submission

### Social
- `POST /api/social/items/:itemId/bookmark` - Add bookmark
- `POST /api/social/users/:userId/follow` - Follow user
- `POST /api/social/collections` - Create collection
- `GET /api/social/user/notifications` - Get notifications

### Recommendations
- `GET /api/recommendations/user` - Get personalized recommendations
- `GET /api/recommendations/items/:itemId/similar` - Get similar items
- `POST /api/recommendations/track/click` - Track click

### Moderation
- `POST /api/moderation/reports` - Create report
- `GET /api/moderation/queue` - Get moderation queue
- `POST /api/moderation/queue/:id/approve` - Approve content
- `POST /api/moderation/queue/:id/reject` - Reject content

## Development

```bash
# Install dependencies
npm install

# Run locally
npm run dev

# Run tests
npm test

# Deploy
npm run deploy
```

## Environment Variables

- `DB` - D1 database binding
- `STORAGE` - R2 storage bucket binding
- `VECTOR_INDEX` - Vectorize index binding
- `ENVIRONMENT` - Environment (production/development)
