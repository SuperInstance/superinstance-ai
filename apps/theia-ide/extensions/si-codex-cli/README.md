# Codex CLI Theia Extension

SuperInstance.AI Theia extension for Codex CLI integration - enabling natural language UI generation directly in your IDE.

## Features

- **Interactive Panel**: Side panel with intuitive UI generation interface
- **Real-time Preview**: See your UI as it's being generated
- **One-click Save**: Save generated files directly to your workspace
- **Refinement Workflow**: Iteratively improve UIs with natural language feedback
- **Voice Commands**: Generate UIs using voice input
- **Multiple Frameworks**: Support for React, Vue, Svelte, Godot
- **Customization**: Configure language, framework, styling, and accessibility

## Installation

```bash
cd apps/theia-ide/extensions/si-codex-cli
npm install
npm run build
```

## Usage

### Opening the Codex CLI Panel

1. Open Theia IDE
2. Go to **View > Open View...**
3. Select **Codex CLI** from the list

### Generating UI

1. Enter your UI description in the prompt textarea
2. Select your preferred options:
   - Framework (React, Vue, Svelte, Godot)
   - Language (TypeScript, JavaScript, GDScript)
   - Styling (Tailwind, CSS, Styled Components)
   - Accessibility Level (None, Basic, AA, AAA)
   - Responsiveness (None, Mobile, Tablet, Desktop, All)
3. Click **Generate**
4. View the result in the **Preview** tab
5. Save files from the **Files** tab

### Example Prompts

**Simple Button:**
```
Create a primary button with hover effect and loading state
```

**Login Form:**
```
Build a login form with email and password fields, validation, and error messages
```

**Navigation Bar:**
```
Design a responsive navigation bar with logo, menu items, dropdown, and search button
```

**Product Card:**
```
Create a product card with image, title, description, price, and add to cart button
```

**Game HUD:**
```
Make a game HUD with health bar, mana bar, and score display
```

### Refining UIs

1. Generate an initial UI
2. Click the **Refine** button
3. Enter your feedback
4. Click **OK** to regenerate with improvements

**Example Refinements:**
```
Make the button green and add a scale animation on hover
```
```
Add form validation and show error messages in red
```
```
Make it more compact and suitable for mobile screens
```

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl+Shift+U` | Open Codex CLI panel |
| `Ctrl+Enter` | Generate UI |
| `Ctrl+Shift+R` | Refine current UI |
| `Ctrl+S` | Save generated files |

## Configuration

Add to your Theia settings (`settings.json`):

```json
{
  "codexCli.apiUrl": "https://your-worker.workers.dev",
  "codexCli.defaultLanguage": "typescript",
  "codexCli.defaultFramework": "react",
  "codexCli.defaultStyling": "tailwind",
  "codexCli.enablePreview": true,
  "codexCli.enableStreaming": true,
  "codexCli.accessibilityLevel": "aa",
  "codexCli.responsivenessLevel": "all"
}
```

## Component Library

The extension includes example prompts for common UI components:

### Forms
- Login form
- Registration form
- Contact form
- Search form
- Feedback form

### Navigation
- Navigation bar
- Sidebar menu
- Breadcrumb navigation
- Tab navigation
- Pagination

### Data Display
- Data table
- Card grid
- List view
- Timeline
- Calendar

### Feedback
- Modal dialog
- Toast notification
- Alert banner
- Loading spinner
- Progress bar

### Game UI
- Game HUD
- Pause menu
- Inventory screen
- Character stats
- Minimap

## Integration with Vibe-Coding

The extension integrates with SuperInstance.AI's vibe-coding workflow:

### In-Game UI Creation

```
Player: "Make a health bar UI in the top left corner"
    ↓
Codex: Generates Godot scene
    ↓
Game: Hot-reloads scene
    ↓
Player: Sees UI appear in real-time
```

### Voice-to-UI Pipeline

```
Speak → STT → Codex CLI → UI Code → Hot Reload → In-Game Preview
```

## Advanced Usage

### Custom Design System

Provide your design system for consistent results:

```typescript
const response = await codexService.generateUI(
  prompt,
  options,
  {
    designSystem: {
      name: 'MyDesignSystem',
      colors: {
        primary: '#3B82F6',
        secondary: '#8B5CF6',
        accent: '#EC4899',
      },
      typography: {
        fontFamily: 'Inter, sans-serif',
        sizes: {
          small: '0.875rem',
          medium: '1rem',
          large: '1.25rem',
        },
      },
      spacing: {
        xs: '0.25rem',
        sm: '0.5rem',
        md: '1rem',
        lg: '1.5rem',
        xl: '2rem',
      },
    },
  }
);
```

### Multi-File Projects

Generate complete UI projects:

```typescript
const response = await codexService.generateUI(
  'Create a complete admin dashboard with sidebar, header, stats cards, and data table',
  {
    framework: 'react',
    language: 'typescript',
    styling: 'tailwind',
  }
);
// Returns multiple files:
// - Dashboard.tsx
// - Sidebar.tsx
// - Header.tsx
// - StatsCard.tsx
// - DataTable.tsx
// - Dashboard.css
```

## Troubleshooting

### Generation Fails

- Check your API key configuration
- Verify the worker URL is correct
- Check the browser console for errors
- Try a simpler prompt first

### Preview Not Showing

- Ensure "Enable Preview" is checked in settings
- Check browser console for iframe errors
- Try refreshing the preview tab
- Verify the generated code is valid

### Files Won't Save

- Check you have write permissions for the workspace
- Verify the file paths are valid
- Check for existing files with the same name
- Ensure there's sufficient disk space

## Performance Tips

1. **Use Specific Prompts**: More specific prompts generate better results faster
2. **Enable Caching**: Repeated generations are cached for faster response
3. **Adjust Complexity**: Break complex UIs into smaller components
4. **Use Streaming**: Enable streaming for real-time generation updates

## Examples

See the `/examples` directory for complete examples:

- `/examples/react-button.tsx` - Simple React button
- `/examples/godot-hud.tscn` - Godot game HUD scene
- `/examples/vue-form.vue` - Vue form component
- `/examples/html-interface.html` - HTML/CSS interface

## Contributing

Contributions are welcome! Please see our contributing guidelines.

## License

MIT

## Support

- GitHub: https://github.com/SuperInstance/SuperInstance-ai/issues
- Docs: https://docs.superinstance.ai
- Discord: https://discord.gg/superinstance
