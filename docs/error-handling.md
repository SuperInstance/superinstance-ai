# Error Handling: The Mill Never Breaks

## Common Errors & Auto-Fixes

### 1. WASM Simulation Crashes
**Symptom**: `RuntimeError: memory access out of bounds`
**Cause**: Student wires power to ground
**Recovery**:
```typescript
try {
  await simavr.run(hex);
} catch (e) {
  return {
    error: "💥 Your circuit shorted! Check polarity.",
    highlightComponent: findShortedComponent(),
    safetyNote: "Capacitors can explode if reversed. Verify + and -."
  };
}