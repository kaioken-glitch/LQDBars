import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Home from './pages/Home';
import HomeOnline from './pages/HomeOnline';
import Library from './pages/Library';
import Playlists from './pages/Playlists';
import Recent from './pages/Recent';
import Settings from './pages/Settings';
import Login from './pages/Login';
import { PlayerProvider, usePlayer } from './context/PlayerContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './components/Toast';
import BottomNav from './components/BottomNav';
import PlayerControls from './components/PlayerControls';
import PresenceSync from './components/PresenceSync';
import DMPanel from './components/chat/DMPanel';
import { useDMTarget } from './hooks/dmNavigationStore';
import SplashScreen from './utils/Splashscreen';
import './index.css';
import './Glass.css';

/* ─── Inner App ───────────────────────────────────────────────── */
function AppInner() {
  const [active, setActive]     = useState('Home');
  const { user, loading }       = useAuth();
  const [isOnline, setIsOnline] = useState(
    () => typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Track whether a DM thread is currently open (list vs. thread view)
  const [isThreadOpen, setIsThreadOpen] = useState(false);

  // Apply the hiding class only when a thread is actually open on mobile
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const apply = () => {
      document.body.classList.toggle(
        'chat-page-active',
        active === 'Messages' && isThreadOpen && mq.matches
      );
    };
    apply();
    mq.addEventListener?.('change', apply);
    return () => mq.removeEventListener?.('change', apply);
  }, [active, isThreadOpen]);

  /* Open the DM panel whenever something elsewhere in the app calls
     openDirectMessage() — e.g. the "Message" button on ProfileDetailView.
     DMPanel itself reads useDMTarget() to know which conversation to
     open; this just makes sure the tab is actually visible. */
  const dmTarget = useDMTarget();
  useEffect(() => {
    if (dmTarget) setActive('Messages');
  }, [dmTarget]);

  /* Connectivity check */
  useEffect(() => {
    let mounted = true;
    const check = async () => {
      try {
        if (!navigator.onLine) { mounted && setIsOnline(false); return; }
        const ctl = new AbortController();
        const t   = setTimeout(() => ctl.abort(), 3000);
        const res = await fetch(`${window.location.origin}/favicon.svg`, {
          method: 'GET', cache: 'no-store', signal: ctl.signal,
        });
        clearTimeout(t);
        mounted && setIsOnline(res.ok || res.type === 'opaque' || navigator.onLine);
      } catch {
        mounted && setIsOnline(false);
      }
    };
    check();
    window.addEventListener('online',  check);
    window.addEventListener('offline', () => mounted && setIsOnline(false));
    return () => {
      mounted = false;
      window.removeEventListener('online',  check);
      window.removeEventListener('offline', () => {});
    };
  }, []);

  /* Keep Render backend warm */
  useEffect(() => {
    const backendUrl = import.meta.env.VITE_API_URL;
    if (!backendUrl) return;
    const id = setInterval(() => {
      fetch(`${backendUrl}/health`).catch(() => {});
    }, 10 * 60 * 1000);
    return () => clearInterval(id);
  }, []);

  function renderPage() {
    if (loading) return null;
    if (!user)   return <Login onSuccess={() => setActive('Home')} />;
    switch (active) {
      case 'Home':            return isOnline ? <HomeOnline /> : <Home />;
      case 'Library':         return <Library />;
      case 'Playlists':       return <Playlists />;
      case 'Recently Played': return <Recent />;
      case 'Messages':        return <DMPanel onThreadChange={setIsThreadOpen} />;
      case 'Settings':        return <Settings />;
      default:                return isOnline ? <HomeOnline /> : <Home />;
    }
  }

  return (
    <>
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
          background: 'var(--lb-bg-base, #07080A)',
      }}>
        {/* Content row: Sidebar + Page */}
        <div style={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}>

          {/* Sidebar — desktop only, hidden when not logged in */}
          {user && (
            <div className="sidebar-slot" style={{ display: 'none', flexShrink: 0 }}>
              <Sidebar active={active} setActive={setActive} />
            </div>
          )}

          {/* Page */}
          <div className={user ? 'lg-main' : undefined} style={{
            flex: 1, minWidth: 0, height: '100%',
            overflow: 'hidden', display: 'flex', flexDirection: 'column',
          }}>
            {renderPage()}
          </div>
        </div>

        {/* Bottom nav — hidden when not logged in */}
        {user && (
          <div className="bottom-slot" style={{ flexShrink: 0 }}>
            <BottomNav active={active} setActive={setActive} />
          </div>
        )}
      </div>

      {/* Global player — handles both desktop bar and mobile mini bar */}
      {user && <PlayerControls />}

      {/* Presence sync — mounted once, broadcasts currentSong/isPlaying
          from PlayerContext into presence so "now listening" updates
          automatically everywhere (DMPanel, ProfileDetailView, PeopleRow)
          without those components needing any player wiring themselves. */}
      {user && <PresenceSync />}

      {/* Radio station pill — fixed above BottomNav */}
      <style>{`
        /* Desktop */
        @media (min-width: 768px) {
          .sidebar-slot                 { display: flex !important; }
          .bottom-slot .bottom-nav-root { display: none !important; }
        }

        /* Mobile */
        @media (max-width: 767px) {
          .sidebar-slot { display: none !important; }
        }
      `}</style>
    </>
  );
}

/* ─── Root ────────────────────────────────────────────────────── */
function App() {
  const [showSplash, setShowSplash] = useState(true);

  if (showSplash) {
    return <SplashScreen onComplete={() => setShowSplash(false)} />;
  }

  return (
    <AuthProvider>
      <ToastProvider>
        <PlayerProvider>
          <AppInner />
        </PlayerProvider>
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;