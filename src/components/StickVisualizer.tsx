import { useEffect, useRef } from 'react';
import type { GamepadState } from '../hooks/useGamepad';
import { getNormalizedInput, applyRates } from '../utils/mapping';
import type { ControllerMapping } from '../utils/mapping';

interface StickVisualizerProps {
  gamepad: GamepadState;
  mapping: ControllerMapping;
}

const StickVisualizer = ({ gamepad, mapping }: StickVisualizerProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;

    const draw = () => {
      const { width, height } = canvas;
      ctx.clearRect(0, 0, width, height);

      if (!gamepad.connected) {
        ctx.fillStyle = '#666';
        ctx.font = '20px Monospace';
        ctx.textAlign = 'center';
        ctx.fillText('Connect Controller to Start', width / 2, height / 2);
        return;
      }

      // Gimbal configurations
      const margin = 60;
      const gimbalSize = Math.min(width / 2.5, height - margin * 2);
      const halfSize = gimbalSize / 2;
      
      const leftCenter = { x: width / 4, y: height / 2 };
      const rightCenter = { x: (3 * width) / 4, y: height / 2 };

      // Get raw normalized inputs [-1, 1]
      // We want to visualize the stick position WITHOUT rates for the gimbals, 
      // but maybe show a ghost stick for the rated output? 
      // For now, let's just ensure the raw sticks are bounded and correct.
      
      const getRawVal = (axisIdx: number, invert: boolean) => {
        const raw = gamepad.axes[axisIdx] ?? 0;
        return invert ? -raw : raw;
      };

      const rawInputs = {
        throttle: getRawVal(mapping.throttle.axisIndex, mapping.throttle.invert),
        yaw: getRawVal(mapping.yaw.axisIndex, mapping.yaw.invert),
        pitch: getRawVal(mapping.pitch.axisIndex, mapping.pitch.invert),
        roll: getRawVal(mapping.roll.axisIndex, mapping.roll.invert),
      };

      const drawGimbal = (center: { x: number; y: number }, sx: number, sy: number, label: string) => {
        // Constrain to [-1, 1]
        const nx = Math.max(-1, Math.min(1, sx));
        const ny = Math.max(-1, Math.min(1, sy));

        // Draw background square
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 2;
        ctx.strokeRect(center.x - halfSize, center.y - halfSize, gimbalSize, gimbalSize);
        
        ctx.fillStyle = '#111';
        ctx.fillRect(center.x - halfSize, center.y - halfSize, gimbalSize, gimbalSize);

        // Draw crosshair
        ctx.beginPath();
        ctx.moveTo(center.x - halfSize, center.y);
        ctx.lineTo(center.x + halfSize, center.y);
        ctx.moveTo(center.x, center.y - halfSize);
        ctx.lineTo(center.x, center.y + halfSize);
        ctx.strokeStyle = '#222';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Stick position lines
        const stickX = center.x + nx * halfSize;
        const stickY = center.y + ny * halfSize;

        ctx.beginPath();
        ctx.setLineDash([5, 5]);
        ctx.moveTo(stickX, center.y - halfSize);
        ctx.lineTo(stickX, center.y + halfSize);
        ctx.moveTo(center.x - halfSize, stickY);
        ctx.lineTo(center.x + halfSize, stickY);
        ctx.strokeStyle = 'rgba(0, 255, 136, 0.2)';
        ctx.stroke();
        ctx.setLineDash([]); 

        // Draw stick head
        ctx.beginPath();
        ctx.arc(stickX, stickY, 14, 0, Math.PI * 2);
        ctx.fillStyle = '#00ff88';
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Draw Label
        ctx.fillStyle = '#aaa';
        ctx.font = 'bold 16px Monospace';
        ctx.textAlign = 'center';
        ctx.fillText(label, center.x, center.y + halfSize + 35);
      };

      // Mode 2 Display
      drawGimbal(leftCenter, rawInputs.yaw, rawInputs.throttle, 'THROTTLE / YAW');
      drawGimbal(rightCenter, rawInputs.roll, rawInputs.pitch, 'PITCH / ROLL');

      animationFrameId = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [gamepad, mapping]);

  return (
    <div className="visualizer-wrapper">
      <canvas
        ref={canvasRef}
        width={800}
        height={450}
        style={{ width: '100%', height: 'auto', aspectRatio: '16/9' }}
      />
    </div>
  );
};

export default StickVisualizer;
