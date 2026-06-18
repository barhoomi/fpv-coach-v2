import { useRef, useEffect } from 'react';
import type { TelemetryPoint, ScoreMarker } from '../hooks/useSeesawLogic';

interface PerformanceGraphProps {
  telemetry: TelemetryPoint[];
  markers: ScoreMarker[];
  duration: number;
}

const PerformanceGraph = ({ telemetry, markers, duration }: PerformanceGraphProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height } = canvas;
    ctx.clearRect(0, 0, width, height);

    const padding = 40;
    const graphWidth = width - padding * 2;
    const graphHeight = height - padding * 2;

    // Draw background
    ctx.fillStyle = '#111';
    ctx.fillRect(padding, padding, graphWidth, graphHeight);

    // Draw Axes
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padding, height / 2); // X-axis (0 degrees)
    ctx.lineTo(width - padding, height / 2);
    ctx.stroke();

    // Y-axis labels
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px Arial';
    ctx.textAlign = 'right';
    ctx.fillText('90°', padding - 10, padding + 5);
    ctx.fillText('-90°', padding - 10, height - padding + 5);
    ctx.fillText('0°', padding - 10, height / 2 + 6);

    if (telemetry.length === 0) return;

    // Helper to map time/angle to pixel coordinates
    const getX = (time: number) => padding + (time / (duration || 1)) * graphWidth;
    const getY = (angle: number) => {
      const safeAngle = isNaN(angle) ? 0 : angle;
      return height / 2 - (safeAngle / 90) * (graphHeight / 2);
    };

    // Draw Angle Line
    const validTelemetry = telemetry.filter(t => !isNaN(t.time) && !isNaN(t.angle));
    if (validTelemetry.length === 0) return;

    ctx.strokeStyle = '#00ff88';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(getX(validTelemetry[0].time), getY(validTelemetry[0].angle));

    for (let i = 1; i < validTelemetry.length; i++) {
      ctx.lineTo(getX(validTelemetry[i].time), getY(validTelemetry[i].angle));
    }
    ctx.stroke();

    // Draw Score Markers
    markers.filter(m => !isNaN(m.time)).forEach((m) => {
      const x = getX(m.time);
      const y = height / 2; // Fixed on x-axis as requested

      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fillStyle = m.points === 3 ? '#00ff88' : m.points === 2 ? '#059669' : '#065f46';
      ctx.fill();
      
      // Vertical line through marker
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.beginPath();
      ctx.moveTo(x, padding);
      ctx.lineTo(x, height - padding);
      ctx.stroke();
    });

  }, [telemetry, markers, duration]);

  return (
    <div className="graph-wrapper">
      <h4>Performance Graph (Angle vs Time)</h4>
      <canvas 
        ref={canvasRef} 
        width={1000} 
        height={400} 
        style={{ width: '100%', background: '#000', borderRadius: '8px' }}
      />
    </div>
  );
};

export default PerformanceGraph;
