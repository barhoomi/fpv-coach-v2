import { useRef, useEffect } from 'react';
import type { Rates } from '../utils/mapping';
import { applyRates } from '../utils/mapping';

interface RateCurveProps {
  rates: Rates;
  label: string;
  color?: string;
}

const RateCurve = ({ rates, label, color = '#00ff88' }: RateCurveProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height } = canvas;
    ctx.clearRect(0, 0, width, height);

    const padding = 30;
    const graphWidth = width - padding * 2;
    const graphHeight = height - padding * 2;

    // Background
    ctx.fillStyle = '#111';
    ctx.fillRect(padding, padding, graphWidth, graphHeight);

    // Grid
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 1;
    ctx.beginPath();
    // Horizontal center
    ctx.moveTo(padding, padding + graphHeight / 2);
    ctx.lineTo(padding + graphWidth, padding + graphHeight / 2);
    // Vertical center
    ctx.moveTo(padding + graphWidth / 2, padding);
    ctx.lineTo(padding + graphWidth / 2, padding + graphHeight);
    ctx.stroke();

    // Labels
    ctx.fillStyle = '#666';
    ctx.font = '10px Monospace';
    ctx.fillText(label, padding, padding - 10);

    // Draw Curve
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();

    // Map -1 to 1 input to graph coordinates
    const getX = (input: number) => padding + ((input + 1) / 2) * graphWidth;
    
    // We normalize the output to the graph height. 
    // Max BF rate can be high, so we scale it.
    // Let's assume max displayed is 2000 deg/s
    const maxDisplayed = 1500;
    const getY = (rateMultiplier: number) => {
      // applyRates returns a multiplier of the base 200 multiplier
      const degs = rateMultiplier * 200; 
      const normalized = degs / maxDisplayed;
      return (padding + graphHeight / 2) - (normalized * (graphHeight / 2));
    };

    for (let i = -100; i <= 100; i++) {
      const input = i / 100;
      const output = applyRates(input, rates);
      const x = getX(input);
      const y = getY(output);

      if (i === -100) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

  }, [rates, label, color]);

  return (
    <canvas 
      ref={canvasRef} 
      width={250} 
      height={150} 
      style={{ background: '#000', borderRadius: '4px', border: '1px solid #333' }}
    />
  );
};

export default RateCurve;
