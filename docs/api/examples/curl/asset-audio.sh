#!/bin/bash
# Asset Audio Worker API Examples using cURL
#
# These examples demonstrate how to interact with the Asset Audio Worker API
# using cURL commands.

# Base URL
BASE_URL="https://api.superinstance.ai"
# Your JWT token - replace with your actual token
TOKEN="your_jwt_token_here"

# ============================================================================
# Health Check
# ============================================================================

echo "=== Health Check ==="
curl -s "$BASE_URL/health" | jq '.'

# ============================================================================
# Text-to-Speech
# ============================================================================

echo -e "\n=== TTS: Generate Speech ==="
curl -X POST "$BASE_URL/api/v1/tts" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "text": "Welcome to SuperInstance.AI! This is a test of our text-to-speech system.",
    "voice_profile": "21m00Tcm4TlvDq8ikWAM",
    "quality": "high",
    "format": "mp3"
  }' \
  --output audio.mp3 \
  -w "\nProvider: %{header_code}\nDuration: %{header_code}\n"

echo "Audio saved to audio.mp3"

# ============================================================================
# Speech-to-Text
# ============================================================================

echo -e "\n=== STT: Transcribe Audio ==="
# First, read audio file as base64
AUDIO_BASE64=$(base64 -i audio.mp3)

curl -X POST "$BASE_URL/api/v1/stt" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{
    \"audio\": \"data:audio/mpeg;base64,$AUDIO_BASE64\",
    \"language\": \"en\",
    \"enable_timestamps\": true
  }" | jq '.'

# ============================================================================
# Lip Sync Data Generation
# ============================================================================

echo -e "\n=== Lip Sync: Generate Blend Shapes ==="
curl -X POST "$BASE_URL/api/v1/lip-sync" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{
    \"audio\": \"data:audio/mpeg;base64,$AUDIO_BASE64\",
    \"generate_blendshapes\": true,
    \"generate_visemes\": true,
    \"fps\": 30
  }" | jq '.'

# ============================================================================
# Godot Blend Shapes
# ============================================================================

echo -e "\n=== Godot: Get Blend Shapes ==="
curl -X POST "$BASE_URL/api/v1/godot/blendshapes" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{
    \"audio\": \"data:audio/mpeg;base64,$AUDIO_BASE64\",
    \"fps\": 30
  }" | jq '.' > godot_blendshapes.json

echo "Blend shapes saved to godot_blendshapes.json"

# ============================================================================
# List Available Voices
# ============================================================================

echo -e "\n=== List Voices ==="
curl -s "$BASE_URL/api/v1/voices" \
  -H "Authorization: Bearer $TOKEN" | jq '.voices[:5]'

# ============================================================================
# Get Cache Statistics
# ============================================================================

echo -e "\n=== Cache Statistics ==="
curl -s "$BASE_URL/api/v1/cache/stats" \
  -H "Authorization: Bearer $TOKEN" | jq '.'

# ============================================================================
# Batch TTS
# ============================================================================

echo -e "\n=== Batch TTS ==="
curl -X POST "$BASE_URL/api/v1/batch-tts" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "requests": [
      {
        "text": "Hello, world!",
        "voice_profile": "21m00Tcm4TlvDq8ikWAM",
        "quality": "medium"
      },
      {
        "text": "This is a second example.",
        "voice_profile": "21m00Tcm4TlvDq8ikWAM",
        "quality": "medium"
      }
    ]
  }' | jq '.'

# ============================================================================
# Tier-based Routing
# ============================================================================

echo -e "\n=== Tier TTS Routing ==="
curl -X POST "$BASE_URL/api/v1/tiers/tts" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": "user_123",
    "request": {
      "text": "Test for tier-based routing",
      "voice_profile": "default",
      "quality": "high"
    }
  }' | jq '.'

# ============================================================================
# Get Usage Statistics
# ============================================================================

echo -e "\n=== Get Usage Stats ==="
curl -X POST "$BASE_URL/api/v1/tiers/usage" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": "user_123"
  }' | jq '.'

# ============================================================================
# NVIDIA Riva TTS
# ============================================================================

echo -e "\n=== NVIDIA Riva TTS ==="
curl -X POST "$BASE_URL/api/v1/riva/tts" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "text": "This is generated with NVIDIA Riva",
    "voice_profile": "english_us_female",
    "language": "en-US",
    "user_id": "user_123"
  }' \
  --output riva_audio.mp3

echo "Riva audio saved to riva_audio.mp3"

# ============================================================================
# NVIDIA Rava Languages
# ============================================================================

echo -e "\n=== Riva: Supported Languages ==="
curl -s "$BASE_URL/api/v1/riva/languages" \
  -H "Authorization: Bearer $TOKEN" | jq '.'
