import { StrictMode, Suspense, lazy, Component } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import './styles.css';
import { AppProvider, useApp } from './lib/app.jsx';
import Layout from './components/Layout.jsx';
import { Spinner } from './components/ui.jsx';
import Welcome from './pages/Welcome.jsx';
import { Login, Register } from './pages/Auth.jsx';

const Onboarding = lazy(() => import('./pages/Onboarding.jsx'));
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const Training = lazy(() => import('./pages/Training.jsx'));
const Exercises = lazy(() => import('./pages/Exercises.jsx'));
const ExerciseDetail = lazy(() => import('./pages/ExerciseDetail.jsx'));
const Anatomy = lazy(() => import('./pages/Anatomy.jsx'));
const Planner = lazy(() => import('./pages/Planner.jsx'));
const Workout = lazy(() => import('./pages/Workout.jsx'));
const History = lazy(() => import('./pages/History.jsx'));
const Coach = lazy(() => import('./pages/Coach.jsx'));
const Nutrition = lazy(() => import('./pages/Nutrition.jsx'));
const Meals = lazy(() => import('./pages/Meals.jsx'));
const Progress = lazy(() => import('./pages/Progress.jsx'));
const Gallery = lazy(() => import('./pages/Gallery.jsx'));
const Challenges = lazy(() => import('./pages/Challenges.jsx'));
const Profile = lazy(() => import('./pages/Profile.jsx'));
const Settings = lazy(() => import('./pages/Settings.jsx'));

class ErrorBoundary extends Component {
  constructor(p) { super(p); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error(error, info); }
  render() {
    if (this.state.error) {
      return (
        <div className="center" style={{ minHeight: '60vh', textAlign: 'center', padding: 20 }}>
          <div><div style={{ fontSize: 40 }}>⚠️</div><h2>Something went wrong</h2><p className="muted">{String(this.state.error.message || this.state.error)}</p>
            <button className="btn primary" onClick={() => { this.setState({ error: null }); window.location.reload(); }}>Reload</button></div>
        </div>
      );
    }
    return this.props.children;
  }
}

function RequireAuth({ children, allowIncomplete }) {
  const { loading, user, profile } = useApp();
  const loc = useLocation();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (!allowIncomplete && !profile?.onboarded) return <Navigate to="/onboarding" replace />;
  return children;
}

function PublicOnly({ children }) {
  const { loading, user, profile } = useApp();
  if (loading) return <Spinner />;
  if (user) return <Navigate to={profile?.onboarded ? '/app' : '/onboarding'} replace />;
  return children;
}

function App() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<Spinner />}>
        <Routes>
          <Route path="/" element={<PublicOnly><Welcome /></PublicOnly>} />
          <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
          <Route path="/register" element={<PublicOnly><Register /></PublicOnly>} />
          <Route path="/onboarding" element={<RequireAuth allowIncomplete><Onboarding /></RequireAuth>} />
          <Route path="/app" element={<RequireAuth><Layout /></RequireAuth>}>
            <Route index element={<Dashboard />} />
            <Route path="training/:level" element={<Training />} />
            <Route path="exercises" element={<Exercises />} />
            <Route path="exercises/:id" element={<ExerciseDetail />} />
            <Route path="anatomy" element={<Anatomy />} />
            <Route path="planner" element={<Planner />} />
            <Route path="workout" element={<Workout />} />
            <Route path="history" element={<History />} />
            <Route path="coach" element={<Coach />} />
            <Route path="nutrition" element={<Nutrition />} />
            <Route path="meals" element={<Meals />} />
            <Route path="progress" element={<Progress />} />
            <Route path="gallery" element={<Gallery />} />
            <Route path="challenges" element={<Challenges />} />
            <Route path="profile" element={<Profile />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/app" replace />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode><BrowserRouter><AppProvider><App /></AppProvider></BrowserRouter></StrictMode>,
);
