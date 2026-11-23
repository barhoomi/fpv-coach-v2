import { useState, useEffect, useCallback, useRef } from 'react';

export type GameState = 'IDLE' | 'COUNTDOWN' | 'PLAYING' | 'GAME_OVER' | 'VICTORY';

interface MazeLogicProps {
  pitchInput: number; // -1 to 1 (tilts board vertically)
  rollInput: number; // -1 to 1 (tilts board horizontally)
}

export interface Wall {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface Hole {
  x: number;
  y: number;
  radius: number;
}

export interface PathSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
}

export interface LevelData {
  name: string;
  startX: number;
  startY: number;
  exitX: number;
  exitY: number;
  walls: Wall[];
  holes: Hole[];
  safePath?: PathSegment[];
}

// Fixed square board coordinates: width=400, height=400. 
// Outer boundaries are at x = 20, 380 and y = 20, 380.
// Paths are mapped on a clean 60px cell grid.
export const LEVELS: LevelData[] = [
  {
    name: "Level 1: The Slalom Slit",
    startX: 50,
    startY: 50,
    exitX: 350,
    exitY: 350,
    walls: [
      // 3-channel slalom (vertical separators)
      { x1: 140, y1: 80, x2: 140, y2: 380 },  // Gap at top (20px to 80px)
      { x1: 260, y1: 20, x2: 260, y2: 320 },  // Gap at bottom (320px to 380px)
    ],
    holes: [
      { x: 80, y: 320, radius: 14 },
      { x: 200, y: 200, radius: 14 },
      { x: 320, y: 80, radius: 14 },
    ]
  },
  {
    name: "Level 2: Zig-Zag Slopes",
    startX: 50,
    startY: 50,
    exitX: 350,
    exitY: 350,
    walls: [
      // Horizontal barriers
      { x1: 20, y1: 140, x2: 320, y2: 140 },  // Gap on right
      { x1: 80, y1: 260, x2: 380, y2: 260 },  // Gap on left
      // Vertical obstacles blocking straight rolls
      { x1: 200, y1: 20, x2: 200, y2: 80 },
      { x1: 200, y1: 260, x2: 200, y2: 320 },
    ],
    holes: [
      { x: 350, y: 80, radius: 14 },
      { x: 50, y: 200, radius: 14 },
      { x: 200, y: 200, radius: 14 },
    ]
  },
  {
    name: "Level 3: The Spiral Gauntlet",
    startX: 50,
    startY: 50,
    exitX: 200,
    exitY: 200, // Exit portal in the center chamber
    walls: [
      // Outer Spiral Ring
      { x1: 20, y1: 80, x2: 320, y2: 80 },   // Top barrier
      { x1: 320, y1: 80, x2: 320, y2: 320 },  // Right barrier
      { x1: 80, y1: 320, x2: 320, y2: 320 },  // Bottom barrier
      { x1: 80, y1: 140, x2: 80, y2: 320 },  // Left barrier
      
      // Inner Spiral Ring
      { x1: 80, y1: 140, x2: 260, y2: 140 },  // Top inner
      { x1: 260, y1: 140, x2: 260, y2: 260 },  // Right inner
      { x1: 140, y1: 260, x2: 260, y2: 260 },  // Bottom inner
    ],
    holes: [
      { x: 200, y: 50, radius: 14 },
      { x: 350, y: 200, radius: 14 },
      { x: 200, y: 350, radius: 14 },
      { x: 50, y: 230, radius: 14 },
      { x: 200, y: 170, radius: 14 },
    ]
  },
  {
    name: "Level 4: Chicane Slalom",
    startX: 50,
    startY: 50,
    exitX: 350,
    exitY: 350,
    walls: [
      { x1: 20, y1: 110, x2: 290, y2: 110 },  // Gap on right
      { x1: 110, y1: 200, x2: 380, y2: 200 }, // Gap on left
      { x1: 20, y1: 290, x2: 290, y2: 290 }   // Gap on right
    ],
    holes: [
      // Momentum trap holes placed directly at the pivot landing zones
      { x: 320, y: 140, radius: 14 }, // Catches right-drift overshoot
      { x: 80, y: 230, radius: 14 },  // Catches left-drift overshoot
      { x: 320, y: 320, radius: 14 }, // Catches right-drift overshoot before exit
      // Mid-shelf slalom hazards
      { x: 170, y: 50, radius: 14 },
      { x: 230, y: 150, radius: 14 },
      { x: 170, y: 240, radius: 14 }
    ]
  },
  {
    name: "Level 5: Runway Brake",
    startX: 50,
    startY: 50,
    exitX: 350,
    exitY: 350,
    walls: [
      { x1: 20, y1: 140, x2: 320, y2: 140 }, // Runway 1 divider (gap right)
      { x1: 80, y1: 260, x2: 380, y2: 260 }  // Runway 2 divider (gap left)
    ],
    holes: [
      // Hazards at the end of high-speed straight runs (forces early braking)
      { x: 350, y: 80, radius: 15 },  // Blocks right end of Runway 1
      { x: 50, y: 200, radius: 15 },  // Blocks left end of Runway 2
      { x: 350, y: 300, radius: 15 }, // Blocks bottom exit approach
      // Secondary speed check hazards
      { x: 200, y: 50, radius: 14 },
      { x: 200, y: 170, radius: 14 }
    ]
  },
  {
    name: "Level 6: The High Wire",
    startX: 50,
    startY: 50,
    exitX: 350,
    exitY: 350,
    walls: [],
    holes: [],
    safePath: [
      { x1: 50, y1: 50, x2: 250, y2: 50, width: 32 },
      { x1: 250, y1: 50, x2: 250, y2: 170, width: 32 },
      { x1: 250, y1: 170, x2: 90, y2: 170, width: 32 },
      { x1: 90, y1: 170, x2: 90, y2: 290, width: 32 },
      { x1: 90, y1: 290, x2: 350, y2: 290, width: 32 },
      { x1: 350, y1: 290, x2: 350, y2: 350, width: 32 }
    ]
  }
];

