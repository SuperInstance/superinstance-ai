/**
 * StudyLoG.AI - Bazaar Publish Wizard
 *
 * Multi-step wizard for publishing content to the marketplace.
 */

import * as React from 'react';
import { ContentType, ContentCategory, LICENSE_OPTIONS, CONTENT_TYPE_NAMES, CATEGORY_NAMES, GODOT_VERSIONS } from '../common';

interface PublishWizardProps {
  onClose: () => void;
  onPublish: (data: PublishData) => void;
}

export interface PublishData {
  itemType: ContentType;
  title: string;
  description: string;
  longDescription?: string;
  category: ContentCategory;
  tags: string[];
  files: File[];
  screenshots: File[];
  thumbnail?: File;
  pricing: {
    free: boolean;
    price?: number;
  };
  license: string;
  godotVersion: string[];
  commercialUse: boolean;
  redistributionAllowed: boolean;
  draft: boolean;
}

type WizardStep = 'type' | 'details' | 'files' | 'media' | 'pricing' | 'review';

interface FileUpload {
  file: File;
  id: string;
}

export const PublishWizard: React.FC<PublishWizardProps> = ({ onClose, onPublish }) => {
  const [currentStep, setCurrentStep] = React.useState<WizardStep>('type');
  const [publishData, setPublishData] = React.useState<Partial<PublishData>>({
    free: true,
    license: 'MIT',
    godotVersion: ['4.2'],
    commercialUse: true,
    redistributionAllowed: true,
    tags: [],
    files: [],
    screenshots: [],
  });
  const [fileUploads, setFileUploads] = React.useState<FileUpload[]>([]);
  const [screenshotUploads, setScreenshotUploads] = React.useState<FileUpload[]>([]);
  const [thumbnailUpload, setThumbnailUpload] = React.useState<File | null>(null);
  const [isPublishing, setIsPublishing] = React.useState(false);
  const [publishProgress, setPublishProgress] = React.useState(0);

  const steps: { id: WizardStep; label: string; icon: string }[] = [
    { id: 'type', label: 'Type', icon: 'fa-cube' },
    { id: 'details', label: 'Details', icon: 'fa-info-circle' },
    { id: 'files', label: 'Files', icon: 'fa-file-archive' },
    { id: 'media', label: 'Media', icon: 'fa-image' },
    { id: 'pricing', label: 'Pricing', icon: 'fa-dollar-sign' },
    { id: 'review', label: 'Review', icon: 'fa-check-circle' },
  ];

  const currentStepIndex = steps.findIndex(s => s.id === currentStep);

  const canProceed = () => {
    switch (currentStep) {
      case 'type':
        return publishData.itemType && publishData.category;
      case 'details':
        return publishData.title && publishData.description && publishData.tags && publishData.tags.length > 0;
      case 'files':
        return fileUploads.length > 0;
      case 'media':
        return thumbnailUpload && screenshotUploads.length > 0;
      case 'pricing':
        return true;
      case 'review':
        return true;
      default:
        return false;
    }
  };

  const handleNext = () => {
    const nextIndex = Math.min(currentStepIndex + 1, steps.length - 1);
    setCurrentStep(steps[nextIndex].id);
  };

  const handleBack = () => {
    const prevIndex = Math.max(currentStepIndex - 1, 0);
    setCurrentStep(steps[prevIndex].id);
  };

  const handleFileAdd = (files: FileList | null) => {
    if (!files) return;
    const newUploads: FileUpload[] = Array.from(files).map(file => ({
      file,
      id: `file_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    }));
    setFileUploads(prev => [...prev, ...newUploads]);
    setPublishData(prev => ({ ...prev, files: [...(prev.files || []), ...newUploads.map(u => u.file)] }));
  };

  const handleFileRemove = (id: string) => {
    setFileUploads(prev => prev.filter(u => u.id !== id));
  };

  const handleScreenshotAdd = (files: FileList | null) => {
    if (!files) return;
    const newUploads: FileUpload[] = Array.from(files).slice(0, 10 - screenshotUploads.length).map(file => ({
      file,
      id: `screenshot_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    }));
    setScreenshotUploads(prev => [...prev, ...newUploads]);
  };

  const handleScreenshotRemove = (id: string) => {
    setScreenshotUploads(prev => prev.filter(u => u.id !== id));
  };

  const handleThumbnailChange = (file: File | null) => {
    setThumbnailUpload(file);
    if (file) {
      setPublishData(prev => ({ ...prev, thumbnail: file }));
    }
  };

  const handlePublish = async () => {
    setIsPublishing(true);

    // Simulate upload progress
    for (let i = 0; i <= 100; i += 5) {
      await new Promise(resolve => setTimeout(resolve, 100));
      setPublishProgress(i);
    }

    onPublish({
      ...publishData,
      files: fileUploads.map(u => u.file),
      screenshots: screenshotUploads.map(u => u.file),
      draft: false,
    } as PublishData);
  };

  const handleSaveDraft = async () => {
    setIsPublishing(true);

    // Simulate save
    await new Promise(resolve => setTimeout(resolve, 500));

    onPublish({
      ...publishData,
      files: fileUploads.map(u => u.file),
      screenshots: screenshotUploads.map(u => u.file),
      draft: true,
    } as PublishData);
  };

  return (
    <div className="bazaar-publish-wizard" onClick={onClose}>
      <div className="wizard-container" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="wizard-header">
          <h2>Publish to Bazaar</h2>
          <button className="btn-close" onClick={onClose}>
            <i className="fa fa-times" />
          </button>
        </div>

        {/* Progress Steps */}
        <div className="wizard-steps">
          {steps.map((step, index) => (
            <div
              key={step.id}
              className={`step ${index === currentStepIndex ? 'active' : ''} ${index < currentStepIndex ? 'completed' : ''}`}
            >
              <div className="step-indicator">
                {index < currentStepIndex ? (
                  <i className="fa fa-check" />
                ) : (
                  <i className={`fa ${step.icon}`} />
                )}
              </div>
              <span className="step-label">{step.label}</span>
              {index < steps.length - 1 && <div className="step-connector" />}
            </div>
          ))}
        </div>

        {/* Step Content */}
        <div className="wizard-content">
          {currentStep === 'type' && (
            <TypeStep data={publishData} onChange={setPublishData} />
          )}

          {currentStep === 'details' && (
            <DetailsStep data={publishData} onChange={setPublishData} />
          )}

          {currentStep === 'files' && (
            <FilesStep
              fileUploads={fileUploads}
              onFileAdd={handleFileAdd}
              onFileRemove={handleFileRemove}
            />
          )}

          {currentStep === 'media' && (
            <MediaStep
              thumbnailUpload={thumbnailUpload}
              screenshotUploads={screenshotUploads}
              onThumbnailChange={handleThumbnailChange}
              onScreenshotAdd={handleScreenshotAdd}
              onScreenshotRemove={handleScreenshotRemove}
            />
          )}

          {currentStep === 'pricing' && (
            <PricingStep data={publishData} onChange={setPublishData} />
          )}

          {currentStep === 'review' && (
            <ReviewStep
              data={publishData}
              fileUploads={fileUploads}
              screenshotUploads={screenshotUploads}
              thumbnailUpload={thumbnailUpload}
            />
          )}
        </div>

        {/* Publish Progress */}
        {isPublishing && (
          <div className="publish-progress">
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${publishProgress}%` }} />
            </div>
            <span className="progress-text">
              {publishProgress < 50 ? 'Uploading files...' : publishProgress < 80 ? 'Processing...' : 'Publishing...'} {publishProgress}%
            </span>
          </div>
        )}

        {/* Footer */}
        <div className="wizard-footer">
          <button
            className="btn-back"
            onClick={handleBack}
            disabled={currentStepIndex === 0 || isPublishing}
          >
            <i className="fa fa-arrow-left" />
            Back
          </button>

          <div className="footer-actions">
            {currentStep === 'review' ? (
              <>
                <button
                  className="btn-draft"
                  onClick={handleSaveDraft}
                  disabled={isPublishing}
                >
                  <i className="fa fa-save" />
                  Save as Draft
                </button>
                <button
                  className="btn-publish"
                  onClick={handlePublish}
                  disabled={!canProceed() || isPublishing}
                >
                  <i className="fa fa-upload" />
                  Publish Now
                </button>
              </>
            ) : (
              <button
                className="btn-next"
                onClick={handleNext}
                disabled={!canProceed() || isPublishing}
              >
                Next
                <i className="fa fa-arrow-right" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Step Components
// ============================================================================

interface StepProps {
  data: Partial<PublishData>;
  onChange: (data: Partial<PublishData>) => void;
}

const TypeStep: React.FC<StepProps> = ({ data, onChange }) => (
  <div className="step-content-type">
    <h3>What type of content are you publishing?</h3>

    <div className="content-types-grid">
      {(Object.keys(CONTENT_TYPE_NAMES) as ContentType[]).map(type => (
        <button
          key={type}
          className={`type-card ${data.itemType === type ? 'selected' : ''}`}
          onClick={() => onChange({ ...data, itemType: type })}
        >
          <i className={`fa ${document.getElementById(type + '-icon')?.textContent || 'fa-file'}`} />
          <span>{CONTENT_TYPE_NAMES[type]}</span>
        </button>
      ))}
    </div>

    <h3>Category</h3>
    <div className="categories-grid">
      {(Object.keys(CATEGORY_NAMES) as ContentCategory[]).map(category => (
        <button
          key={category}
          className={`category-card ${data.category === category ? 'selected' : ''}`}
          onClick={() => onChange({ ...data, category })}
        >
          <span>{CATEGORY_NAMES[category]}</span>
        </button>
      ))}
    </div>
  </div>
);

const DetailsStep: React.FC<StepProps> = ({ data, onChange }) => {
  const [tagInput, setTagInput] = React.useState('');

  const handleAddTag = () => {
    if (tagInput && !data.tags?.includes(tagInput)) {
      onChange({ ...data, tags: [...(data.tags || []), tagInput.toLowerCase().replace(/\s+/g, '-')] });
      setTagInput('');
    }
  };

  const handleRemoveTag = (tag: string) => {
    onChange({ ...data, tags: data.tags?.filter(t => t !== tag) });
  };

  return (
    <div className="step-content-details">
      <div className="form-group">
        <label>Title *</label>
        <input
          type="text"
          className="form-input"
          placeholder="Enter a catchy title for your content"
          value={data.title || ''}
          onChange={(e) => onChange({ ...data, title: e.target.value })}
          maxLength={100}
        />
        <span className="form-hint">{(data.title || '').length}/100 characters</span>
      </div>

      <div className="form-group">
        <label>Short Description *</label>
        <textarea
          className="form-textarea"
          placeholder="Briefly describe your content (will be shown in search results)"
          value={data.description || ''}
          onChange={(e) => onChange({ ...data, description: e.target.value })}
          maxLength={250}
          rows={3}
        />
        <span className="form-hint">{(data.description || '').length}/250 characters</span>
      </div>

      <div className="form-group">
        <label>Long Description</label>
        <textarea
          className="form-textarea"
          placeholder="Provide detailed information about features, usage instructions, etc."
          value={data.longDescription || ''}
          onChange={(e) => onChange({ ...data, longDescription: e.target.value })}
          rows={6}
        />
        <div className="formatting-toolbar">
          <button type="button"><i className="fa fa-bold" /></button>
          <button type="button"><i className="fa fa-italic" /></button>
          <button type="button"><i className="fa fa-list-ul" /></button>
          <button type="button"><i className="fa fa-link" /></button>
          <button type="button"><i className="fa fa-code" /></button>
        </div>
      </div>

      <div className="form-group">
        <label>Tags *</label>
        <div className="tags-input">
          <input
            type="text"
            className="form-input"
            placeholder="Add tags and press Enter"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyPress={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddTag();
              }
            }}
          />
          <button type="button" className="btn-add-tag" onClick={handleAddTag}>
            <i className="fa fa-plus" />
          </button>
        </div>
        <div className="tags-list">
          {data.tags?.map(tag => (
            <span key={tag} className="tag">
              #{tag}
              <button onClick={() => handleRemoveTag(tag)}>
                <i className="fa fa-times" />
              </button>
            </span>
          ))}
        </div>
        <span className="form-hint">Add at least 3 tags to help users discover your content</span>
      </div>

      <div className="form-group">
        <label>Godot Version Compatibility *</label>
        <div className="version-toggles">
          {GODOT_VERSIONS.map(version => (
            <button
              key={version}
              className={`version-toggle ${data.godotVersion?.includes(version) ? 'active' : ''}`}
              onClick={() => {
                const versions = data.godotVersion?.includes(version)
                  ? data.godotVersion.filter(v => v !== version)
                  : [...(data.godotVersion || []), version];
                onChange({ ...data, godotVersion: versions });
              }}
            >
              {version}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

interface FilesStepProps {
  fileUploads: FileUpload[];
  onFileAdd: (files: FileList) => void;
  onFileRemove: (id: string) => void;
}

const FilesStep: React.FC<FilesStepProps> = ({ fileUploads, onFileAdd, onFileRemove }) => {
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files) {
      onFileAdd(e.dataTransfer.files);
    }
  };

  const totalSize = fileUploads.reduce((sum, upload) => sum + upload.file.size, 0);

  return (
    <div className="step-content-files">
      <div
        className="drop-zone"
        onDrop={handleDrop}
        onDragOver={(e) => e.preventDefault()}
        onClick={() => fileInputRef.current?.click()}
      >
        <i className="fa fa-cloud-upload-alt fa-3x" />
        <h3>Drag & Drop Files Here</h3>
        <p>or click to browse</p>
        <span className="drop-info">Supports .tscn, .gd, .gdshader, .png, .jpg, .glb, .gltf and more</span>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          style={{ display: 'none' }}
          onChange={(e) => e.target.files && onFileAdd(e.target.files)}
        />
      </div>

      {fileUploads.length > 0 && (
        <div className="files-list">
          <div className="files-header">
            <span>{fileUploads.length} files • {formatFileSize(totalSize)}</span>
          </div>
          {fileUploads.map(upload => (
            <div key={upload.id} className="file-item">
              <i className={`fa ${getFileIcon(upload.file.name)} file-icon`} />
              <span className="file-name">{upload.file.name}</span>
              <span className="file-size">{formatFileSize(upload.file.size)}</span>
              <button
                className="btn-remove"
                onClick={() => onFileRemove(upload.id)}
              >
                <i className="fa fa-times" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="upload-guidelines">
        <h4>Upload Guidelines</h4>
        <ul>
          <li>Maximum total upload size: 100MB</li>
          <li>Include a README.md with installation instructions</li>
          <li>Organize files in a logical directory structure</li>
          <li>Remove any unnecessary files before uploading</li>
        </ul>
      </div>
    </div>
  );
};

interface MediaStepProps {
  thumbnailUpload: File | null;
  screenshotUploads: FileUpload[];
  onThumbnailChange: (file: File | null) => void;
  onScreenshotAdd: (files: FileList) => void;
  onScreenshotRemove: (id: string) => void;
}

const MediaStep: React.FC<MediaStepProps> = ({
  thumbnailUpload,
  screenshotUploads,
  onThumbnailChange,
  onScreenshotAdd,
  onScreenshotRemove,
}) => {
  const thumbnailInputRef = React.useRef<HTMLInputElement>(null);
  const screenshotInputRef = React.useRef<HTMLInputElement>(null);

  const handleThumbnailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onThumbnailChange(e.target.files[0]);
    }
  };

  return (
    <div className="step-content-media">
      <div className="media-section">
        <h3>Thumbnail *</h3>
        <p className="section-hint">This image will be shown in search results. Recommended: 400x300px.</p>

        <div
          className={`thumbnail-upload ${thumbnailUpload ? 'has-image' : ''}`}
          onClick={() => thumbnailInputRef.current?.click()}
        >
          {thumbnailUpload ? (
            <img src={URL.createObjectURL(thumbnailUpload)} alt="Thumbnail" />
          ) : (
            <>
              <i className="fa fa-image fa-2x" />
              <span>Upload Thumbnail</span>
            </>
          )}
          <input
            ref={thumbnailInputRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={handleThumbnailChange}
          />
        </div>
      </div>

      <div className="media-section">
        <h3>Screenshots *</h3>
        <p className="section-hint">Add up to 10 screenshots to showcase your content.</p>

        <div className="screenshots-grid">
          {screenshotUploads.map((upload, index) => (
            <div key={upload.id} className="screenshot-item">
              <img src={URL.createObjectURL(upload.file)} alt={`Screenshot ${index + 1}`} />
              <button
                className="btn-remove"
                onClick={() => onScreenshotRemove(upload.id)}
              >
                <i className="fa fa-times" />
              </button>
              <span className="screenshot-number">{index + 1}</span>
            </div>
          ))}
          {screenshotUploads.length < 10 && (
            <div
              className="screenshot-add"
              onClick={() => screenshotInputRef.current?.click()}
            >
              <i className="fa fa-plus fa-2x" />
              <span>Add Screenshot</span>
              <input
                ref={screenshotInputRef}
                type="file"
                accept="image/*"
                multiple
                style={{ display: 'none' }}
                onChange={(e) => e.target.files && onScreenshotAdd(e.target.files)}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const PricingStep: React.FC<StepProps> = ({ data, onChange }) => (
  <div className="step-content-pricing">
    <div className="pricing-toggle">
      <button
        className={`pricing-option ${data.free ? 'active' : ''}`}
        onClick={() => onChange({ ...data, free: true })}
      >
        <i className="fa fa-gift" />
        <span>Free</span>
        <small>Share your content with the community</small>
      </button>
      <button
        className={`pricing-option ${!data.free ? 'active' : ''}`}
        onClick={() => onChange({ ...data, free: false })}
      >
        <i className="fa fa-dollar-sign" />
        <span>Paid</span>
        <small>Earn money from your work</small>
      </button>
    </div>

    {!data.free && (
      <div className="price-input-group">
        <label>Price (USD)</label>
        <div className="price-input-wrapper">
          <span>$</span>
          <input
            type="number"
            min="1"
            max="500"
            step="1"
            value={data.price || ''}
            onChange={(e) => onChange({ ...data, price: parseFloat(e.target.value) || 0 })}
            placeholder="9.99"
          />
        </div>
        <span className="form-hint">Platform fee: 15% | You receive: 85%</span>
      </div>
    )}

    <div className="license-section">
      <h3>License *</h3>
      <select
        className="form-select"
        value={data.license || ''}
        onChange={(e) => onChange({ ...data, license: e.target.value })}
      >
        {LICENSE_OPTIONS.map(option => (
          <option key={option.id} value={option.id}>
            {option.name} {option.allowsCommercial ? '(Commercial use allowed)' : '(Personal use only)'}
          </option>
        ))}
      </select>
    </div>

    <div className="permissions-section">
      <h3>Permissions</h3>
      <label className="permission-checkbox">
        <input
          type="checkbox"
          checked={data.commercialUse}
          onChange={(e) => onChange({ ...data, commercialUse: e.target.checked })}
        />
        <div>
          <strong>Allow Commercial Use</strong>
          <small>Purchasers can use this in commercial projects</small>
        </div>
      </label>
      <label className="permission-checkbox">
        <input
          type="checkbox"
          checked={data.redistributionAllowed}
          onChange={(e) => onChange({ ...data, redistributionAllowed: e.target.checked })}
        />
        <div>
          <strong>Allow Redistribution</strong>
          <small>Purchasers can redistribute this content (modified or unmodified)</small>
        </div>
      </label>
    </div>
  </div>
);

interface ReviewStepProps {
  data: Partial<PublishData>;
  fileUploads: FileUpload[];
  screenshotUploads: FileUpload[];
  thumbnailUpload: File | null;
}

const ReviewStep: React.FC<ReviewStepProps> = ({ data, fileUploads, screenshotUploads, thumbnailUpload }) => (
  <div className="step-content-review">
    <h3>Review Your Listing</h3>
    <p>Please review all information before publishing.</p>

    <div className="review-grid">
      <div className="review-section">
        <h4>Basic Information</h4>
        <div className="review-row">
          <span>Type:</span>
          <strong>{data.itemType && CONTENT_TYPE_NAMES[data.itemType]}</strong>
        </div>
        <div className="review-row">
          <span>Category:</span>
          <strong>{data.category && CATEGORY_NAMES[data.category]}</strong>
        </div>
        <div className="review-row">
          <span>Title:</span>
          <strong>{data.title}</strong>
        </div>
        <div className="review-row">
          <span>Version:</span>
          <strong>1.0.0</strong>
        </div>
        <div className="review-row">
          <span>Godot:</span>
          <strong>{data.godotVersion?.join(', ')}</strong>
        </div>
      </div>

      <div className="review-section">
        <h4>Pricing & License</h4>
        <div className="review-row">
          <span>Price:</span>
          <strong>{data.free ? 'Free' : `$${data.price}`}</strong>
        </div>
        <div className="review-row">
          <span>License:</span>
          <strong>{data.license}</strong>
        </div>
        <div className="review-row">
          <span>Commercial Use:</span>
          <strong>{data.commercialUse ? 'Allowed' : 'Not Allowed'}</strong>
        </div>
      </div>

      <div className="review-section">
        <h4>Content</h4>
        <div className="review-row">
          <span>Files:</span>
          <strong>{fileUploads.length} files</strong>
        </div>
        <div className="review-row">
          <span>Screenshots:</span>
          <strong>{screenshotUploads.length} images</strong>
        </div>
        <div className="review-row">
          <span>Tags:</span>
          <strong>{data.tags?.map(t => `#${t}`).join(' ')}</strong>
        </div>
      </div>

      <div className="review-section">
        <h4>Description</h4>
        <p>{data.description}</p>
      </div>
    </div>

    {thumbnailUpload && (
      <div className="review-thumbnail">
        <h4>Thumbnail Preview</h4>
        <img src={URL.createObjectURL(thumbnailUpload)} alt="Thumbnail" />
      </div>
    )}
  </div>
);

// ============================================================================
// Helper Functions
// ============================================================================

function getFileIcon(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase();
  const icons: Record<string, string> = {
    tscn: 'fa-cube',
    gd: 'fa-code',
    gdshader: 'fa-palette',
    png: 'fa-image',
    jpg: 'fa-image',
    jpeg: 'fa-image',
    glb: 'fa-shapes',
    gltf: 'fa-shapes',
    mp3: 'fa-music',
    ogg: 'fa-music',
    wav: 'fa-music',
    md: 'fa-file-alt',
    txt: 'fa-file-alt',
  };
  return icons[ext || ''] || 'fa-file';
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}
