import React, { useState, useEffect } from 'react';
import type { ControllerMapping } from '../utils/mapping';

interface CalibrationMenuProps {
  mapping: ControllerMapping;
  onMappingChange: (newMapping: ControllerMapping) => void;
  axisCount: number;
  lastMovedAxis: number | null;
}

const CalibrationMenu: React.FC<CalibrationMenuProps> = ({
  mapping,
  onMappingChange,
  axisCount,
  lastMovedAxis,
}) => {
  const channels: ('throttle' | 'yaw' | 'pitch' | 'roll')[] = ['throttle', 'yaw', 'pitch', 'roll'];
  const [listeningChannel, setListeningChannel] = useState<'throttle' | 'yaw' | 'pitch' | 'roll' | null>(null);

  const handleAxisChange = (channel: 'throttle' | 'yaw' | 'pitch' | 'roll', index: number) => {
    onMappingChange({
      ...mapping,
      [channel]: { ...mapping[channel], axisIndex: index },
    });
  };

  const handleInvertChange = (channel: 'throttle' | 'yaw' | 'pitch' | 'roll', invert: boolean) => {
    onMappingChange({
      ...mapping,
      [channel]: { ...mapping[channel], invert },
    });
  };

  // Auto-detection logic
  useEffect(() => {
    if (listeningChannel && lastMovedAxis !== null) {
      handleAxisChange(listeningChannel, lastMovedAxis);
      setListeningChannel(null);
    }
  }, [lastMovedAxis, listeningChannel]);

  return (
    <div className="calibration-menu">
      <h3>Channel Mapping</h3>
      <table className="mapping-table">
        <thead>
          <tr>
            <th>Channel</th>
            <th>Axis</th>
            <th>Listen</th>
            <th>Invert</th>
          </tr>
        </thead>
        <tbody>
          {channels.map((channel) => (
            <tr key={channel}>
              <td className="channel-name">{channel.toUpperCase()}</td>
              <td>
                <select
                  value={mapping[channel].axisIndex}
                  onChange={(e) => handleAxisChange(channel, parseInt(e.target.value))}
                >
                  {Array.from({ length: axisCount }).map((_, i) => (
                    <option key={i} value={i}>
                      Axis {i}
                    </option>
                  ))}
                </select>
              </td>
              <td>
                <button
                  className={`listen-btn ${listeningChannel === channel ? 'active' : ''}`}
                  onClick={() => setListeningChannel(listeningChannel === channel ? null : channel)}
                >
                  {listeningChannel === channel ? '...' : 'Auto'}
                </button>
              </td>
              <td>
                <input
                  type="checkbox"
                  checked={mapping[channel].invert}
                  onChange={(e) => handleInvertChange(channel, e.target.checked)}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="hint">
        {listeningChannel 
          ? `Move the ${listeningChannel.toUpperCase()} stick now...` 
          : "Click 'Auto' and move a stick to detect its axis."}
      </div>
    </div>
  );
};

export default CalibrationMenu;
