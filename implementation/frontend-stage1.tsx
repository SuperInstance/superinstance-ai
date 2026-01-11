// extensions/si-simulator/src/browser/simulator-widget.tsx
import * as React from 'react';
import { simavr } from 'simavr-wasm';

export const SimulatorWidget = () => {
  const [components, setComponents] = useState<Component[]>([]);
  const [isRunning, setIsRunning] = useState(false);

  const handlePlay = async () => {
    const hex = compileToAVR(components);
    const result = await simavr.run(hex, { cycles: 1_000_000 });
    visualize(result.pinStates);
  };

  return (
    <div className="si-simulator">
      <Palette onDrop={setComponents} />
      <Workbench components={components} onWire={setComponents} />
      <Toolbar onPlay={handlePlay} disabled={isRunning} />
    </div>
  );
};