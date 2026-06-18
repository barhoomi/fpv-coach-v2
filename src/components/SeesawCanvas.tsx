import { useRef, useEffect, useState } from 'react';

interface SeesawCanvasProps {
  angle: number;
  offset: number;
  timeLeft: number;
  totalDuration: number;
  holdTime: number;
  holdRequired: number;
  score: number;
  gameState: string;
  tolerance: number;
  lastPointsEarned: number | null;
  lastScoreTimestamp: number;
  combo: number;
  countdownValue: number | null;
}

const SeesawCanvas = ({ 
  angle, 
  offset,
  timeLeft, 
  totalDuration,
  holdTime, 
  holdRequired, 
  score, 
  gameState, 
  tolerance,
  lastPointsEarned,
  lastScoreTimestamp,
  combo,
  countdownValue
}: SeesawCanvasProps) => {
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
    const diagonal = Math.sqrt(width * width + height * height) * 1.5;
    const isNearCenter = Math.abs(angle) < tolerance;

    // --- DRAW WORLD ---
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.rotate((angle * Math.PI) / 180);
    ctx.fillStyle = '#1e3a8a'; 
    ctx.fillRect(-diagonal / 2, -diagonal / 2, diagonal, diagonal / 2);
    
    // Draw Bottom Half (Ground/Bottom Color) with tiered feedback
    const absAngle = Math.abs(angle);
    if (absAngle < 1) {
      ctx.fillStyle = '#10b981'; // Perfect: Vibrant Emerald (3pts)
    } else if (absAngle < 3) {
      ctx.fillStyle = '#059669'; // Good: Rich Forest (2pts)
    } else if (absAngle < tolerance) {
      ctx.fillStyle = '#065f46'; // Ok: Subtle Dark Green (1pt)
    } else {
      ctx.fillStyle = '#451a03'; // Outside: Brown (0pts)
    }
    ctx.fillRect(-diagonal / 2, 0, diagonal, diagonal / 2);
    
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-diagonal / 2, 0);
    ctx.lineTo(diagonal / 2, 0);
    ctx.stroke();
    ctx.restore();

    // --- DRAW TARGET BRACKETS & GUIDELINES ---
    ctx.save();
    ctx.translate(width / 2, height / 2);
    
    // Draw scoring zone guidelines (Fixed reference)
    const drawZoneLine = (lineAngle: number, color: string, alpha: number, width: number) => {
      ctx.save();
      ctx.rotate((lineAngle * Math.PI) / 180);
      ctx.strokeStyle = color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = width;
      ctx.setLineDash([10, 20]);
      ctx.beginPath();
      ctx.moveTo(-diagonal / 2, 0);
      ctx.lineTo(diagonal / 2, 0);
      ctx.stroke();
      ctx.restore();
    };

    // Tolerance (Ok) Zone
    drawZoneLine(tolerance, 'rgba(255, 255, 255, 0.4)', 0.3, 1);
    drawZoneLine(-tolerance, 'rgba(255, 255, 255, 0.4)', 0.3, 1);
    
    // Good Zone
    drawZoneLine(3, 'rgba(255, 255, 255, 0.6)', 0.4, 1);
    drawZoneLine(-3, 'rgba(255, 255, 255, 0.6)', 0.4, 1);
    
    // Perfect Zone
    drawZoneLine(1, 'rgba(255, 255, 255, 0.8)', 0.5, 1);
    drawZoneLine(-1, 'rgba(255, 255, 255, 0.8)', 0.5, 1);

    // Target (0) reference line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.setLineDash([5, 15]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-diagonal / 2, 0);
    ctx.lineTo(diagonal / 2, 0);
    ctx.stroke();

    const bracketSize = 60;
    ctx.strokeStyle = isNearCenter ? '#00ff88' : 'rgba(0, 255, 136, 0.5)';
    ctx.lineWidth = 3;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(-bracketSize, -20);
    ctx.lineTo(-bracketSize, 20);
    ctx.moveTo(bracketSize, -20);
    ctx.lineTo(bracketSize, 20);
    ctx.stroke();
    ctx.restore();

    // --- DRAW HUD ---
    if (gameState === 'PLAYING') {
      const barWidth = Math.min(width * 0.8, 400);
      const barHeight = 12;
      const barX = (width - barWidth) / 2;
      const topPadding = 20;
      
      // HUD Background
      ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
      ctx.fillRect(barX - 20, topPadding, barWidth + 40, 110);

      // 1. GAME TIMER
      ctx.fillStyle = '#333';
      ctx.fillRect(barX, topPadding + 40, barWidth, barHeight);
      ctx.fillStyle = timeLeft < 5 ? '#ff4444' : '#00ff88';
      ctx.fillRect(barX, topPadding + 40, barWidth * (timeLeft / totalDuration), barHeight);

      ctx.fillStyle = '#fff';
      ctx.font = 'bold 36px Monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${timeLeft.toFixed(1)}s`, width / 2, topPadding + 30);

      // 2. SCORE & COMBO
      ctx.font = 'bold 20px Monospace';
      const scoreText = combo > 1 ? `SCORE: ${score} (x${combo})` : `SCORE: ${score}`;
      ctx.fillText(scoreText, width / 2, topPadding + 75);
      
      // 3. HOLD TIMER
      if (holdTime > 0) {
        ctx.fillStyle = '#111';
        ctx.fillRect(barX, topPadding + 85, barWidth, 6);
        ctx.fillStyle = '#fff';
        ctx.fillRect(barX, topPadding + 85, barWidth * (holdTime / holdRequired), 6);
        
        ctx.font = 'bold 12px Monospace';
        ctx.fillText("HOLD STEADY!", width / 2, topPadding + 105);
      }
    }

    // --- DRAW SCORE POP FEEDBACK (On top of everything) ---
    const now = performance.now();
    const age = now - lastScoreTimestamp;
    if (age < 1200 && lastPointsEarned !== null) {
      const progress = age / 1200;
      const opacity = progress < 0.8 ? 1 : 1 - (progress - 0.8) / 0.2;
      const yOffset = progress * -200; // Float upwards more
      
      ctx.save();
      // Position higher up
      ctx.translate(width / 2, height / 2 - 120 + yOffset);
      ctx.globalAlpha = opacity;
      
      let text = "";
      let subText = "";
      let color = '#fff';
      let fontSize = 32;

      // Logic to determine if this was a perfect/good/ok based on points
      // Note: Points for perfect = 3 + (combo-1)
      if (lastPointsEarned >= 3) {
        const currentCombo = lastPointsEarned - 2; 
        text = currentCombo > 1 ? `PERFECT! x${currentCombo}` : "PERFECT!";
        subText = `+${lastPointsEarned}`;
        color = '#10b981'; // Green
        fontSize = 48 + Math.min(currentCombo * 2, 20); // Get bigger with combo
      } else if (lastPointsEarned === 2) {
        text = "GOOD!";
        subText = "+2";
        color = '#facc15'; // Yellow
        fontSize = 38;
      } else {
        text = "OK!";
        subText = "+1";
        color = '#ef4444'; // Red
        fontSize = 28;
      }
      
      ctx.font = `bold ${fontSize}px Monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      
      // Shadow/Stroke for readability
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.9)';
      ctx.lineWidth = 6;
      ctx.strokeText(text, 0, 0);
      ctx.fillStyle = color;
      ctx.fillText(text, 0, 0);
      
      // Draw point value below the main text
      ctx.font = `bold ${Math.max(20, fontSize * 0.6)}px Monospace`;
      ctx.strokeText(subText, 0, fontSize * 0.8);
      ctx.fillStyle = '#fff';
      ctx.fillText(subText, 0, fontSize * 0.8);

      ctx.restore();
    }

    // --- DRAW COUNTDOWN ---
    if (gameState === 'COUNTDOWN' && countdownValue !== null) {
      const isReady = countdownValue > 1.0;
      const text = isReady ? "READY?" : "GO!";
      
      // Darken background
      ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
      ctx.fillRect(0, 0, width, height);

      ctx.save();
      ctx.translate(width / 2, height / 2);
      
      // Pulse effect: Reset for each word
      const phaseProgress = isReady ? (countdownValue - 1.0) : countdownValue;
      const scale = 1 + (1 - phaseProgress) * 0.3;
      ctx.scale(scale, scale);
      
      ctx.font = 'bold 100px Monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      
      // Text Shadow
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 10;
      ctx.strokeText(text, 0, 0);
      
      ctx.fillStyle = '#fff';
      ctx.fillText(text, 0, 0);
      ctx.restore();
    }

  }, [angle, offset, timeLeft, totalDuration, holdTime, holdRequired, score, gameState, tolerance, dimensions, lastPointsEarned, lastScoreTimestamp, combo, countdownValue]);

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

export default SeesawCanvas;
