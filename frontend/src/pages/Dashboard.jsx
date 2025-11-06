import { useEffect, useState } from 'react';
import { getProfile, getDashboardStats, getDashboardUpcoming, listTodos } from '../lib/api';
import { Calendar, CheckCircle2, Clock, Flame, TrendingUp } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Progress } from '../components/ui/progress';
import { Badge } from '../components/ui/badge';

const Dashboard = () => {
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState('');
  const [statsData, setStatsData] = useState(null);
  const [statsError, setStatsError] = useState('');
  const [upcoming, setUpcoming] = useState([]);
  const [upcomingError, setUpcomingError] = useState('');
  const [todos, setTodos] = useState([]);
  const [todosError, setTodosError] = useState('');

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const p = await getProfile();
        if (mounted) setProfile(p);
      } catch (e) {
        setProfileError(e?.message || 'Failed to load profile');
      }
    })();
    return () => { mounted = false; };
  }, []);
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [s, u, t] = await Promise.all([
          getDashboardStats(),
          getDashboardUpcoming(8),
          listTodos(),
        ]);
        if (mounted) {
          setStatsData(s);
          setUpcoming(u?.events || []);
          setTodos(t?.todos || []);
        }
      } catch (e) {
        const msg = e?.message || 'Failed to load dashboard data';
        setStatsError(msg);
        setUpcomingError(msg);
        setTodosError(msg);
      }
    })();
    return () => { mounted = false; };
  }, []);

  const completedTodos = statsData?.tasks?.completed ?? 0;
  const totalTodos = statsData?.tasks?.total ?? 0;
  const todoProgress = totalTodos > 0 ? (completedTodos / totalTodos) * 100 : 0;

  const stats = [
    {
      title: 'Study Streak',
  value: `${statsData?.streak ?? profile?.streak ?? 0} days`,
      icon: Flame,
      color: 'text-orange-400',
      bgColor: 'bg-orange-500/10'
    },
    {
      title: 'Total Study Hours',
  value: `${statsData?.totalStudyHours ?? profile?.totalStudyHours ?? 0}h`,
      icon: Clock,
      color: 'text-cyan-400',
      bgColor: 'bg-cyan-500/10'
    },
    {
      title: 'Tasks Completed',
  value: `${completedTodos}/${totalTodos}`,
      icon: CheckCircle2,
      color: 'text-green-400',
      bgColor: 'bg-green-500/10'
    },
    {
      title: 'Upcoming Events',
  value: upcoming.length,
      icon: Calendar,
      color: 'text-blue-400',
      bgColor: 'bg-blue-500/10'
    }
  ];

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    if (date.toDateString() === today.toDateString()) return 'Today';
    if (date.toDateString() === tomorrow.toDateString()) return 'Tomorrow';
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  return (
    <div className="p-8 space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-4xl font-bold mb-2 bg-gradient-to-r from-white to-white/60 bg-clip-text text-transparent">
          Welcome, {(profile?.name ? profile.name.split(' ')[0] : 'there')}
        </h1>
        <p className="text-white/60">Here's your overview for today</p>
        {profileError && (
          <p className="text-xs text-red-300/80 mt-1">{profileError}</p>
        )}
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, index) => (
          <Card key={index} className="bg-[#111113]/50 backdrop-blur-xl border-white/10">
            <CardContent className="p-6">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-white/60 text-sm mb-2">{stat.title}</p>
                  <p className="text-3xl font-bold text-white">{stat.value}</p>
                </div>
                <div className={`p-3 rounded-xl ${stat.bgColor}`}>
                  <stat.icon className={stat.color} size={24} />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Upcoming Events */}
        <Card className="lg:col-span-2 bg-[#111113]/50 backdrop-blur-xl border-white/10">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-white">
              <Calendar className="text-cyan-400" size={20} />
              Upcoming Events
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {upcoming.length === 0 ? (
              <p className="text-white/40 text-center py-8">No upcoming events</p>
            ) : (
              upcoming.map((event) => (
                <div
                  key={event.id}
                  className="flex items-start gap-4 p-4 rounded-lg bg-white/5 hover:bg-white/10 transition-colors border border-white/5"
                >
                  <div
                    className="w-1 h-full rounded-full"
                    style={{ backgroundColor: event.color }}
                  ></div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold text-white">{event.title}</h3>
                      <Badge
                        variant="outline"
                        className="text-xs border-white/20 text-white/70 whitespace-nowrap"
                      >
                        {event.type}
                      </Badge>
                    </div>
                    <p className="text-sm text-white/60 mt-1">{event.description}</p>
                    <p className="text-xs text-white/40 mt-2">
                      {formatDate(event.date)}{event.time ? ` at ${event.time}` : ''}
                    </p>
                  </div>
                </div>
              ))
            )}
            {(upcomingError && upcoming.length === 0) && (
              <p className="text-xs text-red-300/80 mt-1">{upcomingError}</p>
            )}
          </CardContent>
        </Card>

        {/* Tasks and Achievements */}
        <div className="space-y-6">
          {/* Task Progress */}
          <Card className="bg-[#111113]/50 backdrop-blur-xl border-white/10">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-white">
                <TrendingUp className="text-green-400" size={20} />
                Today's Progress
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-white/60">Tasks</span>
                  <span className="text-sm font-semibold text-white">
                    {completedTodos}/{totalTodos}
                  </span>
                </div>
                <Progress value={todoProgress} className="h-2" />
              </div>
              <div className="space-y-2">
                {todos.length === 0 ? (
                  <p className="text-xs text-white/40">No tasks yet. Create tasks in Productivity Zone to see progress here.</p>
                ) : (
                  todos.slice(0, 3).map((todo) => (
                    <div key={todo.id} className="flex items-center gap-2">
                      <CheckCircle2
                        size={16}
                        className={todo.completed ? 'text-green-400' : 'text-white/20'}
                      />
                      <span className={`text-sm ${todo.completed ? 'text-white/40 line-through' : 'text-white/80'}`}>
                        {todo.text}
                      </span>
                    </div>
                  ))
                )}
                {todosError && (
                  <p className="text-xs text-red-300/80 mt-1">{todosError}</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
