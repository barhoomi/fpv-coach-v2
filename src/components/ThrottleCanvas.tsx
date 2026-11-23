import { useRef, useEffect, useState } from 'react';

interface ThrottleCanvasProps {
  yPos: number;
  pipes: Array<{ x: number; topHeight: number; passed: boolean; gapSize?: number }>;
  score: number;
  gameState: string;
  countdownValue: number | null;
  throttleInput: number;
}

const ThrottleCanvas = ({ 
  yPos, 
  pipes, 
  score, 
  gameState, 
  countdownValue,
  throttleInput
}: ThrottleCanvasProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 500 });
  const lastYRef = useRef(yPos);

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
    const BIRD_X = 100;
    
    // Calculate vertical velocity for dynamic tilt, but add a baseline forward pitch
    const dy = yPos - lastYRef.current;
    lastYRef.current = yPos;
    
    // Base forward pitch (clockwise tilt) increases with throttle input to simulate FPV flight nose-down
    const basePitch = 0.1 + throttleInput * 0.35; 
    const dynamicTilt = Math.max(-0.25, Math.min(0.25, dy * 0.04));
    const tilt = basePitch + dynamicTilt;

    // --- DRAW BACKGROUND ---
    ctx.fillStyle = '#70c5ce'; // Classic sky blue
    ctx.fillRect(0, 0, width, height);

    // Flat Ground
    ctx.fillStyle = '#ded895';
    ctx.fillRect(0, height - 20, width, 20);

    // --- DRAW PIPES ---
    pipes.forEach(pipe => {
        // Flat Pipe Colors
        ctx.fillStyle = '#73bf2e'; // Main green
        ctx.strokeStyle = '#543847'; // Dark outline
        ctx.lineWidth = 3;

        const gap = pipe.gapSize ?? GAP_SIZE;

        // Top Pipe
        ctx.fillRect(pipe.x, 0, PIPE_WIDTH, pipe.topHeight);
        ctx.strokeRect(pipe.x, -5, PIPE_WIDTH, pipe.topHeight + 5);

        // Bottom Pipe
        ctx.fillRect(pipe.x, pipe.topHeight + gap, PIPE_WIDTH, height - (pipe.topHeight + gap));
        ctx.strokeRect(pipe.x, pipe.topHeight + gap, PIPE_WIDTH, height - (pipe.topHeight + gap) + 5);
        
        // Pipe Lips
        const lipHeight = 25;
        const lipWidth = 10;
        
        // Top lip
        ctx.fillRect(pipe.x - lipWidth/2, pipe.topHeight - lipHeight, PIPE_WIDTH + lipWidth, lipHeight);
        ctx.strokeRect(pipe.x - lipWidth/2, pipe.topHeight - lipHeight, PIPE_WIDTH + lipWidth, lipHeight);
        
        // Bottom lip
        ctx.fillRect(pipe.x - lipWidth/2, pipe.topHeight + gap, PIPE_WIDTH + lipWidth, lipHeight);
        ctx.strokeRect(pipe.x - lipWidth/2, pipe.topHeight + gap, PIPE_WIDTH + lipWidth, lipHeight);
    });

    // --- DRAW DRONE (FLAT SIDE VIEW) ---
    ctx.save();
    ctx.translate(BIRD_X, yPos);
    ctx.rotate(tilt);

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
    const time = performance.now() / 15;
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
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 64px Monospace';
      ctx.textAlign = 'center';
      
      // Flat Shadow for score
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillText(score.toString(), width / 2 + 4, 84);
      ctx.fillStyle = '#fff';
      ctx.fillText(score.toString(), width / 2, 80);

      // Throttle Bar (Minimalist)
      const barH = 200;
      const barW = 12;
      const barX = width - 40;
      const barY = (height - barH) / 2;
      
      ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
      ctx.fillRect(barX, barY, barW, barH);
      
      const tHeight = barH * throttleInput;
      ctx.fillStyle = '#fff';
      ctx.fillRect(barX, barY + barH - tHeight, barW, tHeight);
    }

    // --- DRAW COUNTDOWN ---
    if (gameState === 'COUNTDOWN' && countdownValue !== null) {
      const isReady = countdownValue > 1.0;
      const text = isReady ? "READY?" : "GO!";
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.fillRect(0, 0, width, height);
      ctx.save();
      ctx.translate(width / 2, height / 2);
      const phaseProgress = isReady ? (countdownValue - 1.0) : countdownValue;
      const scale = 1 + (1 - phaseProgress) * 0.2;
      ctx.scale(scale, scale);
      ctx.font = 'bold 100px Monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff';
      ctx.fillText(text, 0, 0);
      ctx.restore();
    }

  }, [yPos, pipes, score, gameState, countdownValue, throttleInput, dimensions]);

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

export default ThrottleCanvas;
