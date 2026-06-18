import { useState, useEffect } from 'react';
import type { GamepadState } from '../hooks/useGamepad';
import type { ControllerMapping } from '../utils/mapping';
import StickVisualizer from './StickVisualizer';
import CalibrationMenu from './CalibrationMenu';

interface VisualizerViewProps {
  gamepad: GamepadState;
  mapping: ControllerMapping;
  onMappingChange: (mapping: ControllerMapping) => void;
}

const VisualizerView = ({ gamepad, mapping, onMappingChange }: VisualizerViewProps) => {
  const [rawGamepads, setRawGamepads] = useState<(string | null)[]>([]);

  useEffect(() => {
    const interval = setInterval(() => {
      const gps = navigator.getGamepads();
      setRawGamepads(Array.from(gps).map(g => g ? `${g.index}: ${g.id} (${g.axes.length} axes)` : null));
    }, 500);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="canvas-container">
      <div className="hid-debugger">
        <h4>System HID Report:</h4>
        {rawGamepads.map((info, i) => (
          <div key={i} className={`hid-slot ${info ? 'active' : ''}`}>
            Slot {i}: {info || 'Empty'}
          </div>
        ))}
        <p className="debug-hint">If all slots are empty, try wiggling sticks or checking USB mode.</p>
      </div>
      <StickVisualizer gamepad={gamepad} mapping={mapping} />
      {gamepad.connected && (
        <CalibrationMenu 
          mapping={mapping} 
          onMappingChange={onMappingChange} 
          axisCount={gamepad.axes.length} 
          lastMovedAxis={gamepad.lastMovedAxis}
        />
      )}
    </div>
  );
};

export default VisualizerView;
