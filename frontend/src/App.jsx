import { useState } from 'react';
import './App.css';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import EdithAssistant from './pages/EdithAssistant';
import Planner from './pages/Planner';
import DocumentLibrary from './pages/DocumentLibrary';
import ProductivityZone from './pages/ProductivityZone';
import Profile from './pages/Profile';

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const handlePreviewLogin = () => {
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    try { localStorage.removeItem('authToken'); } catch {}
    setIsAuthenticated(false);
    // Redirect to backend logout which will clear session and bounce back to login
    window.location.href = 'http://127.0.0.1:8000/api/auth/logout';
  };

  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route
            path="/login"
            element={
              isAuthenticated ? (
                <Navigate to="/" replace />
              ) : (
                <Login onPreviewLogin={handlePreviewLogin} />
              )
            }
          />
          <Route
            path="/"
            element={
              isAuthenticated ? (
                <Layout onLogout={handleLogout} />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="edith" element={<EdithAssistant />} />
            <Route path="planner" element={<Planner />} />
            <Route path="documents" element={<DocumentLibrary />} />
            <Route path="productivity" element={<ProductivityZone />} />
            <Route path="profile" element={<Profile />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;
