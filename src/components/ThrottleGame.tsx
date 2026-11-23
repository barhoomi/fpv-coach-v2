import type { GamepadState } from '../hooks/useGamepad';
import type { ControllerMapping } from '../utils/mapping';
import { getNormalizedInput } from '../utils/mapping';
import { useThrottleLogic } from '../hooks/useThrottleLogic';
import ThrottleCanvas from './ThrottleCanvas';
import { useEffect, useState, useRef } from 'react';

interface ThrottleGameProps {
  gamepad: GamepadState;
  mapping: ControllerMapping;
}

export interface ThrottleSession {
    score: number;
    timestamp: number;
}

const ThrottleGame = ({ gamepad, mapping }: ThrottleGameProps) => {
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
    pipes,
    countdownValue,
    startGame,
  } = useThrottleLogic({
    throttleInput: input.throttle,
    screenWidth: dimensions.width,
    screenHeight: dimensions.height,
  });

  const [history, setHistory] = useState<ThrottleSession[]>(() => {
    const saved = localStorage.getItem('throttle_history');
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
            localStorage.setItem('throttle_history', JSON.stringify(next));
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
      <ThrottleCanvas 
        yPos={yPos}
        pipes={pipes}
        score={score}
        gameState={gameState}
        countdownValue={countdownValue}
        throttleInput={input.throttle}
      />
      
      {gameState === 'IDLE' && (
        <div className="game-overlay">
          <h2>Throttle Bird Challenge</h2>
          <p>Control your altitude with the <strong>THROTTLE</strong> stick.</p>
          <p>Don't hit the pipes or the ground!</p>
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

export default ThrottleGame;
