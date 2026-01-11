# Bazaar Community Marketplace Extension

The **Bazaar** extension for Theia IDE provides a comprehensive community marketplace for browsing, installing, and publishing Godot assets, scripts, shaders, tutorials, and educational content.

## Features

### Content Browsing
- **Grid/List Views** - Browse marketplace items in comfortable grid or list layouts
- **Advanced Search** - Full-text search with filters for content type, category, price, rating, and Godot version
- **Content Preview** - Detailed preview panel with screenshots, reviews, and compatibility info
- **Tag Cloud** - Popular tags for quick content discovery
- **Featured Collections** - Curated collections of essential assets

### Content Types Supported
- **Godot Scenes** (`.tscn`) - Complete scene files ready to import
- **GDScript** (`.gd`) - Reusable script components
- **Shaders** (`.gdshader`) - Visual effects and materials
- **3D Assets** (glTF, GLB) - Models and prefabs
- **Audio** (MP3, OGG) - Sound effects and music
- **Textures** - Images and texture packs
- **Tutorials** - Learning materials
- **Agent Configurations** - AI agent presets
- **Learning Modules** - Complete educational modules
- **Project Templates** - Starter projects
- **Plugins** - Godot editor plugins

### Installation Management
- **One-Click Installation** - Install assets directly to your project
- **Version Management** - Track installed versions and check for updates
- **Update Notifications** - Get notified when updates are available
- **Rollback Support** - Rollback to previous versions if needed
- **Dependency Resolution** - Automatic dependency installation
- **Download History** - Full history of all downloads

### Publishing
- **Multi-Step Wizard** - Guided publishing flow for new content
- **File Upload** - Drag-and-drop file upload with progress tracking
- **Screenshot Management** - Upload up to 10 screenshots
- **Pricing Options** - Free or paid content support
- **License Selection** - Multiple license options including MIT, GPL, Apache, CC
- **Draft Saving** - Save work as draft and publish later

### Community Features
- **Reviews & Ratings** - Rate and review purchased/downloaded items
- **Wishlist** - Save items for later
- **Creator Profiles** - View creator portfolios and stats
- **Follow Creators** - Get notified of new releases from favorite creators
- **Helpful Votes** - Vote on helpful reviews

## Commands

| Command | ID | Description |
|---------|-----|-------------|
| **Open Bazaar Marketplace** | `studylog.bazaar.open` | Opens the marketplace browser |
| **Publish to Bazaar** | `studylog.bazaar.publish` | Opens the publishing wizard |
| **View Installed Items** | `studylog.bazaar.installed` | Shows installed marketplace items |
| **Download History** | `studylog.bazaar.downloads` | Shows download history |

## Installation

The extension is automatically loaded when Theia IDE starts with the SuperInstance.AI configuration.

## Usage

### Browsing the Marketplace

1. Open Bazaar from the sidebar or via command palette
2. Use the search panel to filter by:
   - Content type (scenes, scripts, shaders, etc.)
   - Category (visual effects, gameplay, UI, etc.)
   - Price range
   - Godot version
   - Tags
3. Click on any item to see detailed preview
4. Install items with one click

### Publishing Content

1. Click "Publish" button in the header
2. Follow the multi-step wizard:
   - **Step 1**: Select content type and category
   - **Step 2**: Enter title, description, and tags
   - **Step 3**: Upload your files
   - **Step 4**: Add thumbnail and screenshots
   - **Step 5**: Set pricing and license
   - **Step 6**: Review and publish
3. Save as draft or publish immediately

### Managing Installed Items

1. Go to "Installed Items" view
2. See all installed marketplace content with versions
3. Check for updates individually or in bulk
4. Rollback to previous versions if needed

### Writing Reviews

1. Open any item preview
2. Navigate to "Reviews" tab
3. Click "Write a Review"
4. Rate the item and leave feedback

## Architecture

```
src/
├── browser/
│   ├── style/
│   │   └── bazaar.css           # Complete styling
│   ├── MarketplaceBrowserPanel.tsx    # Main widget
│   ├── SearchPanel.tsx              # Search & filters sidebar
│   ├── ContentPreview.tsx           # Item detail preview
│   ├── InstallDialog.tsx            # Installation confirmation
│   ├── PublishWizard.tsx            # Publishing flow
│   ├── ReviewsPanel.tsx             # Ratings & reviews
│   ├── CreatorProfile.tsx           # Creator profile page
│   ├── DownloadHistory.tsx          # Download manager
│   ├── VersionManager.tsx           # Version control
│   ├── bazaar-frontend-module.ts    # Frontend module
│   └── bazaar-frontend-service.ts   # State management
├── common/
│   ├── MarketplaceTypes.ts          # Type definitions
│   └── MarketplaceAPI.ts            # API client
└── node/
    └── bazaar-backend-module.ts     # Backend module
```

## API Integration

The extension connects to the Bazaar backend API for:
- Content search and browsing
- Item details and downloads
- Publishing and updates
- Reviews and ratings
- User profiles and statistics

Mock data generators are included for development and testing.

## Dependencies

- `@theia/core` - Theia core APIs
- `@theia/editor` - Editor integration
- `@theia/filesystem` - File system access
- `react` - UI framework
- `inversify` - Dependency injection

## License

MIT

## Author

SuperInstance.AI
