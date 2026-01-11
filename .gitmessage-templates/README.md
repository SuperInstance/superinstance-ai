# Commit Message Templates

This directory contains commit message templates for different types of changes in the SuperInstance.AI monorepo.

## Available Templates

| Template | Usage |
|----------|-------|
| `feature.template` | New features and functionality |
| `fix.template` | Bug fixes |
| `docs.template` | Documentation-only changes |
| `refactor.template` | Code restructuring without behavior changes |
| `breaking.template` | Breaking changes (use `!` after scope) |
| `perf.template` | Performance improvements |
| `test.template` | Adding or updating tests |

## Usage

### Using a template directly with git:

```bash
# Use the feature template
git commit -t .gitmessage-templates/feature.template

# Use the fix template
git commit -t .gitmessage-templates/fix.template
```

### Setting up alias commands:

Add these aliases to your `~/.gitconfig`:

```ini
[alias]
    commit-feature = commit -t .gitmessage-templates/feature.template
    commit-fix = commit -t .gitmessage-templates/fix.template
    commit-docs = commit -t .gitmessage-templates/docs.template
    commit-refactor = commit -t .gitmessage-templates/refactor.template
    commit-breaking = commit -t .gitmessage-templates/breaking.template
    commit-perf = commit -t .gitmessage-templates/perf.template
    commit-test = commit -t .gitmessage-templates/test.template
```

Then use them like:

```bash
git commit-feature
git commit-fix
git commit-perf
```

### Using the helper script:

```bash
# Interactive template selection
./scripts/git/use-template.sh

# Or specify template directly
./scripts/git/use-template.sh feature
./scripts/git/use-template.sh fix
```

## Customizing Templates

Templates are stored in `.gitmessage-templates/`. You can modify them to suit your workflow, but ensure they follow the [Conventional Commits](https://www.conventionalcommits.org/) specification.

## Related Documentation

- [Commit Message Guidelines](../docs/COMMIT_MESSAGE_GUIDE.md)
- [Conventional Commits Specification](https://www.conventionalcommits.org/)
