import type { GamepadState } from '../hooks/useGamepad';
import type { ControllerMapping } from '../utils/mapping';
import { getNormalizedInput } from '../utils/mapping';
import { useMazeLogic, LEVELS } from '../hooks/useMazeLogic';
import MazeCanvas from './MazeCanvas';
import { useEffect, useState, useRef } from 'react';

interface MazeGameProps {
  gamepad: GamepadState;
  mapping: ControllerMapping;
}

export interface MazeSession {
    levelName: string;
    completed: boolean;
    timestamp: number;
    time?: number;
}

const MazeGame = ({ gamepad, mapping }: MazeGameProps) => {
  const input = getNormalizedInput(gamepad.axes, mapping);

  const {
    gameState,
    countdownValue,
    currentLevelIdx,
    level,
    boardTilt,
    ballState,
    startGame,
    changeLevel,
    elapsedTime,
  } = useMazeLogic({
    pitchInput: input.pitch,
    rollInput: input.roll,
  });

  const [history, setHistory] = useState<MazeSession[]>(() => {
    const saved = localStorage.getItem('maze_history');
    return saved ? JSON.parse(saved) : [];
  });

  const hasRecordedRef = useRef(false);
  const [historyCollapsed, setHistoryCollapsed] = useState(true);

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
    
    // Log run session to history on Game Over or Victory
    if ((gameState === 'GAME_OVER' || gameState === 'VICTORY') && !hasRecordedRef.current) {
        hasRecordedRef.current = true;
        const session: MazeSession = { 
          levelName: level.name, 
          completed: gameState === 'VICTORY', 
          timestamp: Date.now(),
          time: gameState === 'VICTORY' ? elapsedTime : undefined
        };
        setHistory(prev => {
            const next = [...prev, session].slice(-15);
            localStorage.setItem('maze_history', JSON.stringify(next));
            return next;
        });
    }
  }, [gameState, level.name, elapsedTime]);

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
    <div className="canvas-container game-view" style={{ maxWidth: '800px', margin: '0 auto', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', padding: '1rem' }}>
      
      {/* Level Selection Tabs */}
      <div className="level-tabs" style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', width: '100%', justifyContent: 'center' }}>
        {LEVELS.map((lvl, index) => (
          <button
            key={index}
            className={`tab-btn ${currentLevelIdx === index ? 'active' : ''}`}
            onClick={() => changeLevel(index)}
            disabled={gameState === 'PLAYING' || gameState === 'COUNTDOWN'}
            style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}
          >
            {lvl.name.split(':')[0]}
          </button>
        ))}
      </div>

      {/* Running Stopwatch HUD */}
      <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', maxWidth: '400px', margin: '0 0 0.5rem 0', fontFamily: 'monospace', fontSize: '0.95rem', color: '#94a3b8' }}>
        <span>Level: <strong style={{ color: '#f8fafc' }}>{level.name.split(':')[0]}</strong></span>
        <span>Time: <strong style={{ color: '#10b981' }}>{elapsedTime.toFixed(2)}s</strong></span>
      </div>

      <MazeCanvas 
        boardTilt={boardTilt}
        ballState={ballState}
        level={level}
        gameState={gameState}
        countdownValue={countdownValue}
      />
      
      {gameState === 'IDLE' && (
        <div className="game-overlay">
          <h2>{level.name}</h2>
          <p>Control the board tilt using your <strong>PITCH</strong> and <strong>ROLL</strong> sticks.</p>
          <p>Roll the ball to the golden exit portal while dodging black trap holes.</p>
          <button className="start-btn" onClick={startGame}>START LABYRINTH</button>
        </div>
      )}

      {gameState === 'GAME_OVER' && (
        <div className="game-overlay over" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center', padding: '2rem' }}>
            <h2 style={{ color: '#ef4444', fontSize: '2rem', marginBottom: '0.5rem', textAlign: 'center' }}>FELL IN A TRAP HOLE!</h2>
            <p style={{ color: '#94a3b8', marginBottom: '1.5rem' }}>Better luck next flight.</p>
            <div className="stats-tabs" style={{ display: 'flex', justifyContent: 'center' }}>
                <button className="start-btn" onClick={startGame}>RETRY (R)</button>
            </div>
            
            <button 
              onClick={() => setHistoryCollapsed(!historyCollapsed)} 
              style={{ 
                background: 'none', 
                border: 'none', 
                color: '#64748b', 
                textDecoration: 'underline', 
                cursor: 'pointer', 
                fontSize: '0.85rem',
                marginTop: '1.5rem',
                transition: 'color 0.2s'
              }}
              onMouseOver={(e) => e.currentTarget.style.color = '#94a3b8'}
              onMouseOut={(e) => e.currentTarget.style.color = '#64748b'}
            >
              {historyCollapsed ? '▼ Show Session Runs' : '▲ Hide Session Runs'}
            </button>
            
            {!historyCollapsed && (
              <div className="history-scroll-list" style={{ marginTop: '1rem', width: '100%', maxWidth: '400px' }}>
                  <h4 style={{ color: '#888', marginBottom: '0.5rem', fontSize: '0.75rem', textTransform: 'uppercase' }}>Session Runs</h4>
                  {history.slice().reverse().map((s, i) => (
                      <div key={i} className="history-row" style={{ padding: '0.6rem 0.8rem' }}>
                          <div className="row-main" style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                              <span className="game-num" style={{ fontSize: '0.8rem' }}>
                                {s.levelName.split(':')[0]} {s.time !== undefined && `(${s.time.toFixed(2)}s)`}
                              </span>
                              <span className="game-points" style={{ color: s.completed ? '#10b981' : '#f43f5e', fontSize: '0.8rem', fontWeight: 'bold' }}>
                                {s.completed ? 'COMPLETED' : 'FAILED'}
                              </span>
                          </div>
                      </div>
                  ))}
              </div>
            )}
        </div>
      )}

      {gameState === 'VICTORY' && (
        <div className="game-overlay over" style={{ background: 'rgba(15, 23, 42, 0.95)', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center', padding: '2rem' }}>
            <h2 style={{ color: '#10b981', fontSize: '2.5rem', marginBottom: '0.5rem', textAlign: 'center', textTransform: 'uppercase', letterSpacing: '2px' }}>LEVEL COMPLETED!</h2>
            
            <div style={{ textAlign: 'center', marginBottom: '2rem', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <span style={{ color: '#94a3b8', fontSize: '1rem', textTransform: 'uppercase', letterSpacing: '1.5px' }}>Completion Time</span>
              <strong style={{ color: '#10b981', fontSize: '4.5rem', fontWeight: '900', fontFamily: 'monospace', margin: '0.5rem 0 0 0', lineHeight: '1' }}>
                {elapsedTime.toFixed(2)}s
              </strong>
            </div>

            <div className="stats-tabs" style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
                <button className="start-btn" onClick={startGame}>PLAY AGAIN (R)</button>
                {currentLevelIdx < LEVELS.length - 1 && (
                  <button className="start-btn" style={{ background: '#ca8a04' }} onClick={() => changeLevel(currentLevelIdx + 1)}>
                    NEXT LEVEL
                  </button>
                )}
            </div>
            
            <button 
              onClick={() => setHistoryCollapsed(!historyCollapsed)} 
              style={{ 
                background: 'none', 
                border: 'none', 
                color: '#64748b', 
                textDecoration: 'underline', 
                cursor: 'pointer', 
                fontSize: '0.85rem',
                marginTop: '2rem',
                transition: 'color 0.2s'
              }}
              onMouseOver={(e) => e.currentTarget.style.color = '#94a3b8'}
              onMouseOut={(e) => e.currentTarget.style.color = '#64748b'}
            >
              {historyCollapsed ? '▼ Show Session Runs' : '▲ Hide Session Runs'}
            </button>

            {!historyCollapsed && (
              <div className="history-scroll-list" style={{ marginTop: '1rem', width: '100%', maxWidth: '400px' }}>
                  <h4 style={{ color: '#888', marginBottom: '0.5rem', fontSize: '0.75rem', textTransform: 'uppercase' }}>Session Runs</h4>
                  {history.slice().reverse().map((s, i) => (
                      <div key={i} className="history-row" style={{ padding: '0.6rem 0.8rem' }}>
                          <div className="row-main" style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                              <span className="game-num" style={{ fontSize: '0.8rem' }}>
                                {s.levelName.split(':')[0]} {s.time !== undefined && `(${s.time.toFixed(2)}s)`}
                              </span>
                              <span className="game-points" style={{ color: s.completed ? '#10b981' : '#f43f5e', fontSize: '0.8rem', fontWeight: 'bold' }}>
                                {s.completed ? 'COMPLETED' : 'FAILED'}
                              </span>
                          </div>
                      </div>
                  ))}
              </div>
            )}
        </div>
      )}
    </div>
  );
};

export default MazeGame;
