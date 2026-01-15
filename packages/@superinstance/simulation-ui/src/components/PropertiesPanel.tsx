/**
 * PropertiesPanel.tsx
 *
 * Properties panel for editing device properties
 * Displays and allows editing of selected device properties
 *
 * P0 Component for Function-First Simulation MVP
 * Timeline: 2 days
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  Box,
  Paper,
  Typography,
  TextField,
  Slider,
  Switch,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Button,
  Divider,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Grid,
  Chip,
  Alert,
} from '@mui/material';
import {
  ExpandMore,
  Save,
  Refresh,
  Settings,
  Memory,
  Speed,
  ElectricBolt,
} from '@mui/icons-material';

import { PlacedDevice } from './AssemblyCanvas';
import { DeviceDefinition } from './DevicePalette';

/**
 * Property editor types
 */
export type PropertyValue = string | number | boolean;

export interface PropertyDefinition {
  name: string;
  displayName: string;
  type: 'string' | 'number' | 'boolean' | 'select' | 'slider';
  value: PropertyValue;
  min?: number;
  max?: number;
  step?: number;
  options?: Array<{ value: PropertyValue; label: string }>;
  unit?: string;
  description?: string;
  category?: 'general' | 'electrical' | 'mechanical' | 'advanced';
}

/**
 * Properties panel props
 */
export interface PropertiesPanelProps {
  device: PlacedDevice | null;
  onPropertyChange?: (deviceId: string, property: string, value: PropertyValue) => void;
  onDeviceUpdate?: (deviceId: string, updates: Partial<PlacedDevice>) => void;
  onReset?: (deviceId: string) => void;
  readOnly?: boolean;
}

/**
 * Get default properties for device type
 */
function getDefaultProperties(deviceDef: DeviceDefinition): PropertyDefinition[] {
  switch (deviceDef.type) {
    case 'arduino-uno':
      return [
        {
          name: 'name',
          displayName: 'Name',
          type: 'string',
          value: deviceDef.name,
          category: 'general',
        },
        {
          name: 'clockSpeed',
          displayName: 'Clock Speed',
          type: 'select',
          value: 16,
          options: [
            { value: 8, label: '8 MHz' },
            { value: 16, label: '16 MHz' },
          ],
          unit: 'MHz',
          category: 'electrical',
        },
        {
          name: 'voltage',
          displayName: 'Operating Voltage',
          type: 'slider',
          value: 5.0,
          min: 3.3,
          max: 12.0,
          step: 0.1,
          unit: 'V',
          category: 'electrical',
          description: 'Recommended: 5V-9V for stable operation',
        },
        {
          name: 'enablePullups',
          displayName: 'Enable Internal Pull-ups',
          type: 'boolean',
          value: true,
          category: 'electrical',
        },
      ];

    case 'battery-pack':
      return [
        {
          name: 'name',
          displayName: 'Name',
          type: 'string',
          value: deviceDef.name,
          category: 'general',
        },
        {
          name: 'voltage',
          displayName: 'Voltage',
          type: 'slider',
          value: 6.0,
          min: 1.5,
          max: 12.0,
          step: 1.5,
          unit: 'V',
          category: 'electrical',
          description: '1.5V per AA battery',
        },
        {
          name: 'capacity',
          displayName: 'Capacity',
          type: 'slider',
          value: 2000,
          min: 500,
          max: 3000,
          step: 100,
          unit: 'mAh',
          category: 'electrical',
          description: 'Higher capacity = longer runtime',
        },
        {
          name: 'maxCurrent',
          displayName: 'Max Current',
          type: 'slider',
          value: 2.0,
          min: 0.5,
          max: 5.0,
          step: 0.1,
          unit: 'A',
          category: 'electrical',
        },
      ];

    case 'dcmotor':
      return [
        {
          name: 'name',
          displayName: 'Name',
          type: 'string',
          value: deviceDef.name,
          category: 'general',
        },
        {
          name: 'speed',
          displayName: 'Speed',
          type: 'slider',
          value: 0,
          min: 0,
          max: 255,
          step: 1,
          unit: 'PWM',
          category: 'mechanical',
          description: '0 = stopped, 255 = full speed',
        },
        {
          name: 'operatingVoltage',
          displayName: 'Operating Voltage',
          type: 'slider',
          value: 6.0,
          min: 3.0,
          max: 12.0,
          step: 0.5,
          unit: 'V',
          category: 'electrical',
        },
        {
          name: 'stallCurrent',
          displayName: 'Stall Current',
          type: 'slider',
          value: 0.5,
          min: 0.1,
          max: 2.0,
          step: 0.1,
          unit: 'A',
          category: 'electrical',
          description: 'Current when motor is stalled',
        },
        {
          name: 'direction',
          displayName: 'Direction',
          type: 'select',
          value: 'forward',
          options: [
            { value: 'forward', label: 'Forward' },
            { value: 'backward', label: 'Backward' },
          ],
          category: 'mechanical',
        },
      ];

    case 'servomotor':
      return [
        {
          name: 'name',
          displayName: 'Name',
          type: 'string',
          value: deviceDef.name,
          category: 'general',
        },
        {
          name: 'angle',
          displayName: 'Angle',
          type: 'slider',
          value: 90,
          min: 0,
          max: 180,
          step: 1,
          unit: '°',
          category: 'mechanical',
          description: '0° = left, 90° = center, 180° = right',
        },
        {
          name: 'minAngle',
          displayName: 'Min Angle',
          type: 'slider',
          value: 0,
          min: 0,
          max: 90,
          step: 1,
          unit: '°',
          category: 'advanced',
        },
        {
          name: 'maxAngle',
          displayName: 'Max Angle',
          type: 'slider',
          value: 180,
          min: 90,
          max: 270,
          step: 1,
          unit: '°',
          category: 'advanced',
        },
      ];

    case 'ultrasonic-sensor':
      return [
        {
          name: 'name',
          displayName: 'Name',
          type: 'string',
          value: deviceDef.name,
          category: 'general',
        },
        {
          name: 'maxDistance',
          displayName: 'Max Distance',
          type: 'slider',
          value: 400,
          min: 100,
          max: 500,
          step: 10,
          unit: 'cm',
          category: 'mechanical',
          description: 'Maximum measurable distance',
        },
        {
          name: 'triggerInterval',
          displayName: 'Trigger Interval',
          type: 'slider',
          value: 50,
          min: 20,
          max: 200,
          step: 10,
          unit: 'ms',
          category: 'advanced',
          description: 'Minimum time between measurements',
        },
      ];

    default:
      return [
        {
          name: 'name',
          displayName: 'Name',
          type: 'string',
          value: deviceDef.name,
          category: 'general',
        },
      ];
  }
}

