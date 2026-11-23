import type { GamepadState } from '../hooks/useGamepad';
import type { ControllerMapping } from '../utils/mapping';
import { getNormalizedInput } from '../utils/mapping';
import { useVectorLogic } from '../hooks/useVectorLogic';
import VectorCanvas from './VectorCanvas';
import { useEffect, useState, useRef } from 'react';

interface VectorGameProps {
  gamepad: GamepadState;
  mapping: ControllerMapping;
}

export interface VectorSession {
    score: number;
    timestamp: number;
}

const VectorGame = ({ gamepad, mapping }: VectorGameProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 500 });
  const input = getNormalizedInput(gamepad.axes, mapping);

  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        setDimensions({
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight,
        });
      }
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  const { 
    gameState, 
    score, 
    yPos,
    droneX,
    cameraX,
    pipes,
    countdownValue,
    droneAngle,
    startGame,
  } = useVectorLogic({
    throttleInput: input.throttle,
    pitchInput: input.pitch,
    screenWidth: dimensions.width,
    screenHeight: dimensions.height,
  });

  const [history, setHistory] = useState<VectorSession[]>(() => {
    const saved = localStorage.getItem('vector_history');
    return saved ? JSON.parse(saved) : [];
  });

  const hasRecordedRef = useRef(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'r') {
        startGame();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [startGame]);

  useEffect(() => {
    if (gameState === 'PLAYING') {
      hasRecordedRef.current = false;
    }
    if (gameState === 'GAME_OVER' && !hasRecordedRef.current) {
        hasRecordedRef.current = true;
        const session = { score, timestamp: Date.now() };
        setHistory(prev => {
            const next = [...prev, session].slice(-20);
            localStorage.setItem('vector_history', JSON.stringify(next));
            return next;
        });
    }
  }, [gameState, score]);

  if (!gamepad.connected) {
    return (
      <div className="canvas-container">
        <div className="game-overlay">
          <h2>Controller Disconnected</h2>
          <p>Please reconnect your FPV controller to play.</p>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="canvas-container game-view">
      <VectorCanvas 
        yPos={yPos}
        droneX={droneX}
        cameraX={cameraX}
        droneAngle={droneAngle}
        pipes={pipes}
        score={score}
        gameState={gameState}
        countdownValue={countdownValue}
        throttleInput={input.throttle}
        pitchInput={input.pitch}
      />
      
      {gameState === 'IDLE' && (
        <div className="game-overlay">
          <h2>Vector Thrust Challenge</h2>
          <p>Control altitude and speed by tilting your drone!</p>
          <p>Use <strong>PITCH</strong> to tilt and <strong>THROTTLE</strong> to apply vector thrust.</p>
          <p style={{ fontSize: '0.8rem', color: '#00eeff' }}>Note: Pitching forward pushes you forward, but reduces upward lift. Add throttle to keep your height!</p>
          <button className="start-btn" onClick={startGame}>START FLIGHT</button>
        </div>
      )}

      {gameState === 'GAME_OVER' && (
        <div className="game-overlay over">
            <h2>CRASHED!</h2>
            <div className="final-score">SCORE: {score}</div>
            <div className="stats-tabs">
                <button className="start-btn" onClick={startGame}>RESTART (R)</button>
            </div>
            
            <div className="history-scroll-list" style={{ marginTop: '2rem', width: '100%', maxWidth: '400px' }}>
                {history.slice().reverse().map((s, i) => (
                    <div key={i} className="history-row" style={{ padding: '0.75rem 1rem' }}>
                        <div className="row-main">
                            <span className="game-num">FLIGHT {history.length - i}</span>
                            <span className="game-points">{s.score}</span>
                        </div>
                    </div>
                ))}
            </div>
        </div>
      )}
    </div>
  );
};

export default VectorGame;
