import { useRef, useEffect, useState } from 'react';

interface VectorCanvasProps {
  yPos: number;
  droneX: number;
  cameraX: number;
  droneAngle: number;
  pipes: Array<{ 
    worldX: number; 
    topHeight: number; 
    passed: boolean; 
    gapSize: number;
    type: 'PIPE' | 'KEYHOLE' | 'WIND_TUNNEL';
    keyholeAngle?: number;
    length?: number;
  }>;
  score: number;
  gameState: string;
  countdownValue: number | null;
  throttleInput: number;
  pitchInput: number;
}

const VectorCanvas = ({ 
  yPos, 
  droneX,
  cameraX,
  droneAngle,
  pipes, 
  score, 
  gameState, 
  countdownValue,
  throttleInput,
  pitchInput
}: VectorCanvasProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 500 });
  
  useEffect(() => {
    const handleResize = () => {
      if (containerRef.current) {
        setDimensions({
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight,
        });
      }
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height } = dimensions;
    const GAP_SIZE = 140;
    const PIPE_WIDTH = 60;

    // --- DRAW BACKGROUND ---
    ctx.fillStyle = '#70c5ce'; // Classic sky blue
    ctx.fillRect(0, 0, width, height);

    // Draw parallax clouds in background
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    // Cloud 1
    const cloud1X = (width - (cameraX * 0.15) % (width + 200)) - 100;
    ctx.beginPath();
    ctx.arc(cloud1X, 100, 40, 0, Math.PI * 2);
    ctx.arc(cloud1X + 40, 90, 50, 0, Math.PI * 2);
    ctx.arc(cloud1X + 90, 100, 40, 0, Math.PI * 2);
    ctx.fill();

    // Cloud 2
    const cloud2X = (width - (cameraX * 0.08) % (width + 300)) - 150;
    ctx.beginPath();
    ctx.arc(cloud2X, 220, 30, 0, Math.PI * 2);
    ctx.arc(cloud2X + 30, 210, 40, 0, Math.PI * 2);
    ctx.arc(cloud2X + 60, 220, 30, 0, Math.PI * 2);
    ctx.fill();

    // Flat Ground
    ctx.fillStyle = '#ded895';
    ctx.fillRect(0, height - 20, width, 20);

    // --- DRAW PIPES & OBSTACLES ---
    pipes.forEach(pipe => {
        const pipeX = pipe.worldX - cameraX;
        const length = pipe.length || PIPE_WIDTH;
        if (pipeX < -length || pipeX > width + 100) return; // Cull offscreen

        const gap = pipe.gapSize ?? GAP_SIZE;

        if (pipe.type === 'KEYHOLE') {
          // Draw slate grey barrier wall with tilted neon yellow slot
          ctx.fillStyle = '#475569'; // Slate wall
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 3;
          
          const gapCenter = pipe.topHeight + gap / 2;
          const halfGap = gap / 2;
          
          // Top solid barrier
          ctx.fillRect(pipeX, 0, PIPE_WIDTH, gapCenter - halfGap);
          ctx.strokeRect(pipeX, -5, PIPE_WIDTH, gapCenter - halfGap + 5);
          
          // Bottom solid barrier
          ctx.fillRect(pipeX, gapCenter + halfGap, PIPE_WIDTH, height - (gapCenter + halfGap));
          ctx.strokeRect(pipeX, gapCenter + halfGap, PIPE_WIDTH, height - (gapCenter + halfGap) + 5);
          
          // Draw the sloped neon guide rails inside the keyhole
          ctx.save();
          ctx.translate(pipeX + PIPE_WIDTH / 2, gapCenter);
          ctx.rotate(pipe.keyholeAngle ?? 0);
          
          ctx.strokeStyle = '#eab308'; // Glowing yellow/gold
          ctx.lineWidth = 6;
          
          ctx.beginPath();
          ctx.moveTo(-25, -halfGap);
          ctx.lineTo(25, -halfGap);
          ctx.moveTo(-25, halfGap);
          ctx.lineTo(25, halfGap);
          ctx.stroke();
          
          ctx.restore();
        } else if (pipe.type === 'WIND_TUNNEL') {
          // Draw headwind tunnel zone
          ctx.save();
          // Shaded light neon cyan background overlay
          ctx.fillStyle = 'rgba(14, 165, 233, 0.07)';
          ctx.fillRect(pipeX, pipe.topHeight, length, gap);
          
          // Dotted boundaries
          ctx.strokeStyle = '#0ea5e9'; // Cyan
          ctx.lineWidth = 3;
          ctx.setLineDash([8, 8]);
          ctx.strokeRect(pipeX, pipe.topHeight, length, gap);
          ctx.setLineDash([]);
          
          // Moving wind vectors (streaks flowing leftwards)
          ctx.strokeStyle = 'rgba(14, 165, 233, 0.35)';
          ctx.lineWidth = 2;
          const windTime = performance.now() / 2;
          for (let row = 0; row < 4; row++) {
            const yOffset = pipe.topHeight + 35 + row * ((gap - 70) / 3);
            const xOffset = pipeX + ((windTime + row * 120) % length);
            ctx.beginPath();
            ctx.moveTo(xOffset, yOffset);
            ctx.lineTo(xOffset - 40, yOffset);
            ctx.stroke();
            
            // Draw a tiny arrow head pointing left
            ctx.beginPath();
            ctx.moveTo(xOffset - 40, yOffset);
            ctx.lineTo(xOffset - 34, yOffset - 4);
            ctx.moveTo(xOffset - 40, yOffset);
            ctx.lineTo(xOffset - 34, yOffset + 4);
            ctx.stroke();
          }
          ctx.restore();
        } else {
          // Standard PIPE gate drawing
          ctx.fillStyle = '#73bf2e'; // Main green
          ctx.strokeStyle = '#543847'; // Dark outline
          ctx.lineWidth = 3;

          // Top Pipe
          ctx.fillRect(pipeX, 0, PIPE_WIDTH, pipe.topHeight);
          ctx.strokeRect(pipeX, -5, PIPE_WIDTH, pipe.topHeight + 5);

          // Bottom Pipe
          ctx.fillRect(pipeX, pipe.topHeight + gap, PIPE_WIDTH, height - (pipe.topHeight + gap));
          ctx.strokeRect(pipeX, pipe.topHeight + gap, PIPE_WIDTH, height - (pipe.topHeight + gap) + 5);
          
          // Pipe Lips
          const lipHeight = 25;
          const lipWidth = 10;
          
          // Top lip
          ctx.fillRect(pipeX - lipWidth/2, pipe.topHeight - lipHeight, PIPE_WIDTH + lipWidth, lipHeight);
          ctx.strokeRect(pipeX - lipWidth/2, pipe.topHeight - lipHeight, PIPE_WIDTH + lipWidth, lipHeight);
          
          // Bottom lip
          ctx.fillRect(pipeX - lipWidth/2, pipe.topHeight + gap, PIPE_WIDTH + lipWidth, lipHeight);
          ctx.strokeRect(pipeX - lipWidth/2, pipe.topHeight + gap, PIPE_WIDTH + lipWidth, lipHeight);
        }
    });

    // --- DRAW THRUST PLUME ---
    if (gameState === 'PLAYING' && throttleInput > 0.02) {
      ctx.save();
      ctx.translate(droneX, yPos);
      ctx.rotate(droneAngle);
      
      // Plume size proportional to throttle
      const plumeHeight = throttleInput * 45 * (0.8 + Math.random() * 0.4);
      
      ctx.beginPath();
      ctx.moveTo(-12, 3);
      ctx.lineTo(0, 3 + plumeHeight);
      ctx.lineTo(12, 3);
      ctx.closePath();
      
      const flameGrad = ctx.createLinearGradient(0, 3, 0, 3 + plumeHeight);
      flameGrad.addColorStop(0, 'rgba(0, 240, 255, 0.95)'); // Cyan/Electric Blue center
      flameGrad.addColorStop(0.3, 'rgba(0, 120, 255, 0.6)');
      flameGrad.addColorStop(1, 'rgba(0, 0, 255, 0)');
      
      ctx.fillStyle = flameGrad;
      ctx.fill();
      ctx.restore();
    }

    // --- DRAW DRONE (FLAT SIDE VIEW) ---
    ctx.save();
    ctx.translate(droneX, yPos);
    ctx.rotate(droneAngle);

    // Drone Body (Grey/Black minimalist)
    ctx.fillStyle = '#334155'; // Dark grey body
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2;
    
    // Main Chassis
    ctx.beginPath();
    ctx.rect(-22, -4, 44, 10);
    ctx.fill();
    ctx.stroke();
    
    // Simple Canopy
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.rect(-10, -10, 16, 6);
    ctx.fill();
    ctx.stroke();

    // Propeller Arms
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-15, 0); ctx.lineTo(-25, -6); // Rear
    ctx.moveTo(15, 0); ctx.lineTo(25, -6);   // Front
    ctx.stroke();

    // Propellers (Flat lines)
    const time = performance.now() / (15 - throttleInput * 10); // Propeller speed up with throttle
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;

    const drawProp = (x: number, y: number) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.beginPath();
        const propWidth = Math.cos(time) * 16;
        ctx.moveTo(-propWidth, 0);
        ctx.lineTo(propWidth, 0);
        ctx.stroke();
        ctx.restore();
    };

    drawProp(-25, -6);
    drawProp(25, -6);

    ctx.restore();

    // --- DRAW HUD ---
    if (gameState === 'PLAYING') {
      // Score
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 64px Monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillText(score.toString(), width / 2 + 4, 84);
      ctx.fillStyle = '#fff';
      ctx.fillText(score.toString(), width / 2, 80);

      // HUD Bars (Throttle on right, Pitch angle indicator on left)
      const barH = 150;
      const barW = 12;
      
      // Throttle Bar (Right side)
      const barRX = width - 40;
      const barRY = (height - barH) / 2;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
      ctx.fillRect(barRX, barRY, barW, barH);
      const tHeight = barH * throttleInput;
      ctx.fillStyle = '#00ff88'; // Green throttle
      ctx.fillRect(barRX, barRY + barH - tHeight, barW, tHeight);
      
      // Pitch Bar (Left side)
      const barLX = 40;
      const barLY = (height - barH) / 2;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
      ctx.fillRect(barLX, barLY, barW, barH);
      // Map pitchInput [-1, 1] to height
      const pHeight = barH * ((pitchInput + 1) / 2);
      ctx.fillStyle = '#00bcff'; // Blue pitch indicator
      ctx.fillRect(barLX, barLY + barH - pHeight - 4, barW, 8);
      
      // Draw quick label texts
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.font = 'bold 12px Monospace';
      ctx.textAlign = 'center';
      ctx.fillText("THR", barRX + 6, barRY - 10);
      ctx.fillText("PIT", barLX + 6, barLY - 10);
    }

    // --- DRAW COUNTDOWN ---
    if (gameState === 'COUNTDOWN' && countdownValue !== null) {
      const isReady = countdownValue > 1.0;
      const text = isReady ? "VECTOR FLIGHT!" : "GO!";
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.fillRect(0, 0, width, height);
      ctx.save();
      ctx.translate(width / 2, height / 2);
      const phaseProgress = isReady ? (countdownValue - 1.0) : countdownValue;
      const scale = 1 + (1 - phaseProgress) * 0.2;
      ctx.scale(scale, scale);
      ctx.font = 'bold 80px Monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff';
      ctx.fillText(text, 0, 0);
      ctx.restore();
    }

  }, [yPos, droneX, cameraX, droneAngle, pipes, score, gameState, countdownValue, throttleInput, pitchInput, dimensions]);

  return (
    <div ref={containerRef} style={{ width: '100%', height: '100%' }}>
      <canvas 
        ref={canvasRef} 
        width={dimensions.width} 
        height={dimensions.height} 
        style={{ display: 'block' }}
      />
    </div>
  );
};

export default VectorCanvas;
