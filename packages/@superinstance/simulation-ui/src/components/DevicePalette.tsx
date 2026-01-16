/**
 * DevicePalette.tsx
 *
 * Device palette component for simulation UI
 * Provides draggable device icons for circuit assembly
 *
 * P0 Component for Function-First Simulation MVP
 * Timeline: 2 days
 */

import React, { useState, useMemo, useCallback, memo } from 'react';
import { useDrag } from 'react-dnd';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
  Chip,
  Tooltip,
  IconButton,
  Collapse,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material';
import {
  ExpandMore,
  ExpandLess,
  Search,
  Memory,
  Sensors,
  Settings,
  Power,
  Wifi,
} from '@mui/icons-material';

/**
 * Device categories
 */
export enum DeviceCategory {
  BOARDS = 'boards',
  SENSORS = 'sensors',
  ACTUATORS = 'actuators',
  POWER = 'power',
  COMMUNICATION = 'communication',
  ALL = 'all',
}

/**
 * Device definition interface
 */
export interface DeviceDefinition {
  id: string;
  name: string;
  type: string;
  category: DeviceCategory;
  description: string;
  icon: React.ElementType;
  pins: number;
  price: number;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  tags: string[];
}

/**
 * Available devices for the 60-second robot tutorial
 */
export const AVAILABLE_DEVICES: DeviceDefinition[] = [
  // Boards
  {
    id: 'arduino-uno',
    name: 'Arduino Uno',
    type: 'arduino-uno',
    category: DeviceCategory.BOARDS,
    description: 'Classic microcontroller board',
    icon: Memory,
    pins: 20,
    price: 25,
    difficulty: 'beginner',
    tags: ['microcontroller', 'beginner', 'tutorial'],
  },
  {
    id: 'esp32',
    name: 'ESP32 Board',
    type: 'esp32-board',
    category: DeviceCategory.BOARDS,
    description: 'WiFi and Bluetooth enabled',
    icon: Wifi,
    pins: 30,
    price: 15,
    difficulty: 'intermediate',
    tags: ['microcontroller', 'wifi', 'bluetooth'],
  },

  // Sensors
  {
    id: 'ultrasonic',
    name: 'Ultrasonic Sensor',
    type: 'ultrasonic-sensor',
    category: DeviceCategory.SENSORS,
    description: 'Measure distance with sound waves',
    icon: Sensors,
    pins: 4,
    price: 5,
    difficulty: 'beginner',
    tags: ['distance', 'beginner', 'tutorial'],
  },
  {
    id: 'temperature',
    name: 'Temperature Sensor',
    type: 'temperature-sensor',
    category: DeviceCategory.SENSORS,
    description: 'Measure temperature and humidity',
    icon: Sensors,
    pins: 3,
    price: 3,
    difficulty: 'beginner',
    tags: ['temperature', 'humidity', 'beginner'],
  },
  {
    id: 'light',
    name: 'Light Sensor',
    type: 'light-sensor',
    category: DeviceCategory.SENSORS,
    description: 'Measure light intensity',
    icon: Sensors,
    pins: 3,
    price: 2,
    difficulty: 'beginner',
    tags: ['light', 'beginner'],
  },
  {
    id: 'imu',
    name: 'IMU Sensor',
    type: 'imu-sensor',
    category: DeviceCategory.SENSORS,
    description: 'Measure motion and orientation',
    icon: Sensors,
    pins: 8,
    price: 10,
    difficulty: 'intermediate',
    tags: ['motion', 'orientation', 'accelerometer', 'gyroscope'],
  },

  // Actuators
  {
    id: 'dc-motor',
    name: 'DC Motor',
    type: 'dcmotor',
    category: DeviceCategory.ACTUATORS,
    description: 'Continuous rotation motor',
    icon: Settings,
    pins: 2,
    price: 5,
    difficulty: 'beginner',
    tags: ['motor', 'rotation', 'tutorial'],
  },
  {
    id: 'servo-motor',
    name: 'Servo Motor',
    type: 'servomotor',
    category: DeviceCategory.ACTUATORS,
    description: 'Precise angular positioning',
    icon: Settings,
    pins: 3,
    price: 8,
    difficulty: 'beginner',
    tags: ['motor', 'position', 'tutorial'],
  },
  {
    id: 'stepper-motor',
    name: 'Stepper Motor',
    type: 'steppermotor',
    category: DeviceCategory.ACTUATORS,
    description: 'Precise step control',
    icon: Settings,
    pins: 4,
    price: 12,
    difficulty: 'intermediate',
    tags: ['motor', 'position', 'precision'],
  },

  // Power
  {
    id: 'battery-pack',
    name: 'Battery Pack (4x AA)',
    type: 'battery-pack',
    category: DeviceCategory.POWER,
    description: '6V, 2000mAh battery holder',
    icon: Power,
    pins: 2,
    price: 5,
    difficulty: 'beginner',
    tags: ['power', 'battery', 'tutorial'],
  },

  // Communication
  {
    id: 'wifi-module',
    name: 'WiFi Module',
    type: 'wifi-module',
    category: DeviceCategory.COMMUNICATION,
    description: 'Wireless communication',
    icon: Wifi,
    pins: 6,
    price: 8,
    difficulty: 'intermediate',
    tags: ['wifi', 'wireless', 'network'],
  },
];

