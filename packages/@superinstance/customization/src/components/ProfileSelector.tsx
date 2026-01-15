/**
 * User Customization Framework - Profile Selector Component
 *
 * Allows users to select, create, clone, and delete profiles
 */

import React, { useState, useEffect } from 'react';
import { useCustomizationStore } from '../core/store';
import { ProfileManager } from '../profiles/manager';
import { UserPersona } from '../core/types';
import {
  User,
  Plus,
  Copy,
  Trash2,
  Download,
  Upload,
  Star,
  Gamepad2,
  GraduationCap,
  Hammer,
  ChalkboardTeacher,
  Code,
} from 'lucide-react';

export interface ProfileSelectorProps {
  profile: any;
  onProfileChange: (profileId: string) => void;
}

/**
 * Persona icon mapping
 */
const personaIcons: Record<UserPersona, React.ElementType> = {
  [UserPersona.GAMER]: Gamepad2,
  [UserPersona.STUDENT]: GraduationCap,
  [UserPersona.GAME_MAKER]: Hammer,
  [UserPersona.EDUCATOR]: ChalkboardTeacher,
  [UserPersona.DEVELOPER]: Code,
};

/**
 * Profile card component
 */
interface ProfileCardProps {
  profile: any;
  isActive: boolean;
  onClick: () => void;
  onClone: () => void;
  onDelete: () => void;
}

const ProfileCard: React.FC<ProfileCardProps> = ({ profile, isActive, onClick, onClone, onDelete }) => {
  const PersonaIcon = personaIcons[profile.persona];

  return (
    <div className={`profile-card ${isActive ? 'active' : ''}`} onClick={onClick}>
      <div className="profile-card-header">
        <PersonaIcon size={24} />
        {profile.metadata?.isTemplate && <Star size={16} className="template-badge" />}
      </div>
      <div className="profile-card-body">
        <h3>{profile.name}</h3>
        <p className="profile-persona">{profile.persona.replace('_', ' ')}</p>
        <p className="profile-level">{profile.experienceLevel}</p>
      </div>
      <div className="profile-card-footer">
        <button
          className="icon-button"
          onClick={(e) => {
            e.stopPropagation();
            onClone();
          }}
          title="Clone profile"
        >
          <Copy size={16} />
        </button>
        {!profile.metadata?.isTemplate && (
          <button
            className="icon-button danger"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            title="Delete profile"
          >
            <Trash2 size={16} />
          </button>
        )}
      </div>
    </div>
  );
};

/**
 * New profile form component
 */
interface NewProfileFormProps {
  onClose: () => void;
  onCreate: (persona: UserPersona, name: string) => void;
}

const NewProfileForm: React.FC<NewProfileFormProps> = ({ onClose, onCreate }) => {
  const [selectedPersona, setSelectedPersona] = useState<UserPersona>(UserPersona.STUDENT);
  const [profileName, setProfileName] = useState('');

  const personas = [
    { id: UserPersona.GAMER, label: 'Gamer', icon: Gamepad2 },
    { id: UserPersona.STUDENT, label: 'Student', icon: GraduationCap },
    { id: UserPersona.GAME_MAKER, label: 'Game Maker', icon: Hammer },
    { id: UserPersona.EDUCATOR, label: 'Educator', icon: ChalkboardTeacher },
    { id: UserPersona.DEVELOPER, label: 'Developer', icon: Code },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (profileName.trim()) {
      onCreate(selectedPersona, profileName.trim());
      onClose();
    }
  };

  return (
    <div className="new-profile-form-overlay" onClick={onClose}>
      <div className="new-profile-form" onClick={(e) => e.stopPropagation()}>
        <div className="form-header">
          <h2>Create New Profile</h2>
          <button className="close-button" onClick={onClose}>
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label>Profile Name</label>
            <input
              type="text"
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              placeholder="My Profile"
              autoFocus
            />
          </div>

          <div className="form-field">
            <label>Select Persona</label>
            <div className="persona-selector">
              {personas.map((persona) => {
                const Icon = persona.icon;
                return (
                  <button
                    key={persona.id}
                    type="button"
                    className={`persona-option ${selectedPersona === persona.id ? 'selected' : ''}`}
                    onClick={() => setSelectedPersona(persona.id)}
                  >
                    <Icon size={32} />
                    <span>{persona.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="form-actions">
            <button type="button" className="secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="primary" disabled={!profileName.trim()}>
              Create Profile
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/**
 * Profile Selector Component
 */
export const ProfileSelector: React.FC<ProfileSelectorProps> = ({ profile, onProfileChange }) => {
  const [showNewForm, setShowNewForm] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const profiles = useCustomizationStore((state) => state.profiles);
  const manager = new ProfileManager();

  const handleClone = (profileId: string) => {
    const profile = profiles.find((p) => p.id === profileId);
    if (profile) {
      const newName = `${profile.name} (Copy)`;
      const cloned = manager.cloneProfile(profileId, newName);
      onProfileChange(cloned.id);
    }
  };

  const handleDelete = (profileId: string) => {
    if (confirm('Are you sure you want to delete this profile?')) {
      manager.deleteProfile(profileId);
    }
  };

  const handleCreate = (persona: UserPersona, name: string) => {
    const newProfile = manager.quickSetup(persona, name);
    onProfileChange(newProfile.id);
  };

  const handleExport = () => {
    try {
      const json = manager.exportProfile(profile.id);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${profile.name.replace(/\s+/g, '_')}_profile.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      alert('Failed to export profile');
    }
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = event.target?.result as string;
        const imported = manager.importProfile(json);
        onProfileChange(imported.id);
        setImportError(null);
      } catch (error) {
        setImportError('Invalid profile file');
      }
    };
    reader.readAsText(file);
    e.target.value = ''; // Reset input
  };

  return (
    <div className="profile-selector">
      {/* Actions */}
      <div className="profile-actions">
        <button className="action-button primary" onClick={() => setShowNewForm(true)}>
          <Plus size={20} />
          New Profile
        </button>
        <button className="action-button" onClick={handleExport} title="Export current profile">
          <Download size={20} />
          Export
        </button>
        <label className="action-button" title="Import profile">
          <Upload size={20} />
          Import
          <input type="file" accept=".json" onChange={handleImport} style={{ display: 'none' }} />
        </label>
      </div>

      {importError && <div className="error-message">{importError}</div>}

      {/* Profile Grid */}
      <div className="profile-grid">
        {profiles.map((p) => (
          <ProfileCard
            key={p.id}
            profile={p}
            isActive={p.id === profile.id}
            onClick={() => onProfileChange(p.id)}
            onClone={() => handleClone(p.id)}
            onDelete={() => handleDelete(p.id)}
          />
        ))}
      </div>

      {/* New Profile Form */}
      {showNewForm && <NewProfileForm onClose={() => setShowNewForm(false)} onCreate={handleCreate} />}
    </div>
  );
};
