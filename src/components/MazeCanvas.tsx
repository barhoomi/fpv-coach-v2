import { useRef, useEffect } from 'react';
import type { LevelData } from '../hooks/useMazeLogic';

interface MazeCanvasProps {
  boardTilt: { pitch: number; roll: number };
  ballState: { x: number; y: number; vx: number; vy: number };
  level: LevelData;
  gameState: string;
  countdownValue: number | null;
}

const MazeCanvas = ({
  boardTilt,
  ballState,
  level,
  gameState,
  countdownValue,
}: MazeCanvasProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = 400;
    const height = 400;

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // --- DRAW OUTER WOODEN CABINET FRAME ---
    ctx.fillStyle = '#3d2210'; // Deep mahogany/teak frame cabinet
    ctx.fillRect(0, 0, width, height);

    // Draw wood frame bevel highlight
    ctx.strokeStyle = '#271408';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, width - 10, height - 10);
    
    // Draw thin inner brass frame divider
    ctx.strokeStyle = '#ca8a04';
    ctx.lineWidth = 2;
    ctx.strokeRect(12, 12, width - 24, height - 24);

    // --- DRAW THE BOARD (WARM BIRCH PLYWOOD SURFACE OR FLOATING TRACKS) ---
    if (level.safePath && level.safePath.length > 0) {
      // Draw dark void background
      ctx.fillStyle = '#1c0f08'; // Dark mahogany void
      ctx.fillRect(16, 16, width - 32, height - 32);

      // Draw the floating tracks (rounded wood tracks)
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // 1. Draw outer track dark outline
      level.safePath.forEach(seg => {
        ctx.strokeStyle = '#271408'; // Mahogany border highlight
        ctx.lineWidth = seg.width + 4;
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();
      });

      // 2. Draw main wooden track
      level.safePath.forEach(seg => {
        ctx.strokeStyle = '#f3d2a2'; // Birch wood track
        ctx.lineWidth = seg.width;
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();
      });

      // 3. Draw subtle center guideline
      level.safePath.forEach(seg => {
        ctx.strokeStyle = 'rgba(139, 92, 26, 0.12)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();
      });
    } else {
      // Light warm birch board background (highest contrast!)
      ctx.fillStyle = '#f3d2a2'; 
      ctx.fillRect(16, 16, width - 32, height - 32);

      // Draw wood grain grid lines (soft brown)
      ctx.strokeStyle = 'rgba(139, 92, 26, 0.09)';
      ctx.lineWidth = 1;
      for (let x = 40; x < width - 20; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 20);
        ctx.lineTo(x, height - 20);
        ctx.stroke();
      }
      for (let y = 40; y < height - 20; y += 40) {
        ctx.beginPath();
        ctx.moveTo(20, y);
        ctx.lineTo(width - 20, y);
        ctx.stroke();
      }
    }

    // --- DRAW TRAP HOLES (FLAT JET BLACK, RED RIM CONTRAST) ---
    level.holes.forEach(hole => {
      ctx.fillStyle = '#000000'; // Flat black fill
      ctx.beginPath();
      ctx.arc(hole.x, hole.y, hole.radius, 0, Math.PI * 2);
      ctx.fill();
      
      // Sharp neon red rim for high contrast
      ctx.strokeStyle = '#e11d48';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(hole.x, hole.y, hole.radius, 0, Math.PI * 2);
      ctx.stroke();
    });

    // --- DRAW TARGET EXIT PORTAL ---
    const exitTime = performance.now() / 250;
    ctx.save();
    ctx.translate(level.exitX, level.exitY);
    ctx.rotate(exitTime);

    // Glowing golden target circle
    ctx.strokeStyle = '#ca8a04';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.stroke();

    // Secondary dashed golden ring
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Glowing core exit hole
    const coreGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, 8);
    coreGrad.addColorStop(0, '#ffffff');
    coreGrad.addColorStop(0.4, '#fef08a');
    coreGrad.addColorStop(1, '#854d0e');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // --- DRAW START AREA MARKER ---
    ctx.strokeStyle = 'rgba(21, 128, 61, 0.4)';
    ctx.lineWidth = 2;
    ctx.strokeRect(level.startX - 18, level.startY - 18, 36, 36);
    ctx.fillStyle = 'rgba(21, 128, 61, 0.05)';
    ctx.fillRect(level.startX - 18, level.startY - 18, 36, 36);
    ctx.fillStyle = '#15803d'; // Green starting text
    ctx.font = 'bold 9px Monospace';
    ctx.textAlign = 'center';
    ctx.fillText("START", level.startX, level.startY - 22);

    // --- DRAW WALLS & RAILS WITH SUBTLE STATIC DEPTH SHADOWS ---
    // 1. Outer wooden border rail shadow
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.15)';
    ctx.lineWidth = 8;
    ctx.strokeRect(22, 22, width - 40, height - 40);

    // Outer wooden border rail
    ctx.strokeStyle = '#45220a'; // Dark wood border
    ctx.lineWidth = 8;
    ctx.strokeRect(20, 20, width - 40, height - 40);

    // Inner rail divider edge (flat detail)
    ctx.strokeStyle = '#271408';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(24, 24, width - 48, height - 48);

    // 2. Inner walls shadows (static offset)
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.15)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'square';
    level.walls.forEach(wall => {
      ctx.beginPath();
      ctx.moveTo(wall.x1 + 2, wall.y1 + 2);
      ctx.lineTo(wall.x2 + 2, wall.y2 + 2);
      ctx.stroke();
    });

    // Draw solid wood walls (dark brown wood strips)
    ctx.strokeStyle = '#543216'; // Mahogany wood walls
    ctx.lineWidth = 6;
    ctx.lineCap = 'square';
    level.walls.forEach(wall => {
      ctx.beginPath();
      ctx.moveTo(wall.x1, wall.y1);
      ctx.lineTo(wall.x2, wall.y2);
      ctx.stroke();
    });

    // Draw dark wood border line on walls (flat detail)
    ctx.strokeStyle = '#271408'; // Dark mahogany edge
    ctx.lineWidth = 1;
    level.walls.forEach(wall => {
      ctx.beginPath();
      ctx.moveTo(wall.x1, wall.y1);
      ctx.lineTo(wall.x2, wall.y2);
      ctx.stroke();
    });

    // --- DRAW CHROME BALL WITH FLAT SPECULAR DETAIL & STATIC SHADOW ---
    // Ball shadow (static 2px offset)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
    ctx.beginPath();
    ctx.arc(ballState.x + 2, ballState.y + 2, 10, 0, Math.PI * 2);
    ctx.fill();

    // Chrome steel ball radial gradient
    const highlightX = ballState.x - 3;
    const highlightY = ballState.y - 3;
    
    const ballGrad = ctx.createRadialGradient(
      highlightX, highlightY, 1,
      ballState.x, ballState.y, 10
    );
    ballGrad.addColorStop(0, '#ffffff'); // Specular highlight reflection
    ballGrad.addColorStop(0.3, '#cbd5e1'); // Silver metal
    ballGrad.addColorStop(1.0, '#475569'); // Shaded steel

    ctx.fillStyle = ballGrad;
    ctx.beginPath();
    ctx.arc(ballState.x, ballState.y, 10, 0, Math.PI * 2);
    ctx.fill();

    // Fine dark outline on ball
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ballState.x, ballState.y, 10, 0, Math.PI * 2);
    ctx.stroke();

    // --- DRAW HUD COUNTDOWN OVERLAYS ---
    if (gameState === 'COUNTDOWN' && countdownValue !== null) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)'; // Semi-transparent overlay
      ctx.fillRect(0, 0, width, height);
      ctx.save();
      ctx.translate(width / 2, height / 2);
      const isReady = countdownValue > 1.0;
      const text = isReady ? "READY?" : "TILT!";
      const phaseProgress = isReady ? (countdownValue - 1.0) : countdownValue;
      const scale = 1 + (1 - phaseProgress) * 0.25;
      ctx.scale(scale, scale);
      
      ctx.font = 'bold 80px Monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      
      // Golden countdown (flat style, no shadow blur)
      ctx.fillStyle = '#eab308';
      ctx.fillText(text, 0, 0);
      ctx.restore();
    }

  }, [boardTilt, ballState, level, gameState, countdownValue]);

  // Visual tilt multipliers for 3D perspective rotation (subtle 0.45x scale, X-axis inverted)
  const tiltX = -boardTilt.pitch * 0.45;
  const tiltY = boardTilt.roll * 0.45;

  return (
    <div style={{ 
      display: 'flex', 
      justifyContent: 'center', 
      alignItems: 'center', 
      width: '100%', 
      padding: '20px 0',
      perspective: '1000px', // Establishes 3D perspective field
    }}>
      <canvas
        ref={canvasRef}
        width={400}
        height={400}
        style={{
          display: 'block',
          borderRadius: '16px',
          width: '400px',
          height: '400px',
          // Rotates around X axis (pitch) and Y axis (roll) in true 3D
          transform: `rotateX(${tiltX}rad) rotateY(${tiltY}rad)`,
          transformStyle: 'preserve-3d',
          // Sleek container shadow that tilts dynamically with the element
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
        }}
      />
    </div>
  );
};

export default MazeCanvas;