/**
 * Draggable device card component
 */
interface DeviceCardProps {
  device: DeviceDefinition;
  onDragStart?: (device: DeviceDefinition) => void;
}

const DeviceCard: React.FC<DeviceCardProps> = memo(function DeviceCard({ device, onDragStart }) {
  const [{ isDragging }, drag] = useDrag(() => ({
    type: 'DEVICE',
    item: device,
    collect: (monitor) => ({
      isDragging: monitor.isDragging(),
    }),
    end: () => {
      if (onDragStart) {
        onDragStart(device);
      }
    },
  }));

  const Icon = device.icon;

  return (
    <Tooltip title={device.description}>
      <Card
        ref={drag}
        sx={{
          cursor: 'grab',
          opacity: isDragging ? 0.5 : 1,
          transition: 'opacity 0.2s',
          '&:hover': {
            boxShadow: 4,
            transform: 'translateY(-2px)',
            transition: 'all 0.2s',
          },
          userSelect: 'none',
        }}
      >
        <CardContent>
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 1,
            }}
          >
            <Icon sx={{ fontSize: 48, color: 'primary.main' }} />
            <Typography variant="subtitle2" align="center" noWrap>
              {device.name}
            </Typography>
            <Box
              sx={{
                display: 'flex',
                gap: 0.5,
                flexWrap: 'wrap',
                justifyContent: 'center',
              }}
            >
              <Chip
                label={`$${device.price}`}
                size="small"
                color="success"
                variant="outlined"
              />
              <Chip
                label={`${device.pins} pins`}
                size="small"
                variant="outlined"
              />
            </Box>
          </Box>
        </CardContent>
      </Card>
    </Tooltip>
  );
});

/**
 * Category section component
 */
interface CategorySectionProps {
  category: DeviceCategory;
  devices: DeviceDefinition[];
  onDragStart?: (device: DeviceDefinition) => void;
}

const CategorySection: React.FC<CategorySectionProps> = memo(function CategorySection({
  category,
  devices,
  onDragStart,
}) {
  const [expanded, setExpanded] = useState(true);

  const categoryIcon = {
    [DeviceCategory.BOARDS]: <Memory />,
    [DeviceCategory.SENSORS]: <Sensors />,
    [DeviceCategory.ACTUATORS]: <Settings />,
    [DeviceCategory.POWER]: <Power />,
    [DeviceCategory.COMMUNICATION]: <Wifi />,
  }[category];

  return (
    <Box sx={{ mb: 2 }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          cursor: 'pointer',
          mb: 1,
        }}
        onClick={() => setExpanded(!expanded)}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {categoryIcon}
          <Typography variant="h6" sx={{ textTransform: 'capitalize' }}>
            {category}
          </Typography>
          <Chip label={devices.length} size="small" />
        </Box>
        <IconButton size="small">
          {expanded ? <ExpandLess /> : <ExpandMore />}
        </IconButton>
      </Box>
      <Collapse in={expanded}>
        <Grid container spacing={1}>
          {devices.map((device) => (
            <Grid item xs={6} sm={4} md={3} key={device.id}>
              <DeviceCard device={device} onDragStart={onDragStart} />
            </Grid>
          ))}
        </Grid>
      </Collapse>
    </Box>
  );
});

/**
 * Device palette props
 */
export interface DevicePaletteProps {
  onDeviceSelect?: (device: DeviceDefinition) => void;
  onDragStart?: (device: DeviceDefinition) => void;
  initialCategory?: DeviceCategory;
  showSearch?: boolean;
  showFilter?: boolean;
}

/**
 * Main device palette component
 */
