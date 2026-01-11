/**
 * StudyLoG.AI - G-Assist Language Selector Component
 *
 * Multi-language selection dropdown for speech recognition.
 * Supports all major languages with flag icons.
 */

import * as React from 'react';
import { injectable } from '@theia/core/shared/inversify';
import {
  SupportedLanguage,
  SUPPORTED_LANGUAGES,
  LanguageInfo,
} from '../common';

// ============================================================================
// Props Interface
// ============================================================================

export interface LanguageSelectorProps {
  currentLanguage: SupportedLanguage;
  onLanguageChange: (language: SupportedLanguage) => void;
  className?: string;
  showFlags?: boolean;
  showNativeNames?: boolean;
  compact?: boolean;
}

// ============================================================================
// Language Selector Component
// ============================================================================

@injectable()
export class LanguageSelector extends React.Component<LanguageSelectorProps> {
  private state = {
    isOpen: false,
    searchQuery: '',
  };

  private wrapperRef = React.createRef<HTMLDivElement>();
  private searchInputRef = React.createRef<HTMLInputElement>();

  componentDidMount(): void {
    document.addEventListener('mousedown', this.handleClickOutside);
  }

  componentWillUnmount(): void {
    document.removeEventListener('mousedown', this.handleClickOutside);
  }

  private handleClickOutside = (event: MouseEvent): void => {
    if (
      this.wrapperRef.current &&
      !this.wrapperRef.current.contains(event.target as Node)
    ) {
      this.setState({ isOpen: false });
    }
  };

  private toggleDropdown = (): void => {
    this.setState((prev) => ({
      isOpen: !prev.isOpen,
      searchQuery: '',
    }));

    if (!this.state.isOpen) {
      // Focus search input after dropdown opens
      setTimeout(() => {
        this.searchInputRef.current?.focus();
      }, 100);
    }
  };

  private selectLanguage = (language: SupportedLanguage): void => {
    this.props.onLanguageChange(language);
    this.setState({ isOpen: false, searchQuery: '' });
  };

