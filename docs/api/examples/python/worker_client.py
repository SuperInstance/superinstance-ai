"""
SuperInstance.AI Worker API Python Client Examples

These examples demonstrate how to interact with SuperInstance worker APIs
using Python with requests library.
"""

import os
import json
import base64
from typing import Any, Dict, List, Optional, BinaryIO
from dataclasses import dataclass
from enum import Enum
import requests
from pydantic import BaseModel


# ============================================================================
# Configuration
# ============================================================================

API_URL = "https://api.superinstance.ai"
API_TOKEN = os.getenv("SUPERINSTANCE_API_TOKEN", "your_jwt_token_here")


# ============================================================================
# Enums
# ============================================================================

class TrainingLocation(str, Enum):
    CLOUDFLARE = "cloudflare"
    LOCAL = "local"
    GPU_ORCHESTRATOR = "gpu-orchestrator"


class JobStatus(str, Enum):
    PENDING = "pending"
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


class AudioQuality(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    ULTRA = "ultra"


# ============================================================================
# Pydantic Models
# ============================================================================

class ApiResponse(BaseModel):
    success: bool
    data: Optional[Dict[str, Any]] = None
    error: Optional[str] = None
    details: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None


class TrainingJobModel(BaseModel):
    job_id: str
    character_id: str
    base_model: str
    status: JobStatus
    submitted_at: int
    started_at: Optional[int] = None
    completed_at: Optional[int] = None
    training_location: TrainingLocation


class TTSRequest(BaseModel):
    text: str
    voice_profile: str | Dict[str, str]
    quality: Optional[AudioQuality] = None
    format: Optional[str] = None


# ============================================================================
# Base Client
# ============================================================================

class WorkerClient:
    """Base client for SuperInstance worker APIs."""

    def __init__(self, base_url: str = API_URL, token: str = API_TOKEN):
        self.base_url = base_url.rstrip('/')
        self.token = token
        self.session = requests.Session()
        self.session.headers.update({
            'Authorization': f'Bearer {token}',
            'Content-Type': 'application/json',
        })

    def request(
        self,
        method: str,
        endpoint: str,
        data: Optional[Dict[str, Any]] = None,
        params: Optional[Dict[str, Any]] = None,
        binary: bool = False,
    ) -> ApiResponse:
        """Make a request to the API."""
        url = f"{self.base_url}{endpoint}"

        kwargs = {'params': params}
        if data:
            kwargs['json'] = data

        response = self.session.request(method, url, **kwargs)

        if binary:
            return response  # Return response object for binary data

        return ApiResponse(**response.json())

    def health_check(self) -> ApiResponse:
        """Check API health."""
        return self.request('GET', '/')


# ============================================================================
# LoRA Training Worker Client
# ============================================================================

class LoRATrainingClient(WorkerClient):
    """Client for LoRA Training Worker API."""

    def submit_job(
        self,
        character_id: str,
        base_model: str,
        training_config: Optional[Dict[str, Any]] = None,
        training_location: TrainingLocation = TrainingLocation.CLOUDFLARE,
        priority: int = 0,
    ) -> ApiResponse:
        """Submit a new training job.

        Args:
            character_id: Character ID to train
            base_model: Base model identifier
            training_config: Optional training configuration
            training_location: Where to run training
            priority: Job priority (higher = sooner)

        Returns:
            ApiResponse with job details
        """
        data = {
            'characterId': character_id,
            'baseModel': base_model,
            'trainingConfig': training_config or {},
            'trainingLocation': training_location.value,
            'priority': priority,
        }
        return self.request('POST', '/api/training/jobs', data=data)

    def list_jobs(
        self,
        character_id: Optional[str] = None,
        status: Optional[str] = None,
        limit: int = 50,
    ) -> ApiResponse:
        """List training jobs with optional filters.

        Args:
            character_id: Filter by character
            status: Filter by status
            limit: Maximum results

        Returns:
            ApiResponse with jobs list
        """
        params = {'limit': limit}
        if character_id:
            params['characterId'] = character_id
        if status:
            params['status'] = status

        return self.request('GET', '/api/training/jobs', params=params)

    def get_job(self, job_id: str) -> ApiResponse:
        """Get details for a specific job.

        Args:
            job_id: Job identifier

        Returns:
            ApiResponse with job details
        """
        return self.request('GET', f'/api/training/jobs/{job_id}')

    def cancel_job(self, job_id: str) -> ApiResponse:
        """Cancel a training job.

        Args:
            job_id: Job identifier

        Returns:
            ApiResponse
        """
        return self.request('DELETE', f'/api/training/jobs/{job_id}')

    def get_progress(self, job_id: str) -> ApiResponse:
        """Get training progress for a job.

        Args:
            job_id: Job identifier

        Returns:
            ApiResponse with progress data
        """
        return self.request('GET', f'/api/training/jobs/{job_id}/progress')

    def validate_adapter(self, adapter_id: str) -> ApiResponse:
        """Validate a trained adapter.

        Args:
            adapter_id: Adapter identifier

        Returns:
            ApiResponse with validation results
        """
        return self.request(
            'POST',
            '/api/adapters/validate',
            data={'adapterId': adapter_id}
        )

    def promote_adapter(
        self,
        adapter_id: str,
        canary: bool = False,
        canary_percentage: int = 10,
    ) -> ApiResponse:
        """Promote an adapter to active or canary.

        Args:
            adapter_id: Adapter identifier
            canary: Whether to deploy as canary
            canary_percentage: Traffic percentage for canary (1-100)

        Returns:
            ApiResponse
        """
        return self.request(
            'POST',
            '/api/adapters/promote',
            data={
                'adapterId': adapter_id,
                'canary': canary,
                'canaryPercentage': canary_percentage,
            }
        )

    def rollback_adapter(self, character_id: str) -> ApiResponse:
        """Rollback to the previous adapter.

        Args:
            character_id: Character identifier

        Returns:
            ApiResponse
        """
        return self.request(
            'POST',
            '/api/adapters/rollback',
            data={'characterId': character_id}
        )

    def generate_script(
        self,
        job_id: str,
        dataset_url: Optional[str] = None,
        output_r2_bucket: str = 'lora-adapters',
    ) -> ApiResponse:
        """Generate Python training script.

        Args:
            job_id: Job identifier
            dataset_url: Optional dataset URL
            output_r2_bucket: R2 bucket for output

        Returns:
            ApiResponse with generated script
        """
        return self.request(
            'POST',
            '/api/scripts/generate',
            data={
                'jobId': job_id,
                'datasetUrl': dataset_url,
                'outputR2Bucket': output_r2_bucket,
            }
        )

    def get_queue_status(self) -> ApiResponse:
        """Get queue status and worker information.

        Returns:
            ApiResponse with queue status
        """
        return self.request('GET', '/api/queue/status')


# ============================================================================
# Asset Audio Worker Client
# ============================================================================

class AssetAudioClient(WorkerClient):
    """Client for Asset Audio Worker API."""

    def text_to_speech(
        self,
        text: str,
        voice_profile: str | Dict[str, str],
        quality: AudioQuality = AudioQuality.HIGH,
        format: str = 'mp3',
        output_file: Optional[str] = None,
    ) -> bytes | None:
        """Generate speech from text.

        Args:
            text: Text to synthesize
            voice_profile: Voice profile or ID
            quality: Audio quality
            format: Output format
            output_file: Optional file path to save audio

        Returns:
            Audio bytes if output_file is None
        """
        data = {
            'text': text,
            'voice_profile': voice_profile,
            'quality': quality.value,
            'format': format,
        }

        response = self.session.post(
            f'{self.base_url}/api/v1/tts',
            json=data,
        )

        if output_file:
            with open(output_file, 'wb') as f:
                f.write(response.content)
            return None

        return response.content

    def speech_to_text(
        self,
        audio_path: str,
        language: str = 'en',
        provider: str = 'whisper_openai',
    ) -> ApiResponse:
        """Transcribe audio to text.

        Args:
            audio_path: Path to audio file
            language: Language code
            provider: STT provider

        Returns:
            ApiResponse with transcription
        """
        # Read and encode audio file
        with open(audio_path, 'rb') as f:
            audio_data = base64.b64encode(f.read()).decode('utf-8')

        return self.request(
            'POST',
            '/api/v1/stt',
            data={
                'audio': f'data:audio/wav;base64,{audio_data}',
                'language': language,
                'provider': provider,
            }
        )

    def generate_lip_sync(
        self,
        audio_path: str,
        generate_blendshapes: bool = True,
        generate_visemes: bool = True,
        fps: int = 30,
    ) -> ApiResponse:
        """Generate lip sync data.

        Args:
            audio_path: Path to audio file
            generate_blendshapes: Generate blend shapes
            generate_visemes: Generate visemes
            fps: Frame rate

        Returns:
            ApiResponse with lip sync data
        """
        with open(audio_path, 'rb') as f:
            audio_data = base64.b64encode(f.read()).decode('utf-8')

        return self.request(
            'POST',
            '/api/v1/lip-sync',
            data={
                'audio': f'data:audio/wav;base64,{audio_data}',
                'generate_blendshapes': generate_blendshapes,
                'generate_visemes': generate_visemes,
                'fps': fps,
            }
        )

    def get_godot_blendshapes(
        self,
        audio_path: str,
        fps: int = 30,
        output_file: Optional[str] = None,
    ) -> Dict[str, Any] | None:
        """Get Godot-formatted blend shapes.

        Args:
            audio_path: Path to audio file
            fps: Frame rate
            output_file: Optional JSON output file

        Returns:
            Blend shapes data
        """
        with open(audio_path, 'rb') as f:
            audio_data = base64.b64encode(f.read()).decode('utf-8')

        response = self.session.post(
            f'{self.base_url}/api/v1/godot/blendshapes',
            json={
                'audio': f'data:audio/wav;base64,{audio_data}',
                'fps': fps,
            },
        )

        data = response.json()

        if output_file:
            with open(output_file, 'w') as f:
                json.dump(data, f, indent=2)
            return None

        return data

    def list_voices(self) -> ApiResponse:
        """List available voice profiles.

        Returns:
            ApiResponse with voices list
        """
        return self.request('GET', '/api/v1/voices')

    def get_cache_stats(self) -> ApiResponse:
        """Get cache statistics.

        Returns:
            ApiResponse with cache stats
        """
        return self.request('GET', '/api/v1/cache/stats')

    def clear_cache(self) -> ApiResponse:
        """Clear audio cache.

        Returns:
            ApiResponse
        """
        return self.request('DELETE', '/api/v1/cache/clear')


# ============================================================================
# MCP Server Client
# ============================================================================

class MCPServerClient(WorkerClient):
    """Client for MCP Server API."""

    def __init__(self, base_url: str = API_URL, token: str = API_TOKEN):
        super().__init__(base_url, token)
        self.request_id = 0

    def call_tool(
        self,
        name: str,
        arguments: Dict[str, Any],
    ) -> ApiResponse:
        """Execute an MCP tool.

        Args:
            name: Tool name
            arguments: Tool arguments

        Returns:
            ApiResponse with tool result
        """
        self.request_id += 1

        payload = {
            'jsonrpc': '2.0',
            'id': self.request_id,
            'method': 'tools/call',
            'params': {
                'name': name,
                'arguments': arguments,
            },
        }

        return self.request('POST', '/mcp/tools/call', data=payload)

    def list_tools(self) -> ApiResponse:
        """List available MCP tools.

        Returns:
            ApiResponse with tools list
        """
        self.request_id += 1

        payload = {
            'jsonrpc': '2.0',
            'id': self.request_id,
            'method': 'tools/list',
            'params': {},
        }

        return self.request('POST', '/mcp/tools/list', data=payload)

    # Convenience methods for common tools

    def generate_puzzle(
        self,
        topic: str,
        difficulty: str = 'intermediate',
        focus: Optional[str] = None,
    ) -> ApiResponse:
        """Generate a StudyLoG puzzle.

        Args:
            topic: Educational topic
            difficulty: Difficulty level
            focus: Optional specific focus area

        Returns:
            ApiResponse with puzzle data
        """
        return self.call_tool(
            'studylog_generate_puzzle',
            {'topic': topic, 'difficulty': difficulty, 'focus': focus}
        )

    def create_godot_scene(
        self,
        scene_type: str,
        name: str,
        nodes: Optional[List[Dict[str, Any]]] = None,
    ) -> ApiResponse:
        """Create a Godot scene.

        Args:
            scene_type: Scene type (2d, 3d, ui)
            name: Scene name
            nodes: Optional nodes to add

        Returns:
            ApiResponse with scene data
        """
        return self.call_tool(
            'godot_create_scene',
            {'sceneType': scene_type, 'name': name, 'nodes': nodes or []}
        )

    def generate_3d_asset(
        self,
        description: str,
        format: str = 'glb',
        style: Optional[str] = None,
        quality: str = 'medium',
    ) -> ApiResponse:
        """Generate a 3D asset.

        Args:
            description: Text description
            format: Output format
            style: Art style
            quality: Quality level

        Returns:
            ApiResponse with asset data
        """
        return self.call_tool(
            'asset_generate_3d',
            {
                'description': description,
                'format': format,
                'style': style,
                'quality': quality,
            }
        )


# ============================================================================
# Usage Examples
# ============================================================================

def main():
    """Example usage of the clients."""

    # LoRA Training
    lora_client = LoRATrainingClient()

    # Submit a training job
    job = lora_client.submit_job(
        character_id='char_123',
        base_model='meta-llama/Llama-3.1-8B',
        training_config={
            'rank': 16,
            'alpha': 32,
            'dropout': 0.05,
            'epochs': 3,
            'batchSize': 16,
        }
    )
    print(f"Job submitted: {job.data}")

    # Asset Audio
    audio_client = AssetAudioClient()

    # Generate TTS
    audio_client.text_to_speech(
        text='Welcome to SuperInstance.AI!',
        voice_profile='21m00Tcm4TlvDq8ikWAM',
        quality=AudioQuality.HIGH,
        output_file='output.mp3'
    )
    print("Audio saved to output.mp3")

    # MCP Server
    mcp_client = MCPServerClient()

    # Generate a puzzle
    puzzle = mcp_client.generate_puzzle(
        topic='neural networks',
        difficulty='intermediate',
        focus='backpropagation'
    )
    print(f"Puzzle: {puzzle.data}")


if __name__ == '__main__':
    main()