export const DevicePalette: React.FC<DevicePaletteProps> = ({
  onDeviceSelect,
  onDragStart,
  initialCategory = DeviceCategory.ALL,
  showSearch = true,
  showFilter = true,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<DeviceCategory>(
    initialCategory
  );
  const [searchQuery, setSearchQuery] = useState('');

  // Group devices by category
  const devicesByCategory = useMemo(() => {
    const grouped: Record<DeviceCategory, DeviceDefinition[]> = {
      [DeviceCategory.BOARDS]: [],
      [DeviceCategory.SENSORS]: [],
      [DeviceCategory.ACTUATORS]: [],
      [DeviceCategory.POWER]: [],
      [DeviceCategory.COMMUNICATION]: [],
      [DeviceCategory.ALL]: [],
    };

    AVAILABLE_DEVICES.forEach((device) => {
      grouped[device.category].push(device);
      grouped[DeviceCategory.ALL].push(device);
    });

    return grouped;
  }, []);

  // Stable callback for drag start
  const handleDragStart = useCallback((device: DeviceDefinition) => {
    onDragStart?.(device);
  }, [onDragStart]);

  // Filter devices by search query
  const filteredDevices = useMemo(() => {
    if (!searchQuery.trim()) {
      return devicesByCategory;
    }

    const query = searchQuery.toLowerCase();
    const filtered: Record<DeviceCategory, DeviceDefinition[]> = {
      [DeviceCategory.BOARDS]: [],
      [DeviceCategory.SENSORS]: [],
      [DeviceCategory.ACTUATORS]: [],
      [DeviceCategory.POWER]: [],
      [DeviceCategory.COMMUNICATION]: [],
      [DeviceCategory.ALL]: [],
    };

    Object.entries(devicesByCategory).forEach(([category, devices]) => {
      filtered[category as DeviceCategory] = devices.filter(
        (device) =>
          device.name.toLowerCase().includes(query) ||
          device.description.toLowerCase().includes(query) ||
          device.tags.some((tag) => tag.toLowerCase().includes(query))
      );
    });

    return filtered;
  }, [devicesByCategory, searchQuery]);

  return (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}>
        <Typography variant="h5" gutterBottom>
          Device Palette
        </Typography>

        {/* Search */}
        {showSearch && (
          <Box sx={{ mb: 2 }}>
            <FormControl fullWidth>
              <InputLabel>Search devices...</InputLabel>
              <Select
                value={searchQuery}
                label="Search devices..."
                onChange={(e) => setSearchQuery(e.target.value)}
                startAdornment={<Search sx={{ mr: 1 }} />}
              >
                <MenuItem value="">All devices</MenuItem>
                {AVAILABLE_DEVICES.map((device) => (
                  <MenuItem key={device.id} value={device.name}>
                    {device.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>
        )}

        {/* Category filter */}
        {showFilter && (
          <FormControl fullWidth>
            <InputLabel>Category</InputLabel>
            <Select
              value={selectedCategory}
              label="Category"
              onChange={(e) =>
                setSelectedCategory(e.target.value as DeviceCategory)
              }
            >
              <MenuItem value={DeviceCategory.ALL}>All Devices</MenuItem>
              <MenuItem value={DeviceCategory.BOARDS}>Boards</MenuItem>
              <MenuItem value={DeviceCategory.SENSORS}>Sensors</MenuItem>
              <MenuItem value={DeviceCategory.ACTUATORS}>Actuators</MenuItem>
              <MenuItem value={DeviceCategory.POWER}>Power</MenuItem>
              <MenuItem value={DeviceCategory.COMMUNICATION}>Communication</MenuItem>
            </Select>
          </FormControl>
        )}
      </Box>

      {/* Device list */}
      <Box sx={{ flex: 1, overflowY: 'auto', p: 2 }}>
        {selectedCategory === DeviceCategory.ALL ? (
          // Show all categories
          Object.entries(filteredDevices).map(([category, devices]) => {
            if (category === DeviceCategory.ALL || devices.length === 0) {
              return null;
            }
            return (
              <CategorySection
                key={category}
                category={category as DeviceCategory}
                devices={devices}
                onDragStart={handleDragStart}
              />
            );
          })
        ) : (
          // Show selected category only
          <CategorySection
            category={selectedCategory}
            devices={filteredDevices[selectedCategory]}
            onDragStart={handleDragStart}
          />
        )}
      </Box>
    </Box>
  );
};

export default DevicePalette;
