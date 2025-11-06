import { useState, useEffect } from 'react';
import { getProfile, listTodos, createTodo, updateTodo, deleteTodo, listSessions, addSession } from '../lib/api';
import {
  Play,
  Pause,
  RotateCcw,
  Plus,
  Trash2,
  CheckCircle2,
  Circle,
  TrendingUp,
  Clock,
  Coffee,
  Music,
  ShieldAlert
} from 'lucide-react';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Progress } from '../components/ui/progress';
import { Input } from '../components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';

const ProductivityZone = () => {
  const [pomodoroTime, setPomodoroTime] = useState(25 * 60); // seconds remaining
  const [sessionTotal, setSessionTotal] = useState(25 * 60); // total seconds for current session (focus or break)
  const [isRunning, setIsRunning] = useState(false);
  const [isBreak, setIsBreak] = useState(false);
  const [todos, setTodos] = useState([]);
  const [newTodo, setNewTodo] = useState('');
  const [sessions, setSessions] = useState([]);
  const [profile, setProfile] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let interval;
    if (isRunning && pomodoroTime > 0) {
      interval = setInterval(() => {
        setPomodoroTime((time) => time - 1);
      }, 1000);
    } else if (pomodoroTime === 0) {
      setIsRunning(false);
      // Timer finished
      if (!isBreak) {
        // Record a completed focus session
        (async () => {
          try {
            const focusMinutes = Math.max(1, Math.round(sessionTotal / 60));
            await addSession({ focusTime: focusMinutes, tasksCompleted: todos.filter(t => t.completed).length });
            const res = await listSessions();
            setSessions(res.sessions || []);
          } catch (e) {
            console.error('Failed to record session', e);
          }
        })();
        alert('Focus session complete! Time for a break.');
        setIsBreak(true);
        const breakMins = Math.max(1, Number(profile?.preferences?.break_duration ?? 5));
        setSessionTotal(breakMins * 60);
        setPomodoroTime(breakMins * 60);
      } else {
        alert('Break complete! Ready for another session?');
        setIsBreak(false);
        const focusMins = Math.max(1, Number(profile?.preferences?.pomodoro_duration ?? 25));
        setSessionTotal(focusMins * 60);
        setPomodoroTime(focusMins * 60);
      }
    }
    return () => clearInterval(interval);
  }, [isRunning, pomodoroTime, isBreak]);

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleToggleTimer = () => {
    setIsRunning(!isRunning);
  };

  const handleResetTimer = () => {
    setIsRunning(false);
    if (isBreak) {
      // Stop break early and revert to focus session
      setIsBreak(false);
      const focusMins = Math.max(1, Number(profile?.preferences?.pomodoro_duration ?? 25));
      setSessionTotal(focusMins * 60);
      setPomodoroTime(focusMins * 60);
    } else {
      const focusMins = Math.max(1, Number(profile?.preferences?.pomodoro_duration ?? 25));
      setSessionTotal(focusMins * 60);
      setPomodoroTime(focusMins * 60);
    }
  };

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [tds, sess, prof] = await Promise.all([
          listTodos(),
          listSessions(),
          getProfile(),
        ]);
        if (mounted) {
          setTodos(tds?.todos || []);
          setSessions(sess?.sessions || []);
          setProfile(prof || null);
          // Initialize timer values from preferences
          const focusMins = Math.max(1, Number(prof?.preferences?.pomodoro_duration ?? 25));
          setSessionTotal(focusMins * 60);
          setPomodoroTime(focusMins * 60);
        }
      } catch (e) {
        setLoadError(e?.message || 'Failed to load data');
      }
    })();
    return () => { mounted = false; };
  }, []);

  const handleAddTodo = async () => {
    const value = newTodo.trim();
    if (!value) return;
    setSaving(true);
    try {
      const res = await createTodo(value, 'medium');
      const created = res?.todo;
      setTodos((prev) => [...prev, created]);
      setNewTodo('');
    } catch (e) {
      alert(e?.message || 'Failed to add todo');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleTodo = async (id) => {
    const t = todos.find((x) => x.id === id);
    if (!t) return;
    try {
      const res = await updateTodo(id, { completed: !t.completed });
      const updated = res?.todo;
      setTodos((prev) => prev.map((x) => (x.id === id ? updated : x)));
    } catch (e) {
      alert(e?.message || 'Failed to update todo');
    }
  };

  const handleDeleteTodo = async (id) => {
    try {
      await deleteTodo(id);
      setTodos((prev) => prev.filter((t) => t.id !== id));
    } catch (e) {
      alert(e?.message || 'Failed to delete todo');
    }
  };

  const completedCount = todos.filter((t) => t.completed).length;
  const todoProgress = (completedCount / todos.length) * 100;

  // Calculate weekly stats
  // Calculate weekly stats from sessions (last 7 days)
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const recentSessions = sessions.filter((s) => {
    try {
      const d = new Date(s.date);
      return d >= sevenDaysAgo;
    } catch {
      return false;
    }
  });
  const weeklyFocusTime = recentSessions.reduce((sum, s) => sum + (s.focusTime || 0), 0);
  const weeklyTasks = recentSessions.reduce((sum, s) => sum + (s.tasksCompleted || 0), 0);
  const ratings = recentSessions.map((s) => s.rating).filter((r) => typeof r === 'number');
  const avgRating = ratings.length ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1) : '0.0';

  const breakSuggestions = [
    { icon: Coffee, text: 'Take a walk', duration: '5 min', minutes: 5 },
    { icon: Music, text: 'Listen to music', duration: '10 min', minutes: 10 },
    { icon: Coffee, text: 'Stretch & hydrate', duration: '5 min', minutes: 5 }
  ];

  return (
    <div className="p-8 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-white mb-1">Productivity Zone</h1>
        <p className="text-white/60">Focus, track, and achieve your goals</p>
      </div>

      <Tabs defaultValue="pomodoro" className="space-y-6">
        <TabsList className="bg-[#111113]/50 border border-white/10">
          <TabsTrigger value="pomodoro" className="data-[state=active]:bg-cyan-500/20 data-[state=active]:text-cyan-400">
            Pomodoro Timer
          </TabsTrigger>
          <TabsTrigger value="analytics" className="data-[state=active]:bg-cyan-500/20 data-[state=active]:text-cyan-400">
            Analytics
          </TabsTrigger>
          <TabsTrigger value="tools" className="data-[state=active]:bg-cyan-500/20 data-[state=active]:text-cyan-400">
            Focus Tools
          </TabsTrigger>
        </TabsList>

        {/* Pomodoro Tab */}
        <TabsContent value="pomodoro" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Timer */}
            <Card className="lg:col-span-2 bg-[#111113]/50 backdrop-blur-xl border-white/10">
              <CardContent className="p-8">
                <div className="text-center space-y-8">
                  {/* Timer Display */}
                  <div>
                    <h2 className="text-sm font-medium text-white/60 mb-4">
                      {isBreak ? 'Break Time' : 'Focus Session'}
                    </h2>
                    <div className="relative inline-flex">
                      <div className="w-64 h-64 rounded-full border-8 border-white/5 flex items-center justify-center">
                        <svg className="absolute inset-0 w-64 h-64 transform -rotate-90">
                          <circle
                            cx="128"
                            cy="128"
                            r="120"
                            stroke="currentColor"
                            strokeWidth="8"
                            fill="none"
                            className="text-cyan-500"
                            strokeDasharray={`${(pomodoroTime / sessionTotal) * 754} 754`}
                            strokeLinecap="round"
                          />
                        </svg>
                        <div className="text-6xl font-bold text-white">{formatTime(pomodoroTime)}</div>
                      </div>
                    </div>
                  </div>

                  {/* Controls */}
                  <div className="flex items-center justify-center gap-4">
                    <Button
                      onClick={handleToggleTimer}
                      size="lg"
                      className="bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white px-8"
                    >
                      {isRunning ? (
                        <>
                          <Pause size={20} className="mr-2" />
                          Pause
                        </>
                      ) : (
                        <>
                          <Play size={20} className="mr-2" />
                          Start
                        </>
                      )}
                    </Button>
                    <Button
                      onClick={handleResetTimer}
                      size="lg"
                      variant="outline"
                      className="bg-white/5 border-white/10 text-white hover:bg-white/10"
                    >
                      <RotateCcw size={20} className="mr-2" />
                      Reset
                    </Button>
                  </div>

                  {/* Quick Stats */}
                  <div className="grid grid-cols-3 gap-4 pt-6 border-t border-white/10">
                    <div>
                      <p className="text-2xl font-bold text-white">{profile?.streak ?? 0}</p>
                      <p className="text-xs text-white/60 mt-1">Day Streak</p>
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-white">{completedCount}</p>
                      <p className="text-xs text-white/60 mt-1">Tasks Done</p>
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-white">{weeklyFocusTime}m</p>
                      <p className="text-xs text-white/60 mt-1">This Week</p>
                    </div>
                  </div>
                  {loadError && (
                    <p className="text-xs text-red-300/80 mt-2">{loadError}</p>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* To-Do List */}
            <Card className="bg-[#111113]/50 backdrop-blur-xl border-white/10">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <CheckCircle2 size={20} className="text-cyan-400" />
                  Today's Tasks
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Progress */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-white/60">Progress</span>
                    <span className="text-sm font-semibold text-white">
                      {completedCount}/{todos.length}
                    </span>
                  </div>
                  <Progress value={todoProgress} className="h-2" />
                </div>

                {/* Add Todo */}
                <div className="flex gap-2">
                  <Input
                    value={newTodo}
                    onChange={(e) => setNewTodo(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddTodo()}
                    placeholder="Add a task..."
                    className="bg-white/5 border-white/10 text-white placeholder:text-white/40"
                  />
                  <Button
                    onClick={handleAddTodo}
                    size="icon"
                    className="bg-cyan-500 hover:bg-cyan-600 text-white"
                  >
                    <Plus size={18} />
                  </Button>
                </div>

                {/* Todo List */}
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {todos.map((todo) => (
                    <div
                      key={todo.id}
                      className="flex items-center gap-2 p-2 rounded-lg hover:bg-white/5 group"
                    >
                      <button onClick={() => handleToggleTodo(todo.id)}>
                        {todo.completed ? (
                          <CheckCircle2 size={18} className="text-green-400" />
                        ) : (
                          <Circle size={18} className="text-white/40" />
                        )}
                      </button>
                      <span
                        className={`flex-1 text-sm ${
                          todo.completed ? 'text-white/40 line-through' : 'text-white'
                        }`}
                      >
                        {todo.text}
                      </span>
                      <button
                        onClick={() => handleDeleteTodo(todo.id)}
                        className="opacity-0 group-hover:opacity-100 text-white/40 hover:text-red-400 transition-opacity"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Break Suggestions */}
          <Card className="bg-[#111113]/50 backdrop-blur-xl border-white/10">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <Coffee size={20} className="text-cyan-400" />
                Smart Break Suggestions
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {breakSuggestions.map((suggestion, index) => (
                  <button
                    key={index}
                    className="flex items-center gap-3 p-4 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 transition-colors text-left"
                    onClick={() => {
                      const seconds = (suggestion.minutes || 5) * 60;
                      setIsBreak(true);
                      setSessionTotal(seconds);
                      setPomodoroTime(seconds);
                      setIsRunning(true);
                    }}
                  >
                    <div className="p-2 bg-cyan-500/20 rounded-lg">
                      <suggestion.icon size={20} className="text-cyan-400" />
                    </div>
                    <div>
                      <p className="text-white font-medium text-sm">{suggestion.text}</p>
                      <p className="text-white/40 text-xs mt-1">{suggestion.duration}</p>
                    </div>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Analytics Tab */}
        <TabsContent value="analytics" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="bg-[#111113]/50 backdrop-blur-xl border-white/10">
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-white/60 text-sm mb-2">Weekly Focus Time</p>
                    <p className="text-3xl font-bold text-white">{weeklyFocusTime}m</p>
                  </div>
                  <div className="p-3 bg-cyan-500/20 rounded-xl">
                    <Clock className="text-cyan-400" size={24} />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-[#111113]/50 backdrop-blur-xl border-white/10">
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-white/60 text-sm mb-2">Tasks Completed</p>
                    <p className="text-3xl font-bold text-white">{weeklyTasks}</p>
                  </div>
                  <div className="p-3 bg-green-500/20 rounded-xl">
                    <CheckCircle2 className="text-green-400" size={24} />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-[#111113]/50 backdrop-blur-xl border-white/10">
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-white/60 text-sm mb-2">Avg. Session Rating</p>
                    <p className="text-3xl font-bold text-white">{avgRating}/5</p>
                  </div>
                  <div className="p-3 bg-yellow-500/20 rounded-xl">
                    <TrendingUp className="text-yellow-400" size={24} />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Session History */}
          <Card className="bg-[#111113]/50 backdrop-blur-xl border-white/10">
            <CardHeader>
              <CardTitle className="text-white">Recent Sessions</CardTitle>
            </CardHeader>
            <CardContent>
                <div className="space-y-3">
                  {sessions.map((session) => (
                  <div
                    key={session.id}
                    className="flex items-center justify-between p-4 rounded-lg bg-white/5 border border-white/10"
                  >
                    <div className="flex items-center gap-4">
                      <div>
                        <p className="text-white font-medium">
                          {new Date(session.date).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric'
                          })}
                        </p>
                        <p className="text-xs text-white/60 mt-1">{session.focusTime} minutes</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="text-sm text-white">{session.tasksCompleted} tasks</p>
                        <p className="text-xs text-white/60">{session.breaks} breaks</p>
                      </div>
                      <div className="flex items-center gap-1">
                        {[...Array(5)].map((_, i) => (
                          <div
                            key={i}
                            className={`w-2 h-2 rounded-full ${
                              i < session.rating ? 'bg-yellow-400' : 'bg-white/20'
                            }`}
                          ></div>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Achievements section removed as requested */}
        </TabsContent>

        {/* Focus Tools Tab */}
        <TabsContent value="tools" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Distraction Blocker */}
            <Card className="bg-[#111113]/50 backdrop-blur-xl border-white/10">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <ShieldAlert size={20} className="text-cyan-400" />
                  Distraction Blocker
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-white/60">
                  Block distracting websites and apps during focus sessions
                </p>
                <Button className="w-full bg-white/5 hover:bg-white/10 border border-white/10 text-white">
                  Configure Blocked Sites
                </Button>
                <div className="p-3 bg-white/5 rounded-lg border border-white/10">
                  <p className="text-xs text-white/60">Currently blocked: 0 sites</p>
                </div>
              </CardContent>
            </Card>

            {/* Focus Music */}
            <Card className="bg-[#111113]/50 backdrop-blur-xl border-white/10">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <Music size={20} className="text-cyan-400" />
                  Focus Soundscapes
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-white/60">
                  Play ambient sounds to enhance concentration
                </p>
                <div className="grid grid-cols-2 gap-3">
                  {['Rain', 'Cafe', 'Forest', 'White Noise'].map((sound) => (
                    <button
                      key={sound}
                      className="p-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-white text-sm transition-colors"
                    >
                      {sound}
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default ProductivityZone;
