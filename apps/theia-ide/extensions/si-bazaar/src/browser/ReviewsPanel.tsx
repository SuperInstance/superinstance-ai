/**
 * StudyLoG.AI - Bazaar Reviews Panel
 *
 * Component for displaying and managing reviews and ratings.
 */

import * as React from 'react';
import { Review, ReviewStats, generateMockReviews } from '../common';

interface ReviewsPanelProps {
  itemId: string;
  itemName: string;
}

export const ReviewsPanel: React.FC<ReviewsPanelProps> = ({ itemId, itemName }) => {
  const [reviews, setReviews] = React.useState<Review[]>([]);
  const [stats, setStats] = React.useState<ReviewStats | null>(null);
  const [sortBy, setSortBy] = React.useState<'recent' | 'helpful' | 'rating_high' | 'rating_low'>('recent');
  const [filterByRating, setFilterByRating] = React.useState<number | null>(null);
  const [showWriteReview, setShowWriteReview] = React.useState(false);
  const [userReview, setUserReview] = React.useState<Partial<Review>>({
    rating: 5,
    title: '',
    content: '',
  });

  React.useEffect(() => {
    loadReviews();
    loadStats();
  }, [itemId]);

  const loadReviews = async () => {
    const mockReviews = generateMockReviews(15);
    setReviews(mockReviews);
  };

  const loadStats = async () => {
    const mockStats: ReviewStats = {
      averageRating: 4.5,
      totalReviews: 125,
      ratingDistribution: {
        5: 85,
        4: 25,
        3: 10,
        2: 3,
        1: 2,
      },
      reviewsByCategory: {
        'Quality': 4.6,
        'Documentation': 4.3,
        'Support': 4.8,
        'Value': 4.5,
      },
    };
    setStats(mockStats);
  };

  const handleSubmitReview = () => {
    const newReview: Review = {
      id: `review_${Date.now()}`,
      itemId,
      userId: 'current_user',
      username: 'You',
      rating: userReview.rating || 5,
      title: userReview.title || '',
      content: userReview.content || '',
      helpful: 0,
      notHelpful: 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      verifiedPurchase: true,
    };
    setReviews([newReview, ...reviews]);
    setShowWriteReview(false);
    setUserReview({ rating: 5, title: '', content: '' });
  };

  const handleHelpful = (reviewId: string, helpful: boolean) => {
    setReviews(reviews.map(review =>
      review.id === reviewId
        ? {
            ...review,
            helpful: helpful ? review.helpful + 1 : review.helpful,
            notHelpful: helpful ? review.notHelpful : review.notHelpful + 1,
          }
        : review
    ));
  };

  const filteredAndSortedReviews = React.useMemo(() => {
    let filtered = filterByRating
      ? reviews.filter(r => Math.floor(r.rating) === filterByRating)
      : reviews;

    return filtered.sort((a, b) => {
      switch (sortBy) {
        case 'recent':
          return b.createdAt - a.createdAt;
        case 'helpful':
          return b.helpful - a.helpful;
        case 'rating_high':
          return b.rating - a.rating;
        case 'rating_low':
          return a.rating - b.rating;
        default:
          return 0;
      }
    });
  }, [reviews, sortBy, filterByRating]);

  return (
    <div className="bazaar-reviews-panel">
      {/* Header */}
      <div className="reviews-header">
        <h2>Reviews for {itemName}</h2>
        <button className="btn-write-review" onClick={() => setShowWriteReview(true)}>
          <i className="fa fa-pen" />
          Write a Review
        </button>
      </div>

      {/* Stats Summary */}
      {stats && (
        <div className="reviews-summary">
          <div className="summary-rating">
            <span className="rating-large">{stats.averageRating.toFixed(1)}</span>
            <div className="rating-stars">
              {[...Array(5)].map((_, i) => (
                <i
                  key={i}
                  className={`fa fa-star${i < Math.floor(stats.averageRating) ? '' : '-o'}`}
                />
              ))}
            </div>
            <span className="rating-count">{stats.totalReviews} reviews</span>
          </div>

          <div className="summary-distribution">
            {[5, 4, 3, 2, 1].map(star => (
              <div key={star} className="distribution-row">
                <span className="star-label">{star} stars</span>
                <div className="bar-track">
                  <div
                    className="bar-fill"
                    style={{
                      width: `${(stats.ratingDistribution[star as keyof typeof stats.ratingDistribution] / stats.totalReviews) * 100}%`
                    }}
                  />
                </div>
                <span className="star-count">
                  {stats.ratingDistribution[star as keyof typeof stats.ratingDistribution]}
                </span>
              </div>
            ))}
          </div>

          <div className="summary-categories">
            <h4>Ratings by Category</h4>
            {Object.entries(stats.reviewsByCategory).map(([category, rating]) => (
              <div key={category} className="category-rating">
                <span className="category-name">{category}</span>
                <div className="category-bar">
                  <div className="category-fill" style={{ width: `${(rating / 5) * 100}%` }} />
                </div>
                <span className="category-value">{rating.toFixed(1)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="reviews-filters">
        <div className="filter-group">
          <label>Sort by:</label>
          <select
            className="filter-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
          >
            <option value="recent">Most Recent</option>
            <option value="helpful">Most Helpful</option>
            <option value="rating_high">Highest Rating</option>
            <option value="rating_low">Lowest Rating</option>
          </select>
        </div>

        <div className="filter-group">
          <label>Filter by rating:</label>
          <div className="rating-filters">
            <button
              className={`rating-filter ${filterByRating === null ? 'active' : ''}`}
              onClick={() => setFilterByRating(null)}
            >
              All
            </button>
            {[5, 4, 3, 2, 1].map(star => (
              <button
                key={star}
                className={`rating-filter ${filterByRating === star ? 'active' : ''}`}
                onClick={() => setFilterByRating(star)}
              >
                <i className={`fa fa-star${filterByRating === star ? '' : '-o'}`} />
                {star}
              </button>
            ))}
          </div>
        </div>

        <span className="results-count">{filteredAndSortedReviews.length} reviews</span>
      </div>

      {/* Reviews List */}
      <div className="reviews-list">
        {filteredAndSortedReviews.length === 0 ? (
          <div className="reviews-empty">
            <i className="fa fa-comment-slash fa-2x" />
            <p>No reviews match your filters</p>
          </div>
        ) : (
          filteredAndSortedReviews.map(review => (
            <ReviewCard
              key={review.id}
              review={review}
              onHelpful={(helpful) => handleHelpful(review.id, helpful)}
            />
          ))
        )}
      </div>

      {/* Write Review Modal */}
      {showWriteReview && (
        <WriteReviewModal
          itemName={itemName}
          review={userReview}
          onChange={setUserReview}
          onSubmit={handleSubmitReview}
          onCancel={() => {
            setShowWriteReview(false);
            setUserReview({ rating: 5, title: '', content: '' });
          }}
        />
      )}
    </div>
  );
};

// ============================================================================
// Review Card Component
// ============================================================================

interface ReviewCardProps {
  review: Review;
  onHelpful: (helpful: boolean) => void;
}

const ReviewCard: React.FC<ReviewCardProps> = ({ review, onHelpful }) => {
  const [showFullText, setShowFullText] = React.useState(false);

  return (
    <div className="review-card">
      <div className="review-header">
        <div className="reviewer-info">
          {review.avatar ? (
            <img src={review.avatar} alt={review.username} className="reviewer-avatar" />
          ) : (
            <div className="reviewer-avatar-placeholder">
              {review.username.charAt(0).toUpperCase()}
            </div>
          )}
          <div>
            <span className="reviewer-name">{review.username}</span>
            {review.verifiedPurchase && (
              <span className="verified-badge">
                <i className="fa fa-check-circle" />
                Verified Purchase
              </span>
            )}
          </div>
        </div>
        <div className="review-rating">
          {[...Array(5)].map((_, i) => (
            <i
              key={i}
              className={`fa fa-star${i < Math.floor(review.rating) ? '' : '-o'}`}
            />
          ))}
        </div>
      </div>

      <div className="review-content">
        <h4 className="review-title">{review.title}</h4>
        <p className={`review-text ${!showFullText && review.content.length > 300 ? 'collapsed' : ''}`}>
          {review.content}
        </p>
        {review.content.length > 300 && (
          <button
            className="btn-expand"
            onClick={() => setShowFullText(!showFullText)}
          >
            {showFullText ? 'Show less' : 'Show more'}
          </button>
        )}

        {review.developerReply && (
          <div className="developer-reply">
            <span className="reply-label">Developer Reply:</span>
            <p>{review.developerReply.content}</p>
            <span className="reply-date">
              {formatDate(review.developerReply.createdAt)}
            </span>
          </div>
        )}
      </div>

      <div className="review-footer">
        <span className="review-date">{formatDate(review.createdAt)}</span>

        <div className="review-actions">
          <span>Was this helpful?</span>
          <button
            className="btn-helpful"
            onClick={() => onHelpful(true)}
          >
            <i className="fa fa-thumbs-up" />
            Yes ({review.helpful})
          </button>
          <button
            className="btn-not-helpful"
            onClick={() => onHelpful(false)}
          >
            <i className="fa fa-thumbs-down" />
            No ({review.notHelpful})
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Write Review Modal
// ============================================================================

interface WriteReviewModalProps {
  itemName: string;
  review: Partial<Review>;
  onChange: (review: Partial<Review>) => void;
  onSubmit: () => void;
  onCancel: () => void;
}

const WriteReviewModal: React.FC<WriteReviewModalProps> = ({
  itemName,
  review,
  onChange,
  onSubmit,
  onCancel,
}) => {
  const [hoverRating, setHoverRating] = React.useState(0);

  return (
    <div className="bazaar-modal-overlay" onClick={onCancel}>
      <div className="write-review-modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Write a Review</h2>
          <button className="btn-close" onClick={onCancel}>
            <i className="fa fa-times" />
          </button>
        </div>

        <div className="modal-body">
          <p className="item-name">{itemName}</p>

          <div className="rating-input">
            <label>Your Rating *</label>
            <div className="star-rating-input">
              {[1, 2, 3, 4, 5].map(star => (
                <button
                  key={star}
                  type="button"
                  className={`star-btn ${star <= (hoverRating || review.rating || 0) ? 'active' : ''}`}
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(0)}
                  onClick={() => onChange({ ...review, rating: star })}
                >
                  <i className="fa fa-star" />
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label>Review Title *</label>
            <input
              type="text"
              className="form-input"
              placeholder="Summarize your review"
              value={review.title || ''}
              onChange={(e) => onChange({ ...review, title: e.target.value })}
              maxLength={100}
            />
          </div>

          <div className="form-group">
            <label>Your Review *</label>
            <textarea
              className="form-textarea"
              placeholder="Tell others about your experience with this item"
              value={review.content || ''}
              onChange={(e) => onChange({ ...review, content: e.target.value })}
              rows={6}
              minLength={50}
              maxLength={5000}
            />
            <span className="char-count">
              {(review.content || '').length} / 5000 characters (min 50)
            </span>
          </div>

          <div className="review-tips">
            <h4>Tips for a great review:</h4>
            <ul>
              <li>Be specific about what you liked or didn't like</li>
              <li>Mention how you used the item in your project</li>
              <li>Include information about documentation and support</li>
              <li>Avoid offensive language and personal attacks</li>
            </ul>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn-cancel" onClick={onCancel}>
            Cancel
          </button>
          <button
            className="btn-submit"
            onClick={onSubmit}
            disabled={!review.title || !review.content || (review.content?.length || 0) < 50}
          >
            Submit Review
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Helper Functions
// ============================================================================

function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  if (days < 30) return `${Math.floor(days / 7)} weeks ago`;
  if (days < 365) return `${Math.floor(days / 30)} months ago`;
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}
