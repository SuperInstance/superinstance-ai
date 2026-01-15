/**
 * AssemblyCanvas.tsx
 *
 * Main canvas for assembling circuits with drag-and-drop
 * Provides workspace for device placement and wiring
 *
 * P0 Component for Function-First Simulation MVP
 * Timeline: 2 days
 */

import React, { useState, useRef, useCallback, useEffect } from 'react';
import { useDrop } from 'react-dnd';
import {
  Box,
  Paper,
  Grid,
  Typography,
  Zoom,
  Fab,
  Tooltip,
  Menu,
  MenuItem,
  IconButton,
  Toolbar,
  Alpha,
} from '@mui/material';
import {
  Add,
  Delete,
  ZoomIn,
  ZoomOut,
  CenterFocusStrong,
  Settings,
  PlayArrow,
  Pause,
  Stop,
  RotateLeft,
} from '@mui/icons-material';

import { DeviceDefinition } from './DevicePalette';

/**
 * Placed device interface
 */
export interface PlacedDevice {
  id: string;
  definition: DeviceDefinition;
  x: number;
  y: number;
  rotation: number;
  properties: Record<string, any>;
}

/**
 * Wire connection interface
 */
export interface WireConnection {
  id: string;
  fromDevice: string;
  fromPin: string;
  toDevice: string;
  toPin: string;
}

/**
 * Canvas state interface
 */
export interface CanvasState {
  devices: PlacedDevice[];
  wires: WireConnection[];
  selectedDevice: string | null;
  scale: number;
  panX: number;
  panY: number;
}

/**
 * Assembly canvas props
 */
export interface AssemblyCanvasProps {
  onDeviceAdd?: (device: PlacedDevice) => void;
  onDeviceRemove?: (deviceId: string) => void;
  onDeviceUpdate?: (deviceId: string, updates: Partial<PlacedDevice>) => void;
  onWireConnect?: (wire: WireConnection) => void;
  onWireDisconnect?: (wireId: string) => void;
  onDeviceSelect?: (deviceId: string | null) => void;
  initialState?: Partial<CanvasState>;
  readOnly?: boolean;
  showGrid?: boolean;
  snapToGrid?: boolean;
  gridSize?: number;
}

/**
 * Device component on canvas
 */
interface CanvasDeviceProps {
  device: PlacedDevice;
  selected: boolean;
  onSelect: () => void;
  onMove: (x: number, y: number) => void;
  onRotate: () => void;
  onDelete: () => void;
  readOnly: boolean;
}

const CanvasDevice: React.FC<CanvasDeviceProps> = ({
  device,
  selected,
  onSelect,
  onMove,
  onRotate,
  onDelete,
  readOnly,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [contextMenu, setContextMenu] = useState<{
    mouseX: number;
    mouseY: number;
  } | null>(null);

  const Icon = device.definition.icon;

  const handleMouseDown = (e: React.MouseEvent) => {
    if (readOnly) return;

    e.stopPropagation();
    onSelect();
    setIsDragging(true);
    setDragStart({ x: e.clientX - device.x, y: e.clientY - device.y });
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging && !readOnly) {
        onMove(e.clientX - dragStart.x, e.clientY - dragStart.y);
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, dragStart, onMove, readOnly]);

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    setContextMenu({ mouseX: e.clientX, mouseY: e.clientY });
  };

  const handleContextClose = () => {
    setContextMenu(null);
  };

  return (
    <>
      <Box
        sx={{
          position: 'absolute',
          left: device.x,
          top: device.y,
          transform: `rotate(${device.rotation}deg)`,
          transition: isDragging ? 'none' : 'transform 0.2s',
          cursor: readOnly ? 'default' : 'grab',
          userSelect: 'none',
        }}
        onMouseDown={handleMouseDown}
        onContextMenu={handleContextMenu}
      >
        <Paper
          elevation={selected ? 8 : 2}
          sx={{
            p: 2,
            minWidth: 120,
            textAlign: 'center',
            border: selected ? 2 : 0,
            borderColor: 'primary.main',
            bgcolor: selected ? 'primary.light' : 'background.paper',
          }}
        >
          <Icon sx={{ fontSize: 48, color: 'primary.main' }} />
          <Typography variant="caption" display="block" noWrap>
            {device.definition.name}
          </Typography>
        </Paper>
      </Box>

      <Menu
        open={contextMenu !== null}
        onClose={handleContextClose}
        anchorReference="anchorPosition"
        anchorPosition={
          contextMenu !== null
            ? { top: contextMenu.mouseY, left: contextMenu.mouseX }
            : undefined
        }
      >
        <MenuItem
          onClick={() => {
            onRotate();
            handleContextClose();
          }}
        >
          <ZoomIn sx={{ mr: 1 }} />
          Rotate
        </MenuItem>
        <MenuItem
          onClick={() => {
            onDelete();
            handleContextClose();
          }}
          disabled={readOnly}
        >
          <Delete sx={{ mr: 1 }} />
          Delete
        </MenuItem>
      </Menu>
    </>
  );
};

