#!/usr/bin/env python3
"""
GDScript Duplicate Declaration Detector (Python Version)

Validates GDScript files for duplicate class/variable/func/signal declarations.
Critical for Round 1 fix: Ensure no duplicate declarations in GDScript.

Usage: python3 validate_gdscript.py [directory]
"""

import os
import re
import sys
from pathlib import Path
from typing import Dict, List, Set, Tuple
from dataclasses import dataclass
from collections import defaultdict

# ANSI color codes
class Colors:
    RED = '\033[0;31m'
    GREEN = '\033[0;32m'
    YELLOW = '\033[1;33m'
    BLUE = '\033[0;34m'
    NC = '\033[0m'  # No Color


@dataclass
class Declaration:
    """Represents a GDScript declaration"""
    name: str
    type: str  # 'class_name', 'var', 'const', 'func', 'signal'
    line_number: int
    line_content: str


@dataclass
class FileValidationResult:
    """Results of validating a single file"""
    filename: str
    declarations: List[Declaration]
    duplicates: Dict[str, List[Declaration]]
    class_name_mismatch: bool
    has_issues: bool


class GDScriptValidator:
    """Validates GDScript files for duplicate declarations"""

    def __init__(self, directory: str):
        self.directory = Path(directory)
        self.results: List[FileValidationResult] = []
        self.total_files = 0
        self.files_with_issues = 0
        self.total_duplicates = 0

    def validate_file(self, filepath: Path) -> FileValidationResult:
        """Validate a single GDScript file for duplicate declarations"""
        declarations = []
        duplicates = defaultdict(list)

        try:
            with open(filepath, 'r', encoding='utf-8') as f:
                lines = f.readlines()

            for line_num, line in enumerate(lines, 1):
                # Skip comments and empty lines
                stripped = line.strip()
                if not stripped or stripped.startswith('#'):
                    continue

                # Match class_name declarations
                match = re.match(r'^class_name\s+(\w+)', stripped)
                if match:
                    decl = Declaration(
                        name=match.group(1),
                        type='class_name',
                        line_number=line_num,
                        line_content=line.strip()
                    )
                    declarations.append(decl)
                    duplicates[('class_name', decl.name)].append(decl)
                    continue

                # Match extends declarations
                match = re.match(r'^extends\s+(\w+)', stripped)
                if match:
                    decl = Declaration(
                        name=match.group(1),
                        type='extends',
                        line_number=line_num,
                        line_content=line.strip()
                    )
                    declarations.append(decl)
                    duplicates[('extends', decl.name)].append(decl)
                    continue

                # Match variable declarations (var, const, @export, @onready)
                match = re.match(r'^(?:@export\s+|@onready\s+|const\s+|var\s+)(\w+)', stripped)
                if match:
                    decl = Declaration(
                        name=match.group(1),
                        type='var',
                        line_number=line_num,
                        line_content=line.strip()
                    )
                    declarations.append(decl)
                    duplicates[('var', decl.name)].append(decl)
                    continue

                # Match signal declarations
                match = re.match(r'^signal\s+(\w+)', stripped)
                if match:
                    decl = Declaration(
                        name=match.group(1),
                        type='signal',
                        line_number=line_num,
                        line_content=line.strip()
                    )
                    declarations.append(decl)
                    duplicates[('signal', decl.name)].append(decl)
                    continue

                # Match function declarations
                match = re.match(r'^func\s+(\w+)', stripped)
                if match:
                    decl = Declaration(
                        name=match.group(1),
                        type='func',
                        line_number=line_num,
                        line_content=line.strip()
                    )
                    declarations.append(decl)
                    duplicates[('func', decl.name)].append(decl)
                    continue

        except Exception as e:
            print(f"{Colors.YELLOW}Warning: Could not read {filepath}: {e}{Colors.NC}")
            return FileValidationResult(
                filename=str(filepath),
                declarations=[],
                duplicates={},
                class_name_mismatch=False,
                has_issues=False
            )

        # Filter duplicates (only keep items with >1 occurrence)
        actual_duplicates = {k: v for k, v in duplicates.items() if len(v) > 1}

        # Check for class_name mismatch with filename
        class_name_mismatch = False
        class_names = [d.name for d in declarations if d.type == 'class_name']
        if class_names:
            expected_filename = f"{class_names[0]}.gd"
            if filepath.name != expected_filename:
                class_name_mismatch = True

        has_issues = len(actual_duplicates) > 0 or class_name_mismatch

        return FileValidationResult(
            filename=str(filepath),
            declarations=declarations,
            duplicates=actual_duplicates,
            class_name_mismatch=class_name_mismatch,
            has_issues=has_issues
        )

    def validate_directory(self) -> None:
        """Validate all GDScript files in the directory"""
        if not self.directory.exists():
            print(f"{Colors.RED}Error: Directory {self.directory} does not exist{Colors.NC}")
            sys.exit(1)

        gd_files = list(self.directory.rglob("*.gd"))

        if not gd_files:
            print(f"{Colors.YELLOW}No GDScript files found in {self.directory}{Colors.NC}")
            return

        print(f"{Colors.BLUE}Scanning {len(gd_files)} GDScript files...{Colors.NC}\n")

        for filepath in gd_files:
            result = self.validate_file(filepath)
            self.results.append(result)
            self.total_files += 1
            if result.has_issues:
                self.files_with_issues += 1
                self.total_duplicates += sum(len(v) for v in result.duplicates.values())

    def print_results(self) -> None:
        """Print validation results"""
        print("=" * 50)
        print("GDScript Duplicate Declaration Detector")
        print("=" * 50)
        print(f"Scanning directory: {self.directory}\n")

        # Print detailed results for files with issues
        for result in self.results:
            if not result.has_issues:
                continue

            filename = Path(result.filename).name

            # Print duplicates
            for (decl_type, decl_name), occurrences in result.duplicates.items():
                print(f"{Colors.RED}❌ DUPLICATE {decl_type.upper()} in {filename}:{Colors.NC}")
                for occ in occurrences:
                    print(f"   Line {occ.line_number}: {occ.line_content}")
                print()

            # Print class_name mismatch
            if result.class_name_mismatch:
                class_names = [d.name for d in result.declarations if d.type == 'class_name']
                if class_names:
                    expected = f"{class_names[0]}.gd"
                    print(f"{Colors.YELLOW}⚠️  CLASS_NAME MISMATCH in {filename}:{Colors.NC}")
                    print(f"   class_name {class_names[0]} should be in file: {expected}\n")

        # Print summary
        print("=" * 50)
        print("Validation Summary")
        print("=" * 50)

        if self.files_with_issues == 0:
            print(f"{Colors.GREEN}✅ All GDScript files are valid!{Colors.NC}")
            print(f"   Total files scanned: {self.total_files}")
            print("   No duplicate declarations found.")
        else:
            print(f"{Colors.RED}❌ Found issues in {self.files_with_issues} file(s){Colors.NC}")
            print(f"   Total files scanned: {self.total_files}")
            print(f"   Total duplicate declarations: {self.total_duplicates}")
            print()
            print(f"{Colors.YELLOW}Please fix the duplicate declarations before committing.{Colors.NC}")


def main():
    """Main entry point"""
    if len(sys.argv) > 1:
        scan_dir = sys.argv[1]
    else:
        scan_dir = "/home/eileen/projects/cognitivemill/godot-microverse/modules/superinstance_visuals"

    validator = GDScriptValidator(scan_dir)
    validator.validate_directory()
    validator.print_results()

    # Exit with appropriate code
    sys.exit(1 if validator.files_with_issues > 0 else 0)


if __name__ == "__main__":
    main()
