import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { ThemeProvider } from './context/ThemeContext';
import { MatchProvider } from './context/MatchContext';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { LiveMatchPage } from './pages/LiveMatchPage';
import { ScorecardPage } from './pages/ScorecardPage';
import { PredictionsPage } from './pages/PredictionsPage';
import { ChatPage } from './pages/ChatPage';
import { AskPage } from './pages/AskPage';
import { AuthPage } from './pages/AuthPage';

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <BrowserRouter>
          <MatchProvider>
            <Routes>
              <Route element={<Layout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/live" element={<LiveMatchPage />} />
                <Route path="/scorecard" element={<ScorecardPage />} />
                <Route path="/predictions" element={<PredictionsPage />} />
                <Route path="/chat" element={<ChatPage />} />
                <Route path="/ask" element={<AskPage />} />
                <Route path="/login" element={<AuthPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </MatchProvider>
        </BrowserRouter>
      </ThemeProvider>
    </MotionConfig>
  );
}

export default App;