/**
 * Main assembly canvas component
 */
export const AssemblyCanvas: React.FC<AssemblyCanvasProps> = ({
  onDeviceAdd,
  onDeviceRemove,
  onDeviceUpdate,
  onWireConnect,
  onWireDisconnect,
  onDeviceSelect,
  initialState = {},
  readOnly = false,
  showGrid = true,
  snapToGrid = true,
  gridSize = 20,
}) => {
  const canvasRef = useRef<HTMLDivElement>(null);

  // Canvas state
  const [devices, setDevices] = useState<PlacedDevice[]>(
    initialState.devices ?? []
  );
  const [wires, setWires] = useState<WireConnection[]>(initialState.wires ?? []);
  const [selectedDevice, setSelectedDevice] = useState<string | null>(
    initialState.selectedDevice ?? null
  );
  const [scale, setScale] = useState(initialState.scale ?? 1);
  const [pan, setPan] = useState({ x: initialState.panX ?? 0, y: initialState.panY ?? 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });

  // Drop zone for devices
  const [{ isOver }, drop] = useDrop(() => ({
    accept: 'DEVICE',
    drop: (item: DeviceDefinition, monitor) => {
      const offset = monitor.getSourceClientOffset();
      if (!offset || !canvasRef.current) return;

      const rect = canvasRef.current.getBoundingClientRect();
      const x = (offset.x - rect.left - pan.x) / scale;
      const y = (offset.y - rect.top - pan.y) / scale;

      // Snap to grid
      const finalX = snapToGrid ? Math.round(x / gridSize) * gridSize : x;
      const finalY = snapToGrid ? Math.round(y / gridSize) * gridSize : y;

      const newDevice: PlacedDevice = {
        id: `device_${Date.now()}`,
        definition: item,
        x: finalX,
        y: finalY,
        rotation: 0,
        properties: {},
      };

      setDevices((prev) => [...prev, newDevice]);
      onDeviceAdd?.(newDevice);
    },
    collect: (monitor) => ({
      isOver: monitor.isOver(),
    }),
  }));

  // Ref for drop zone
  drop(canvasRef);

  // Handle device selection
  const handleDeviceSelect = useCallback(
    (deviceId: string | null) => {
      setSelectedDevice(deviceId);
      onDeviceSelect?.(deviceId);
    },
    [onDeviceSelect]
  );

  // Handle device movement
  const handleDeviceMove = useCallback(
    (deviceId: string, x: number, y: number) => {
      const finalX = snapToGrid ? Math.round(x / gridSize) * gridSize : x;
      const finalY = snapToGrid ? Math.round(y / gridSize) * gridSize : y;

      setDevices((prev) =>
        prev.map((device) =>
          device.id === deviceId
            ? { ...device, x: finalX, y: finalY }
            : device
        )
      );

      onDeviceUpdate?.(deviceId, { x: finalX, y: finalY });
    },
    [snapToGrid, gridSize, onDeviceUpdate]
  );

  // Handle device rotation
  const handleDeviceRotate = useCallback(
    (deviceId: string) => {
      setDevices((prev) =>
        prev.map((device) =>
          device.id === deviceId
            ? { ...device, rotation: device.rotation + 90 }
            : device
        )
      );

      const device = devices.find((d) => d.id === deviceId);
      if (device) {
        onDeviceUpdate?.(deviceId, { rotation: device.rotation + 90 });
      }
    },
    [devices, onDeviceUpdate]
  );

  // Handle device deletion
  const handleDeviceDelete = useCallback(
    (deviceId: string) => {
      setDevices((prev) => prev.filter((device) => device.id !== deviceId));
      if (selectedDevice === deviceId) {
        setSelectedDevice(null);
      }
      onDeviceRemove?.(deviceId);
    },
    [selectedDevice, onDeviceRemove]
  );

  // Handle canvas panning
  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    if (e.target === canvasRef.current) {
      setIsPanning(true);
      setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
      handleDeviceSelect(null);
    }
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isPanning) {
        setPan({ x: e.clientX - panStart.x, y: e.clientY - panStart.y });
      }
    };

    const handleMouseUp = () => {
      setIsPanning(false);
    };

    if (isPanning) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isPanning, panStart]);

  // Handle zoom
  const handleZoomIn = () => {
    setScale((prev) => Math.min(prev + 0.1, 2));
  };

  const handleZoomOut = () => {
    setScale((prev) => Math.max(prev - 0.1, 0.5));
  };

  const handleResetView = () => {
    setScale(1);
    setPan({ x: 0, y: 0 });
  };

  return (
    <Box
      ref={canvasRef}
      sx={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        bgcolor: isOver ? 'action.hover' : 'background.default',
        backgroundImage: showGrid
          ? `radial-gradient(circle, ${'text.disabled'} 1px, transparent 1px)`
          : 'none',
        backgroundSize: `${gridSize * scale}px ${gridSize * scale}px`,
        backgroundPosition: `${pan.x}px ${pan.y}px`,
        cursor: isPanning ? 'grabbing' : 'grab',
      }}
      onMouseDown={handleCanvasMouseDown}
    >
      {/* Transform container */}
      <Box
        sx={{
          position: 'absolute',
          top: 0,
          left: 0,
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
          transformOrigin: 'top left',
          width: '100%',
          height: '100%',
        }}
      >
        {/* Render devices */}
        {devices.map((device) => (
          <CanvasDevice
            key={device.id}
            device={device}
            selected={device.id === selectedDevice}
            onSelect={() => handleDeviceSelect(device.id)}
            onMove={(x, y) => handleDeviceMove(device.id, x, y)}
            onRotate={() => handleDeviceRotate(device.id)}
            onDelete={() => handleDeviceDelete(device.id)}
            readOnly={readOnly}
          />
        ))}

        {/* Render wires */}
        <svg
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
          }}
        >
          {wires.map((wire) => {
            const fromDevice = devices.find((d) => d.id === wire.fromDevice);
            const toDevice = devices.find((d) => d.id === wire.toDevice);
            if (!fromDevice || !toDevice) return null;

            return (
              <line
                key={wire.id}
                x1={fromDevice.x}
                y1={fromDevice.y}
                x2={toDevice.x}
                y2={toDevice.y}
                stroke="text.primary"
                strokeWidth={2 / scale}
                strokeOpacity={0.5}
              />
            );
          })}
        </svg>
      </Box>

      {/* Zoom controls */}
      <Box
        sx={{
          position: 'absolute',
          bottom: 16,
          right: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 1,
        }}
      >
        <Tooltip title="Zoom In">
          <Fab size="small" onClick={handleZoomIn}>
            <ZoomIn />
          </Fab>
        </Tooltip>
        <Tooltip title="Zoom Out">
          <Fab size="small" onClick={handleZoomOut}>
            <ZoomOut />
          </Fab>
        </Tooltip>
        <Tooltip title="Reset View">
          <Fab size="small" onClick={handleResetView}>
            <CenterFocusStrong />
          </Fab>
        </Tooltip>
      </Box>

      {/* Device count */}
      <Box
        sx={{
          position: 'absolute',
          top: 16,
          left: 16,
          bgcolor: 'background.paper',
          px: 2,
          py: 1,
          borderRadius: 1,
          boxShadow: 1,
        }}
      >
        <Typography variant="caption">
          Devices: {devices.length} | Wires: {wires.length}
        </Typography>
      </Box>
    </Box>
  );
};

export default AssemblyCanvas;
