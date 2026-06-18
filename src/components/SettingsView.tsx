import { useState, useEffect } from 'react';
import type { GamepadState } from '../hooks/useGamepad';
import { getMaxRate } from '../utils/mapping';
import type { ControllerMapping, Rates } from '../utils/mapping';
import StickVisualizer from './StickVisualizer';
import CalibrationMenu from './CalibrationMenu';
import RateCurve from './RateCurve';

interface SettingsViewProps {
  gamepad: GamepadState;
  mapping: ControllerMapping;
  onMappingChange: (mapping: ControllerMapping) => void;
}

const SettingsView = ({ gamepad, mapping, onMappingChange }: SettingsViewProps) => {
  const [rawGamepads, setRawGamepads] = useState<(string | null)[]>([]);
  const [activeSubTab, setActiveSubTab] = useState<'rates' | 'mapping'>('rates');

  useEffect(() => {
    const interval = setInterval(() => {
      const gps = navigator.getGamepads();
      setRawGamepads(Array.from(gps).map(g => g ? `${g.index}: ${g.id} (${g.axes.length} axes)` : null));
    }, 500);
    return () => clearInterval(interval);
  }, []);

  const handleRateChange = (axis: 'yaw' | 'pitch' | 'roll', key: keyof Rates, value: number) => {
    onMappingChange({
      ...mapping,
      rates: {
        ...mapping.rates,
        [axis]: {
          ...mapping.rates[axis],
          [key]: isNaN(value) ? 0 : value
        }
      }
    });
  };

  return (
    <div className="settings-layout">
      <div className="settings-sidebar">
        <div className="sticky-visualizer">
          <StickVisualizer gamepad={gamepad} mapping={mapping} />
          
          <div className="settings-sub-nav">
            <button 
              className={`sub-nav-btn ${activeSubTab === 'rates' ? 'active' : ''}`}
              onClick={() => setActiveSubTab('rates')}
            >
              RC RATES
            </button>
            <button 
              className={`sub-nav-btn ${activeSubTab === 'mapping' ? 'active' : ''}`}
              onClick={() => setActiveSubTab('mapping')}
            >
              CHANNEL MAPPING
            </button>
          </div>

          <div className="hid-info">
            <h4>HID STATUS</h4>
            {rawGamepads.map((info, i) => info && (
              <div key={i} className="hid-slot active">
                {info}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="settings-content">
        {activeSubTab === 'rates' ? (
          <section className="settings-section">
            <h2>RC RATES</h2>
            <p className="section-desc">Adjust sensitivity and curves for each axis. Higher Super Rates increase flip speeds.</p>
            
            {(['roll', 'pitch', 'yaw'] as const).map(axis => (
              <div key={axis} className="axis-rate-card">
                <div className="axis-rate-header">
                  <span className={`axis-tag tag-${axis}`}>{axis.toUpperCase()}</span>
                  <span className="max-rate-display">{getMaxRate(mapping.rates[axis])}°/s</span>
                </div>
                
                <div className="axis-rate-body">
                  <div className="rate-inputs">
                    <div className="input-group">
                      <label>RC Rate</label>
                      <input 
                        type="number" step="0.1" min="0"
                        value={mapping.rates[axis].rcRate} 
                        onChange={e => handleRateChange(axis, 'rcRate', parseFloat(e.target.value))}
                      />
                    </div>
                    <div className="input-group">
                      <label>Super Rate</label>
                      <input 
                        type="number" step="0.01" min="0" max="0.99"
                        value={mapping.rates[axis].superRate} 
                        onChange={e => handleRateChange(axis, 'superRate', parseFloat(e.target.value))}
                      />
                    </div>
                    <div className="input-group">
                      <label>Expo</label>
                      <input 
                        type="number" step="0.01" min="0" max="1"
                        value={mapping.rates[axis].expo} 
                        onChange={e => handleRateChange(axis, 'expo', parseFloat(e.target.value))}
                      />
                    </div>
                  </div>
                  <div className="rate-curve-preview">
                    <RateCurve 
                      rates={mapping.rates[axis]} 
                      label="" 
                      color={axis === 'roll' ? '#ff4444' : axis === 'pitch' ? '#4488ff' : '#00ff88'} 
                    />
                  </div>
                </div>
              </div>
            ))}
          </section>
        ) : (
          <section className="settings-section">
            <h2>CHANNEL MAPPING</h2>
            <p className="section-desc">Assign your controller axes to the correct flight channels.</p>
            
            <div className="mapping-options" style={{ marginBottom: '2rem', padding: '1.5rem', background: 'rgba(255,255,255,0.03)', borderRadius: '12px', border: '1px solid #222' }}>
              <h4 style={{ color: '#888', fontSize: '0.8rem', marginBottom: '1rem', textTransform: 'uppercase' }}>Throttle Configuration</h4>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <span style={{ fontSize: '0.9rem', color: '#fff' }}>Throttle Range:</span>
                <button 
                  className={`tab-btn ${mapping.throttleMode === 'centered' ? 'active' : ''}`}
                  onClick={() => onMappingChange({ ...mapping, throttleMode: 'centered' })}
                  style={{ padding: '0.5rem 1rem', fontSize: '0.8rem' }}
                >
                  CENTERED (-1 to 1)
                </button>
                <button 
                  className={`tab-btn ${mapping.throttleMode === 'full' ? 'active' : ''}`}
                  onClick={() => onMappingChange({ ...mapping, throttleMode: 'full' })}
                  style={{ padding: '0.5rem 1rem', fontSize: '0.8rem' }}
                >
                  FULL RANGE (0 to 1)
                </button>
              </div>
              <p style={{ fontSize: '0.75rem', color: '#666', marginTop: '1rem', fontStyle: 'italic' }}>
                * Standard gamepads use Centered. Many FPV controllers use Full Range.
              </p>
            </div>

            {gamepad.connected ? (
              <CalibrationMenu 
                mapping={mapping} 
                onMappingChange={onMappingChange} 
                axisCount={gamepad.axes.length} 
                lastMovedAxis={gamepad.lastMovedAxis}
              />
            ) : (
              <div className="no-controller-msg">
                Connect a controller to configure channel mapping.
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
};

export default SettingsView;