  private handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>): void => {
    this.setState({ searchQuery: event.target.value });
  };

  private getFilteredLanguages(): LanguageInfo[] {
    const { searchQuery } = this.state;
    if (!searchQuery.trim()) {
      return SUPPORTED_LANGUAGES;
    }

    const query = searchQuery.toLowerCase();
    return SUPPORTED_LANGUAGES.filter(
      (lang) =>
        lang.name.toLowerCase().includes(query) ||
        lang.nativeName.toLowerCase().includes(query)
    );
  }

  private getCurrentLanguageInfo(): LanguageInfo {
    return (
      SUPPORTED_LANGUAGES.find((lang) => lang.code === this.props.currentLanguage) ||
      SUPPORTED_LANGUAGES[0]
    );
  }

  render(): React.ReactNode {
    const { isOpen, searchQuery } = this.state;
    const {
      className = '',
      showFlags = true,
      showNativeNames = true,
      compact = false,
    } = this.props;

    const currentLang = this.getCurrentLanguageInfo();
    const filteredLanguages = this.getFilteredLanguages();

    return (
      <div
        ref={this.wrapperRef}
        className={`gassist-language-selector ${className} ${compact ? 'compact' : ''}`}
      >
        <button
          className="language-selector-button"
          onClick={this.toggleDropdown}
          aria-label="Select language"
          aria-expanded={isOpen}
        >
          {showFlags && <span className="language-flag">{currentLang.flag}</span>}
          <span className="language-name">
            {compact ? currentLang.code.split('-')[0] : currentLang.name}
          </span>
          {!compact && showNativeNames && (
            <span className="language-native">{currentLang.nativeName}</span>
          )}
          <i className={`fa fa-chevron-${isOpen ? 'up' : 'down'}`} />
        </button>

        {isOpen && (
          <div className="language-dropdown">
            <div className="language-search">
              <i className="fa fa-search" />
              <input
                ref={this.searchInputRef}
                type="text"
                placeholder="Search languages..."
                value={searchQuery}
                onChange={this.handleSearchChange}
                className="language-search-input"
              />
            </div>

            <div className="language-list">
              {filteredLanguages.length === 0 ? (
                <div className="language-no-results">
                  <i className="fa fa-search" />
                  <span>No languages found</span>
                </div>
              ) : (
                filteredLanguages.map((lang) => (
                  <button
                    key={lang.code}
                    className={`language-option ${
                      lang.code === this.props.currentLanguage ? 'selected' : ''
                    }`}
                    onClick={() => this.selectLanguage(lang.code as SupportedLanguage)}
                  >
                    {showFlags && <span className="language-flag">{lang.flag}</span>}
                    <div className="language-info">
                      <span className="language-name">{lang.name}</span>
                      {showNativeNames && (
                        <span className="language-native">{lang.nativeName}</span>
                      )}
                    </div>
                    {lang.code === this.props.currentLanguage && (
                      <i className="fa fa-check language-check" />
                    )}
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    );
  }
}

// ============================================================================
// Language Grid Component (for settings panel)
// ============================================================================

export interface LanguageGridProps {
  currentLanguage: SupportedLanguage;
  onLanguageChange: (language: SupportedLanguage) => void;
  className?: string;
}

@injectable()
export class LanguageGrid extends React.Component<LanguageGridProps> {
  render(): React.ReactNode {
    const { currentLanguage, onLanguageChange, className = '' } = this.props;

    const categories = [
      {
        name: 'Popular',
        languages: SUPPORTED_LANGUAGES.filter((lang) =>
          ['en-US', 'en-GB', 'es-ES', 'fr-FR', 'de-DE'].includes(lang.code)
        ),
      },
      {
        name: 'Asian',
        languages: SUPPORTED_LANGUAGES.filter((lang) =>
          ['zh-CN', 'ja-JP', 'ko-KR'].includes(lang.code)
        ),
      },
      {
        name: 'Other',
        languages: SUPPORTED_LANGUAGES.filter((lang) =>
          ['it-IT', 'pt-BR'].includes(lang.code)
        ),
      },
    ];

    return (
      <div className={`gassist-language-grid ${className}`}>
        {categories.map((category) => (
          <div key={category.name} className="language-category">
            <h4 className="language-category-name">{category.name}</h4>
            <div className="language-grid-items">
              {category.languages.map((lang) => (
                <button
                  key={lang.code}
                  className={`language-grid-item ${
                    lang.code === currentLanguage ? 'selected' : ''
                  }`}
                  onClick={() => onLanguageChange(lang.code as SupportedLanguage)}
                  title={`${lang.name} (${lang.nativeName})`}
                >
                  <span className="language-flag">{lang.flag}</span>
                  <span className="language-code">{lang.code}</span>
                  {lang.code === currentLanguage && (
                    <i className="fa fa-check language-check" />
                  )}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }
}

// ============================================================================
// Quick Language Switcher (for toolbar)
// ============================================================================

export interface QuickLanguageSwitcherProps {
  currentLanguage: SupportedLanguage;
  onLanguageChange: (language: SupportedLanguage) => void;
  className?: string;
}

@injectable()
export class QuickLanguageSwitcher extends React.Component<QuickLanguageSwitcherProps> {
  private state = {
    showMenu: false,
  };

  private toggleMenu = (): void => {
    this.setState((prev) => ({ showMenu: !prev.showMenu }));
  };

  private cycleLanguage = (): void => {
    const currentIndex = SUPPORTED_LANGUAGES.findIndex(
      (lang) => lang.code === this.props.currentLanguage
    );
    const nextIndex = (currentIndex + 1) % SUPPORTED_LANGUAGES.length;
    this.props.onLanguageChange(SUPPORTED_LANGUAGES[nextIndex].code as SupportedLanguage);
  };

  render(): React.ReactNode {
    const { showMenu } = this.state;
    const { currentLanguage, className = '' } = this.props;

    const currentLang = SUPPORTED_LANGUAGES.find(
      (lang) => lang.code === currentLanguage
    ) || SUPPORTED_LANGUAGES[0];

    const popularLanguages = SUPPORTED_LANGUAGES.filter((lang) =>
      ['en-US', 'en-GB', 'es-ES', 'fr-FR', 'de-DE', 'zh-CN', 'ja-JP'].includes(lang.code)
    );

    return (
      <div className={`gassist-quick-language-switcher ${className}`}>
        <button
          className="quick-language-button"
          onClick={this.toggleMenu}
          title={`Current language: ${currentLang.name}`}
        >
          <span className="language-flag">{currentLang.flag}</span>
        </button>

        {showMenu && (
          <div className="quick-language-menu">
            {popularLanguages.map((lang) => (
              <button
                key={lang.code}
                className={`quick-language-option ${
                  lang.code === currentLanguage ? 'selected' : ''
                }`}
                onClick={() => {
                  this.props.onLanguageChange(lang.code as SupportedLanguage);
                  this.setState({ showMenu: false });
                }}
              >
                <span className="language-flag">{lang.flag}</span>
                <span className="language-name">{lang.name}</span>
              </button>
            ))}
            <button
              className="quick-language-option cycle-button"
              onClick={() => {
                this.cycleLanguage();
                this.setState({ showMenu: false });
              }}
            >
              <i className="fa fa-sync" />
              <span>Cycle languages</span>
            </button>
          </div>
        )}
      </div>
    );
  }
}

// ============================================================================
// Export All
// ============================================================================

export default LanguageSelector;
