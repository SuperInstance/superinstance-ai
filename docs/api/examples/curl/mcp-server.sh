#!/bin/bash
# MCP Server Worker API Examples using cURL
#
# These examples demonstrate how to interact with the MCP Server API
# using cURL commands with JSON-RPC 2.0 protocol.

# Base URL
BASE_URL="https://api.superinstance.ai"
# Your JWT token - replace with your actual token
TOKEN="your_jwt_token_here"

# Helper function for JSON-RPC requests
mcp_request() {
  local METHOD=$1
  local PARAMS=$2
  local ID=${3:-1}

  cat <<EOF
{
  "jsonrpc": "2.0",
  "id": $ID,
  "method": "$METHOD",
  "params": $PARAMS
}
EOF
}

# ============================================================================
# Health Check
# ============================================================================

echo "=== Health Check ==="
curl -s "$BASE_URL/health" | jq '.'

# ============================================================================
# Initialize MCP Connection
# ============================================================================

echo -e "\n=== Initialize MCP Connection ==="
curl -X POST "$BASE_URL/mcp/initialize" \
  -H "Content-Type: application/json" \
  -d "$(mcp_request "initialize" '{
    "protocolVersion": "2024-11-05",
    "capabilities": {},
    "clientInfo": {
      "name": "example-client",
      "version": "1.0.0"
    }
  }' 1)" | jq '.'

# ============================================================================
# List Available Tools
# ============================================================================

echo -e "\n=== List Available Tools ==="
curl -X POST "$BASE_URL/mcp/tools/list" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "$(mcp_request "tools/list" '{}')" | jq '.'

# ============================================================================
# StudyLoG: Generate Puzzle
# ============================================================================

echo -e "\n=== StudyLoG: Generate Puzzle ==="
curl -X POST "$BASE_URL/mcp/tools/call" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "$(mcp_request "tools/call" '{
    "name": "studylog_generate_puzzle",
    "arguments": {
      "topic": "neural networks",
      "difficulty": "intermediate",
      "focus": "backpropagation"
    }
  }' 2)" | jq '.'

# ============================================================================
# StudyLoG: Validate Code
# ============================================================================

echo -e "\n=== StudyLoG: Validate Code ==="
curl -X POST "$BASE_URL/mcp/tools/call" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "$(mcp_request "tools/call" '{
    "name": "studylog_validate_code",
    "arguments": {
      "code": "def add(a, b):\n    return a + b\n\nprint(add(1, 2))",
      "language": "python",
      "requirements": [
        "Function must be named add",
        "Function must take two parameters",
        "Function must return the sum"
      ]
    }
  }' 3)" | jq '.'

# ============================================================================
# Godot: Create Scene
# ============================================================================

echo -e "\n=== Godot: Create Scene ==="
curl -X POST "$BASE_URL/mcp/tools/call" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "$(mcp_request "tools/call" '{
    "name": "godot_create_scene",
    "arguments": {
      "sceneType": "3d",
      "name": "MainScene",
      "nodes": [
        {
          "type": "Camera3D",
          "name": "Camera",
          "properties": {
            "position": {"x": 0, "y": 2, "z": 5}
          }
        },
        {
          "type": "DirectionalLight3D",
          "name": "Sun",
          "properties": {
            "position": {"x": 0, "y": 10, "z": 0}
          }
        }
      ]
    }
  }' 4)" | jq '.'

# ============================================================================
# Godot: Generate Script
# ============================================================================

echo -e "\n=== Godot: Generate Script ==="
curl -X POST "$BASE_URL/mcp/tools/call" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "$(mcp_request "tools/call" '{
    "name": "godot_generate_script",
    "arguments": {
      "targetNode": "CharacterBody3D",
      "behavior": "First person controller with WASD movement and mouse look",
      "language": "gdscript",
      "options": {
        "includeComments": true
      }
    }
  }' 5)" | jq '.result.script' > character_controller.gd

echo "Script saved to character_controller.gd"

# ============================================================================
# Asset: Generate 3D Model
# ============================================================================

echo -e "\n=== Asset: Generate 3D Model ==="
curl -X POST "$BASE_URL/mcp/tools/call" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "$(mcp_request "tools/call" '{
    "name": "asset_generate_3d",
    "arguments": {
      "description": "Low poly fantasy sword with ornate handle and glowing gem",
      "format": "glb",
      "style": "low poly",
      "quality": "medium"
    }
  }' 6)" | jq '.'

# ============================================================================
# Marketplace: Search
# ============================================================================

echo -e "\n=== Marketplace: Search ==="
curl -X POST "$BASE_URL/mcp/tools/call" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "$(mcp_request "tools/call" '{
    "name": "marketplace_search",
    "arguments": {
      "query": "cyberpunk weapon",
      "itemType": "asset",
      "tags": ["sci-fi", "weapon"],
      "limit": 10
    }
  }' 7)" | jq '.result.results[:3]'

# ============================================================================
# OpenHands: List Files
# ============================================================================

echo -e "\n=== OpenHands: List Files ==="
curl -X POST "$BASE_URL/mcp/tools/call" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "$(mcp_request "tools/call" '{
    "name": "openhands_list_files",
    "arguments": {
      "path": "./src",
      "recursive": false
    }
  }' 8)" | jq '.'

# ============================================================================
# OpenHands: File Read
# ============================================================================

echo -e "\n=== OpenHands: Read File ==="
curl -X POST "$BASE_URL/mcp/tools/call" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "$(mcp_request "tools/call" '{
    "name": "openhands_file_read",
    "arguments": {
      "path": "./src/index.ts"
    }
  }' 9)" | jq '.result.content' | head -20

# ============================================================================
# IDE: Cursor Context Request
# ============================================================================

echo -e "\n=== IDE: Cursor Context ==="
curl -X POST "$BASE_URL/ide/cursor/context" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "filePath": "./src/game.ts",
    "selection": "function update() {",
    "cursorPosition": {
      "line": 42,
      "column": 10
    },
    "workspace": {
      "files": ["./src/game.ts", "./src/player.ts", "./src/enemy.ts"]
    }
  }' | jq '.'

# ============================================================================
# REST: List Tools (REST format)
# ============================================================================

echo -e "\n=== REST: List Tools ==="
curl -s "$BASE_URL/api/tools" \
  -H "Authorization: Bearer $TOKEN" | jq '.tools[:5]'

# ============================================================================
# REST: Execute Tool (REST format)
# ============================================================================

echo -e "\n=== REST: Execute Tool ==="
curl -X POST "$BASE_URL/api/execute" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "tool": "studylog_get_hints",
    "parameters": {
      "puzzleId": "puzzle_123",
      "hintLevel": 1
    }
  }' | jq '.'