/**
 * Property editor component
 */
interface PropertyEditorProps {
  property: PropertyDefinition;
  value: PropertyValue;
  onChange: (value: PropertyValue) => void;
  readOnly?: boolean;
}

const PropertyEditor: React.FC<PropertyEditorProps> = ({
  property,
  value,
  onChange,
  readOnly,
}) => {
  const renderEditor = () => {
    if (readOnly) {
      return (
        <TextField
          fullWidth
          disabled
          value={formatValue(value, property)}
          size="small"
        />
      );
    }

    switch (property.type) {
      case 'string':
        return (
          <TextField
            fullWidth
            value={value as string}
            onChange={(e) => onChange(e.target.value)}
            size="small"
          />
        );

      case 'number':
        return (
          <TextField
            fullWidth
            type="number"
            value={value as number}
            onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
            size="small"
            InputProps={{
              endAdornment: property.unit ? (
                <Typography variant="caption" color="text.secondary">
                  {property.unit}
                </Typography>
              ) : undefined,
            }}
          />
        );

      case 'boolean':
        return (
          <Switch
            checked={value as boolean}
            onChange={(e) => onChange(e.target.checked)}
          />
        );

      case 'select':
        return (
          <FormControl fullWidth size="small">
            <Select
              value={value}
              onChange={(e) => onChange(e.target.value)}
            >
              {property.options?.map((option) => (
                <MenuItem key={String(option.value)} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        );

      case 'slider':
        return (
          <Box>
            <Slider
              value={value as number}
              onChange={(e, newValue) => onChange(newValue as PropertyValue)}
              min={property.min}
              max={property.max}
              step={property.step}
              marks={property.max && property.max > 100 ? [
                { value: property.min || 0, label: String(property.min) },
                { value: property.max / 2, label: String(property.max / 2) },
                { value: property.max, label: String(property.max) },
              ] : undefined}
              valueLabelDisplay="auto"
              valueLabelFormat={(v) => `${v}${property.unit || ''}`}
            />
            <Typography variant="caption" color="text.secondary">
              {formatValue(value, property)}
            </Typography>
          </Box>
        );

      default:
        return <Typography>Unknown property type</Typography>;
    }
  };

  return (
    <Box sx={{ mb: 2 }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          mb: 0.5,
        }}
      >
        <Typography variant="subtitle2">{property.displayName}</Typography>
        {property.unit && property.type !== 'slider' && (
          <Chip label={property.unit} size="small" variant="outlined" />
        )}
      </Box>
      {renderEditor()}
      {property.description && (
        <Typography variant="caption" color="text.secondary" display="block">
          {property.description}
        </Typography>
      )}
    </Box>
  );
};

/**
 * Format value for display
 */
function formatValue(value: PropertyValue, property: PropertyDefinition): string {
  if (property.unit && property.type !== 'slider') {
    return `${value} ${property.unit}`;
  }
  return String(value);
}

/**
 * Main properties panel component
 */
export const PropertiesPanel: React.FC<PropertiesPanelProps> = ({
  device,
  onPropertyChange,
  onDeviceUpdate,
  onReset,
  readOnly = false,
}) => {
  const [properties, setProperties] = useState<PropertyDefinition[]>([]);
  const [hasChanges, setHasChanges] = useState(false);
  const [savedMessage, setSavedMessage] = useState(false);

  // Load properties when device changes
  useEffect(() => {
    if (device) {
      const defaultProps = getDefaultProperties(device.definition);
      // Override with device's current properties
      const mergedProps = defaultProps.map((prop) => ({
        ...prop,
        value: device.properties[prop.name] ?? prop.value,
      }));
      setProperties(mergedProps);
      setHasChanges(false);
    } else {
      setProperties([]);
    }
  }, [device]);

  // Handle property change
  const handlePropertyChange = (property: PropertyDefinition, value: PropertyValue) => {
    const updatedProps = properties.map((prop) =>
      prop.name === property.name ? { ...prop, value } : prop
    );
    setProperties(updatedProps);
    setHasChanges(true);
    onPropertyChange?.(device!.id, property.name, value);
  };

  // Handle save
  const handleSave = () => {
    if (!device) return;

    const updatedProperties: Record<string, PropertyValue> = {};
    properties.forEach((prop) => {
      updatedProperties[prop.name] = prop.value;
    });

    onDeviceUpdate?.(device.id, { properties: updatedProperties });
    setHasChanges(false);
    setSavedMessage(true);
    setTimeout(() => setSavedMessage(false), 2000);
  };

  // Handle reset
  const handleReset = () => {
    if (!device) return;

    const defaultProps = getDefaultProperties(device.definition);
    setProperties(defaultProps);
    setHasChanges(true);
    onReset?.(device.id);
  };

  // Group properties by category
  const propertiesByCategory = useMemo(() => {
    const groups: Record<string, PropertyDefinition[]> = {
      general: [],
      electrical: [],
      mechanical: [],
      advanced: [],
    };

    properties.forEach((prop) => {
      const category = prop.category || 'general';
      groups[category].push(prop);
    });

    return groups;
  }, [properties]);

  // Category icons
  const categoryIcons = {
    general: <Settings />,
    electrical: <ElectricBolt />,
    mechanical: <Memory />,
    advanced: <Speed />,
  };

  if (!device) {
    return (
      <Box
        sx={{
          p: 2,
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Typography variant="body2" color="text.secondary">
          Select a device to view its properties
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
          <device.definition.icon sx={{ fontSize: 32 }} />
          <Box>
            <Typography variant="h6">{device.definition.name}</Typography>
            <Typography variant="caption" color="text.secondary">
              {device.definition.type}
            </Typography>
          </Box>
        </Box>

        {/* Actions */}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            variant="outlined"
            size="small"
            startIcon={<Refresh />}
            onClick={handleReset}
            disabled={readOnly}
          >
            Reset
          </Button>
          <Button
            variant="contained"
            size="small"
            startIcon={<Save />}
            onClick={handleSave}
            disabled={readOnly || !hasChanges}
          >
            Save
          </Button>
        </Box>

        {savedMessage && (
          <Alert severity="success" sx={{ mt: 1 }}>
            Properties saved successfully
          </Alert>
        )}
      </Box>

      {/* Properties */}
      <Box sx={{ flex: 1, overflowY: 'auto', p: 2 }}>
        {Object.entries(propertiesByCategory).map(([category, props]) => {
          if (props.length === 0) return null;

          return (
            <Accordion key={category} defaultExpanded={category === 'general'}>
              <AccordionSummary expandIcon={<ExpandMore />}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {categoryIcons[category as keyof typeof categoryIcons]}
                  <Typography sx={{ textTransform: 'capitalize' }}>
                    {category}
                  </Typography>
                  <Chip label={props.length} size="small" />
                </Box>
              </AccordionSummary>
              <AccordionDetails>
                {props.map((property) => (
                  <PropertyEditor
                    key={property.name}
                    property={property}
                    value={property.value}
                    onChange={(value) => handlePropertyChange(property, value)}
                    readOnly={readOnly}
                  />
                ))}
              </AccordionDetails>
            </Accordion>
          );
        })}

        {/* Device info */}
        <Divider sx={{ my: 2 }} />
        <Typography variant="subtitle2" gutterBottom>
          Device Information
        </Typography>
        <Grid container spacing={1}>
          <Grid item xs={6}>
            <Typography variant="caption" color="text.secondary">
              Type
            </Typography>
            <Typography variant="body2">{device.definition.type}</Typography>
          </Grid>
          <Grid item xs={6}>
            <Typography variant="caption" color="text.secondary">
              Pins
            </Typography>
            <Typography variant="body2">{device.definition.pins}</Typography>
          </Grid>
          <Grid item xs={6}>
            <Typography variant="caption" color="text.secondary">
              Position
            </Typography>
            <Typography variant="body2">
              ({Math.round(device.x)}, {Math.round(device.y)})
            </Typography>
          </Grid>
          <Grid item xs={6}>
            <Typography variant="caption" color="text.secondary">
              Rotation
            </Typography>
            <Typography variant="body2">{device.rotation}°</Typography>
          </Grid>
        </Grid>
      </Box>
    </Box>
  );
};

export default PropertiesPanel;
