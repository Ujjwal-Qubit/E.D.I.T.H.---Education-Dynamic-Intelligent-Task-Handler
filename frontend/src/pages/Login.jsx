import { useEffect, useState } from 'react';
import { Chrome, Lock } from 'lucide-react';
import { Button } from '../components/ui/button';

const Login = ({ onPreviewLogin }) => {
  const [isLoading, setIsLoading] = useState(false);

  // If backend redirected back with a token, capture it and log in
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const token = params.get('token');
      if (token) {
        localStorage.setItem('authToken', token);
        onPreviewLogin();
        // Clean query params from URL
        const url = new URL(window.location.href);
        url.searchParams.delete('token');
        window.history.replaceState({}, document.title, url.toString());
        return;
      }
      // Auto-login if token already present (persisted session)
      const existing = localStorage.getItem('authToken');
      if (existing) {
        onPreviewLogin();
      }
    } catch {}
  }, [onPreviewLogin]);

  const handlePreview = () => {
    setIsLoading(true);
    setTimeout(() => {
      onPreviewLogin();
      setIsLoading(false);
    }, 800);
  };

  const handleGoogleLogin = () => {
    // Redirect to backend Google OAuth login endpoint
    window.location.href = 'http://127.0.0.1:8000/api/auth/google/login';
  };

  return (
    <div className="min-h-screen bg-[#0A0A0B] flex items-center justify-center p-4">
      {/* Glassy container */}
      <div className="w-full max-w-md">
        <div className="bg-[#111113]/50 backdrop-blur-xl rounded-2xl border border-white/10 p-8 shadow-2xl">
          {/* Logo and title */}
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-gradient-to-br from-cyan-500/20 to-blue-500/20 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-cyan-500/20">
              <Lock className="text-cyan-400" size={32} />
            </div>
            <h1 className="text-3xl font-bold mb-2 bg-gradient-to-r from-white to-white/60 bg-clip-text text-transparent">
              E.D.I.T.H.
            </h1>
            <p className="text-white/60 text-sm">
              Education Dynamic Intelligent Task Handler
            </p>
          </div>

          {/* Login options */}
          <div className="space-y-4">
            {/* Google Login */}
            <button
              onClick={handleGoogleLogin}
              className="w-full flex items-center justify-center gap-3 px-6 py-3 bg-white/5 border border-white/10 rounded-lg text-white hover:bg-white/10 transition-colors"
              aria-label="Sign in with Google"
            >
              <Chrome size={20} />
              <span className="font-medium">Sign in with Google</span>
            </button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-white/10"></div>
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="px-2 bg-[#111113] text-white/40">OR</span>
              </div>
            </div>

            {/* Preview/Dev Access Button */}
            <Button
              onClick={handlePreview}
              disabled={isLoading}
              className="w-full bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white font-medium py-6 rounded-lg shadow-lg shadow-cyan-500/20 transition-all duration-200"
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  Loading...
                </span>
              ) : (
                'Preview Mode (Dev Access)'
              )}
            </Button>
          </div>

          {/* Footer note */}
          <p className="text-center text-xs text-white/30 mt-6">
            Preview mode allows developers to explore the app without authentication
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
