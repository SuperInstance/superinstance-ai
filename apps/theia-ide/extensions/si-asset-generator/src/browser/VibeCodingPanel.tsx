/**
 * si-asset-generator - Vibe Coding Panel
 *
 * Panel for AI-powered workflow generation from natural language.
 */

import * as React from 'react';
import { AssetType } from '../common';

interface VibeCodingPanelProps {
  prompt: string;
  assetType: AssetType;
  isGenerating: boolean;
  onSubmit: (prompt: string) => void;
  onClose: () => void;
}

export const VibeCodingPanel: React.FC<VibeCodingPanelProps> = ({
  prompt,
  assetType,
  isGenerating,
  onSubmit,
  onClose,
}) => {
  const [localPrompt, setLocalPrompt] = React.useState(prompt);
  const [selectedAssetType, setSelectedAssetType] = React.useState(assetType);

  const handleSubmit = () => {
    if (localPrompt.trim()) {
      onSubmit(localPrompt);
    }
  };

  const examplePrompts: Record<AssetType, string[]> = {
    [AssetType.SPRITE_PIXEL]: [
      'A pixel art knight with blue armor and a sword',
      'Cute pixel art characters for a farming game',
      'Pixel art inventory icons for RPG items',
    ],
    [AssetType.SPRITE_ISOMETRIC]: [
      'Isometric stone castle tower',
      'Isometric fantasy tavern interior',
      'Isometric treasure chest with gold coins',
    ],
    [AssetType.MODEL_3D]: [
      'Fantasy sword with glowing runes',
      'Magical staff with crystal on top',
      'Realistic medieval shield',
    ],
    [AssetType.MODEL_VOXEL]: [
      'Voxel dragon character',
      'Voxel tree with apples',
      'Voxel car for a racing game',
    ],
    [AssetType.MODEL_LOW_POLY]: [
      'Low poly fantasy warrior',
      'Low poly tree with leaves',
      'Low poly sword and shield',
    ],
    [AssetType.AUDIO_SFX]: [
      'Magical spell cast sound with echo',
      'Coin pickup chime',
      'Sword clash impact sound',
    ],
    [AssetType.AUDIO_MUSIC]: [
      'Epic battle orchestra music',
      'Peaceful forest ambient',
      'Tense dungeon exploration music',
    ],
    [AssetType.AUDIO_AMBIENT]: [
      'Forest birds and wind',
      'Underwater bubbling sounds',
      'City street ambience',
    ],
    [AssetType.SHADER_GODOT]: [
      'Water shader with animated waves',
      'Holographic shader with scanlines',
      'Lava shader with flowing animation',
    ],
    [AssetType.SHADER_GLSL]: [
      'Bloom post-processing effect',
      'Chromatic aberration shader',
      'Film grain noise effect',
    ],
    [AssetType.PARTICLE_SYSTEM]: [
      'Fire particles with smoke',
      'Magic sparkles trail',
      'Explosion with debris',
    ],
    [AssetType.ANIMATION]: [
      'Character idle animation',
      'Sword attack combo',
      'Walking cycle animation',
    ],
    [AssetType.TEXTURE]: [
      'Seamless stone brick texture',
      'Wood floor planks texture',
      'Metal surface with rust',
    ],
    [AssetType.MATERIAL]: [
      'Water material with refraction',
      'Grass with wind animation',
      'Metallic car paint material',
    ],
  };

  return (
    <div className="si-vibe-panel-overlay" onClick={onClose}>
      <div className="si-vibe-panel" onClick={(e) => e.stopPropagation()}>
        <div className="si-vibe-panel-header">
          <div className="si-vibe-panel-title-group">
            <h2>
              <i className="fa fa-magic" />
              Vibe Coding
            </h2>
            <p>Describe what you want to create, and AI will build the workflow</p>
          </div>
          <button className="si-vibe-panel-close" onClick={onClose}>
            <i className="fa fa-times" />
          </button>
        </div>

        <div className="si-vibe-panel-body">
          <div className="si-vibe-prompt-section">
            <label htmlFor="vibe-prompt">What do you want to create?</label>
            <textarea
              id="vibe-prompt"
              className="si-vibe-prompt-input"
              placeholder="Example: A pixel art wizard character with a flowing robe and glowing staff..."
              value={localPrompt}
              onChange={(e) => setLocalPrompt(e.target.value)}
              rows={4}
              disabled={isGenerating}
            />
          </div>

          <div className="si-vibe-options-section">
            <label>Asset Type</label>
            <div className="si-vibe-asset-types">
              {Object.entries({
                pixel: { type: AssetType.SPRITE_PIXEL, label: 'Pixel Art', icon: 'fa-th' },
                isometric: { type: AssetType.SPRITE_ISOMETRIC, label: 'Isometric', icon: 'fa-cube' },
                '3d': { type: AssetType.MODEL_3D, label: '3D Model', icon: 'fa-cubes' },
                voxel: { type: AssetType.MODEL_VOXEL, label: 'Voxel', icon: 'fa-border-all' },
                audio: { type: AssetType.AUDIO_SFX, label: 'Sound', icon: 'fa-volume-up' },
                shader: { type: AssetType.SHADER_GODOT, label: 'Shader', icon: 'fa-code' },
              }).map(([key, { type, label, icon }]) => (
                <button
                  key={key}
                  className={`si-vibe-asset-type-btn ${selectedAssetType === type ? 'active' : ''}`}
                  onClick={() => setSelectedAssetType(type)}
                  disabled={isGenerating}
                >
                  <i className={`fa ${icon}`} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="si-vibe-examples-section">
            <label>Example Prompts</label>
            <div className="si-vibe-examples">
              {(examplePrompts[selectedAssetType] || examplePrompts[AssetType.SPRITE_PIXEL]).map((example, idx) => (
                <button
                  key={idx}
                  className="si-vibe-example-btn"
                  onClick={() => setLocalPrompt(example)}
                  disabled={isGenerating}
                >
                  <i className="fa fa-lightbulb" />
                  {example}
                </button>
              ))}
            </div>
          </div>

          {isGenerating && (
            <div className="si-vibe-generating">
              <div className="si-vibe-spinner">
                <i className="fa fa-circle-notch fa-spin" />
              </div>
              <p>AI is building your workflow...</p>
            </div>
          )}
        </div>

        <div className="si-vibe-panel-footer">
          <button className="si-vibe-btn si-vibe-btn-secondary" onClick={onClose} disabled={isGenerating}>
            Cancel
          </button>
          <button
            className="si-vibe-btn si-vibe-btn-primary"
            onClick={handleSubmit}
            disabled={!localPrompt.trim() || isGenerating}
          >
            <i className="fa fa-magic" />
            {isGenerating ? 'Generating...' : 'Generate Workflow'}
          </button>
        </div>
      </div>
    </div>
  );
};