export const useMazeLogic = ({ pitchInput, rollInput }: MazeLogicProps) => {
  const [currentLevelIdx, setCurrentLevelIdx] = useState(0);
  const [gameState, setGameState] = useState<GameState>('IDLE');
  const [countdownValue, setCountdownValue] = useState<number | null>(null);
  
  // Physics Constants
  const BOARD_MAX_TILT = 12 * Math.PI / 180; // 12 degrees max board tilt in radians
  const BOARD_TILT_SPEED = 7.5; // Dynamic tilt follow speed (inertia of board)
  const GRAVITY_CONSTANT = 650; // Ball rolling acceleration factor (stronger gravity feel)
  const ROLLING_FRICTION = 0.6; // Friction damping coefficient (lower friction for high momentum)
  const BALL_RADIUS = 10;
  const BALL_RESTITUTION = 0.45; // Elastic bounce ratio against walls (crisper reflection)
  const TARGET_RADIUS = 20;

  // Board Physical Tilt Angles (using Refs for animation frames)
  const boardPitchRef = useRef(0);
  const boardRollRef = useRef(0);
  
  const [boardTilt, setBoardTilt] = useState({ pitch: 0, roll: 0 });

  // Ball Physics State
  const ballRef = useRef({ x: 50, y: 50, vx: 0, vy: 0 });
  const [ballState, setBallState] = useState({ x: 50, y: 50, vx: 0, vy: 0 });

  // Stopwatch timer state
  const [elapsedTime, setElapsedTime] = useState(0);
  const elapsedTimeRef = useRef(0);

  const requestRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);

  const level = LEVELS[currentLevelIdx];

  // Outer boundary walls for 400x400 square board
  const boundaryWalls: Wall[] = [
    { x1: 20, y1: 20, x2: 380, y2: 20 },   // Top border
    { x1: 380, y1: 20, x2: 380, y2: 380 }, // Right border
    { x1: 380, y1: 380, x2: 20, y2: 380 }, // Bottom border
    { x1: 20, y1: 380, x2: 20, y2: 20 },   // Left border
  ];

  const allWalls = [...boundaryWalls, ...level.walls];

  const startGame = useCallback(() => {
    ballRef.current = {
      x: level.startX,
      y: level.startY,
      vx: 0,
      vy: 0,
    };
    setBallState({ ...ballRef.current });
    boardPitchRef.current = 0;
    boardRollRef.current = 0;
    setBoardTilt({ pitch: 0, roll: 0 });
    
    lastTimeRef.current = null;
    elapsedTimeRef.current = 0;
    setElapsedTime(0);
    setGameState('COUNTDOWN');
    setCountdownValue(2.0); // 2 seconds countdown
  }, [level]);

  const changeLevel = useCallback((index: number) => {
    if (index >= 0 && index < LEVELS.length) {
      setCurrentLevelIdx(index);
      setGameState('IDLE');
    }
  }, []);

  const update = useCallback((time: number) => {
    if (lastTimeRef.current !== null) {
      const deltaTime = Math.min(0.1, (time - lastTimeRef.current) / 1000);

      if (gameState === 'COUNTDOWN') {
        setCountdownValue((prev) => {
          if (prev === null) return null;
          const next = prev - deltaTime;
          if (next <= 0) {
            setGameState('PLAYING');
            return null;
          }
          return next;
        });
      } else if (gameState === 'PLAYING') {
        // Increment stopwatch time
        elapsedTimeRef.current += deltaTime;
        setElapsedTime(elapsedTimeRef.current);

        // 1. Board Tilt Inertia Calculations
        // Stick inputs map to target angles. PITCH is inverted so stick UP tilts board forward (rolls ball UP)
        const targetPitch = -pitchInput * BOARD_MAX_TILT;
        const targetRoll = rollInput * BOARD_MAX_TILT;
        
        boardPitchRef.current += (targetPitch - boardPitchRef.current) * BOARD_TILT_SPEED * deltaTime;
        boardRollRef.current += (targetRoll - boardRollRef.current) * BOARD_TILT_SPEED * deltaTime;
        
        setBoardTilt({ pitch: boardPitchRef.current, roll: boardRollRef.current });

        // 2. Ball Accelerations due to board gravity components and friction
        const ax = GRAVITY_CONSTANT * boardRollRef.current;
        const ay = GRAVITY_CONSTANT * boardPitchRef.current;

        ballRef.current.vx += ax * deltaTime;
        ballRef.current.vy += ay * deltaTime;

        // Apply rolling friction (exponential decay is stable and frame-rate independent)
        const frictionFactor = Math.exp(-ROLLING_FRICTION * deltaTime);
        ballRef.current.vx *= frictionFactor;
        ballRef.current.vy *= frictionFactor;

        // Update positions
        ballRef.current.x += ballRef.current.vx * deltaTime;
        ballRef.current.y += ballRef.current.vy * deltaTime;

        // 3. Wall Collisions (Circle vs Line Segment)
        allWalls.forEach(wall => {
          const abX = wall.x2 - wall.x1;
          const abY = wall.y2 - wall.y1;
          const apX = ballRef.current.x - wall.x1;
          const apY = ballRef.current.y - wall.y1;

          const abLenSq = abX * abX + abY * abY;
          let t = 0;
          if (abLenSq > 0) {
            t = Math.max(0, Math.min(1, (apX * abX + apY * abY) / abLenSq));
          }

          const closestX = wall.x1 + t * abX;
          const closestY = wall.y1 + t * abY;

          const distX = ballRef.current.x - closestX;
          const distY = ballRef.current.y - closestY;
          const distSq = distX * distX + distY * distY;

          if (distSq < BALL_RADIUS * BALL_RADIUS) {
            const dist = Math.sqrt(distSq);
            // Normal collision vector
            const nx = dist > 0 ? distX / dist : 1;
            const ny = dist > 0 ? distY / dist : 0;

            // Resolve overlap (push ball away from the line)
            ballRef.current.x = closestX + nx * BALL_RADIUS;
            ballRef.current.y = closestY + ny * BALL_RADIUS;

            // Reflect velocity along normal vector with bounce damping
            const dot = ballRef.current.vx * nx + ballRef.current.vy * ny;
            if (dot < 0) {
              ballRef.current.vx = ballRef.current.vx - (1 + BALL_RESTITUTION) * dot * nx;
              ballRef.current.vy = ballRef.current.vy - (1 + BALL_RESTITUTION) * dot * ny;
            }
          }
        });

        // 4. Trap Hole Detection
        let fellInHole = false;
        level.holes.forEach(hole => {
          const dx = ballRef.current.x - hole.x;
          const dy = ballRef.current.y - hole.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          
          // Ball center falls within the hole boundary
          if (dist < hole.radius - 2) {
            fellInHole = true;
          }
        });

        if (fellInHole) {
          setGameState('GAME_OVER');
          ballRef.current.vx = 0;
          ballRef.current.vy = 0;
        }

        // 4.5. Safe Path Detection (Steady-Hand Wire Mode)
        if (level.safePath && level.safePath.length > 0) {
          let isInsideSafePath = false;
          level.safePath.forEach(seg => {
            const abX = seg.x2 - seg.x1;
            const abY = seg.y2 - seg.y1;
            const apX = ballRef.current.x - seg.x1;
            const apY = ballRef.current.y - seg.y1;
            
            const abLenSq = abX * abX + abY * abY;
            let t = 0;
            if (abLenSq > 0) {
              t = Math.max(0, Math.min(1, (apX * abX + apY * abY) / abLenSq));
            }
            
            const closestX = seg.x1 + t * abX;
            const closestY = seg.y1 + t * abY;
            
            const distX = ballRef.current.x - closestX;
            const distY = ballRef.current.y - closestY;
            const distSq = distX * distX + distY * distY;
            
            const maxAllowedDist = seg.width / 2;
            if (distSq <= maxAllowedDist * maxAllowedDist) {
              isInsideSafePath = true;
            }
          });

          if (!isInsideSafePath) {
            setGameState('GAME_OVER');
            ballRef.current.vx = 0;
            ballRef.current.vy = 0;
          }
        }

        // 5. Target Exit Trigger Detection
        const exitDx = ballRef.current.x - level.exitX;
        const exitDy = ballRef.current.y - level.exitY;
        const exitDist = Math.sqrt(exitDx * exitDx + exitDy * exitDy);
        
        if (exitDist < TARGET_RADIUS - 3) {
          setGameState('VICTORY');
          ballRef.current.vx = 0;
          ballRef.current.vy = 0;
        }

        setBallState({ ...ballRef.current });
      }
    } else {
      lastTimeRef.current = time;
    }
    lastTimeRef.current = time;
    requestRef.current = requestAnimationFrame(update);
  }, [gameState, pitchInput, rollInput, allWalls, level]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(update);
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [update]);

  // Expose current level parameters directly
  useEffect(() => {
    // Sync coordinates when swapping active levels
    ballRef.current = {
      x: level.startX,
      y: level.startY,
      vx: 0,
      vy: 0
    };
    setBallState({ ...ballRef.current });
    boardPitchRef.current = 0;
    boardRollRef.current = 0;
    setBoardTilt({ pitch: 0, roll: 0 });
    elapsedTimeRef.current = 0;
    setElapsedTime(0);
  }, [currentLevelIdx, level]);

  return {
    gameState,
    countdownValue,
    currentLevelIdx,
    level,
    boardTilt,
    ballState,
    startGame,
    changeLevel,
    elapsedTime,
  };
};
