import type { TelemetryPoint, ScoreMarker } from '../hooks/useSeesawLogic';
import type { GameSession } from './SeesawGame';
import PerformanceGraph from './PerformanceGraph';
import { useState } from 'react';

interface SeesawStatsProps {
  score: number;
  highScore: number;
  telemetry: TelemetryPoint[];
  markers: ScoreMarker[];
  totalDuration: number;
  onRestart: () => void;
  history: GameSession[];
  maxCombo: number;
}

const SeesawStats = ({
  score,
  highScore,
  telemetry,
  markers,
  totalDuration,
  onRestart,
  history,
  maxCombo,
}: SeesawStatsProps) => {
  const [activeTab, setActiveTab] = useState<'session' | 'history'>('session');
  const isNewHighScore = score > highScore && score > 0;

  // Session stats
  const totalLevels = markers.length;
  const perfects = markers.filter(m => m.points >= 3).length; // Perfects are 3 or more with combos
  const accuracyPct = totalLevels > 0 ? Math.round((perfects / totalLevels) * 100) : 0;

  return (
    <div className="game-overlay over stats-view">
      <div className="stats-header">
        <h2>{isNewHighScore ? 'NEW HIGH SCORE!' : 'TIME UP!'}</h2>
        <div className="score-display">
          <span className="current-score">{score}</span>
          <span className="score-label">POINTS</span>
        </div>
      </div>

      <div className="stats-tabs">
        <button 
          className={`tab-btn ${activeTab === 'session' ? 'active' : ''}`}
          onClick={() => setActiveTab('session')}
        >
          SESSION STATS
        </button>
        <button 
          className={`tab-btn ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          PROGRESS HISTORY
        </button>
      </div>

      {activeTab === 'session' ? (
        <>
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-value">{totalLevels}</div>
              <div className="stat-label">Levels Cleared</div>
            </div>
            <div className="stat-card">
              <div className="stat-value">{maxCombo}</div>
              <div className="stat-label">Max Combo</div>
            </div>
            <div className="stat-card">
              <div className="stat-value">{accuracyPct}%</div>
              <div className="stat-label">Precision</div>
            </div>
            <div className="stat-card">
              <div className="stat-value">{highScore}</div>
              <div className="stat-label">High Score</div>
            </div>
          </div>
          <PerformanceGraph 
            telemetry={telemetry} 
            markers={markers} 
            duration={totalDuration} 
          />
        </>
      ) : (
        <div className="history-tab">
          <HistoryGraph history={history} />
          <div className="history-scroll-list">
            {history.length > 0 ? (
              history.slice().reverse().map((session, i) => (
                <div key={i} className="history-row">
                  <div className="row-main">
                    <span className="game-num">GAME {history.length - i}</span>
                    <span className="game-points">{session.score} PTS</span>
                  </div>
                  <div className="row-details">
                    <span className="detail-item">
                      <span className="detail-label">LEVELS:</span> {session.levelsCleared}
                    </span>
                    <span className="detail-item">
                      <span className="detail-label">PRECISION:</span> {session.precision}%
                    </span>
                    <span className="detail-item">
                      <span className="detail-label">MAX COMBO:</span> {session.maxCombo}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="history-empty">No games recorded yet.</div>
            )}
          </div>
        </div>
      )}

      <div className="stats-footer">
        <button className="start-btn" onClick={onRestart}>TRY AGAIN</button>
      </div>
    </div>
  );
};

const HistoryGraph = ({ history }: { history: GameSession[] }) => {
  const scores = history.map(s => s.score).filter(s => !isNaN(s));
  const max = scores.length > 0 ? Math.max(...scores, 10) : 10;
  const width = 400;
  const height = 150;
  const padding = 40; // Increased padding for labels

  if (scores.length < 2) {
    return (
      <div className="history-empty">
        Keep playing to see your progress!
      </div>
    );
  }

  const points = scores.map((s, i) => {
    const x = padding + (i / (scores.length - 1)) * (width - padding * 2);
    const y = height - padding - (s / max) * (height - padding * 2);
    return `${x},${y}`;
  }).join(' ');

  return (
    <div className="history-graph-container">
      <svg viewBox={`0 0 ${width} ${height}`} className="history-svg">
        {/* Y-axis Labels */}
        <text x={padding - 10} y={padding + 5} fill="#fff" fontSize="12" fontWeight="bold" textAnchor="end">{max}</text>
        <text x={padding - 10} y={height / 2 + 5} fill="#fff" fontSize="12" fontWeight="bold" textAnchor="end">{Math.round(max / 2)}</text>
        <text x={padding - 10} y={height - padding + 5} fill="#fff" fontSize="12" fontWeight="bold" textAnchor="end">0</text>

        {/* Grid Lines */}
        <line x1={padding} y1={height-padding} x2={width-padding} y2={height-padding} stroke="#444" />
        <line x1={padding} y1={padding} x2={padding} y2={height-padding} stroke="#444" />
        
        {/* Data Line */}
        <polyline
          fill="none"
          stroke="#00ff88"
          strokeWidth="3"
          strokeLinejoin="round"
          points={points}
        />
        
        {/* Data Points */}
        {scores.map((s, i) => {
          const x = padding + (i / (scores.length - 1)) * (width - padding * 2);
          const y = height - padding - (s / max) * (height - padding * 2);
          return (
            <circle key={i} cx={x} cy={y} r="4" fill="#fff" />
          );
        })}
      </svg>
    </div>
  );
};

export default SeesawStats;
