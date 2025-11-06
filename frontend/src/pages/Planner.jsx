import { useEffect, useState, useRef } from 'react';
import { listEvents, createEvent, updateEvent as apiUpdateEvent, deleteEvent as apiDeleteEvent } from '../lib/api';
import { Calendar as CalendarIcon, Plus, Upload, Clock, X, MapPin, Bell, Repeat, Tag } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Checkbox } from '../components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '../components/ui/dialog';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '../components/ui/tooltip';

const Planner = () => {
  const [date, setDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [visibleMonth, setVisibleMonth] = useState(new Date());
  const [events, setEvents] = useState([]);
  const [lastClickedDate, setLastClickedDate] = useState(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStartDate, setDragStartDate] = useState(null);
  const [dragEndDate, setDragEndDate] = useState(null);
  const [selectedDateRange, setSelectedDateRange] = useState(null);
  const [mouseDownTime, setMouseDownTime] = useState(null);
  const [mouseDownPos, setMouseDownPos] = useState(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const fileInputRef = useRef(null);
  const [extractedPreview, setExtractedPreview] = useState([]);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  // Loading & errors
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [error, setError] = useState('');

  // Form state
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    startDate: '',
    endDate: '',
    startTime: '09:00',
    endTime: '10:00',
    allDay: false,
    location: '',
    category: 'class',
    reminder: '15min',
    repeat: 'none'
  });
  const [editingEventId, setEditingEventId] = useState(null); // null = creating new; otherwise editing existing
  const [isEditMode, setIsEditMode] = useState(true); // when viewing existing, starts false until Edit is clicked

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await listEvents();
        if (mounted) setEvents(data);
      } catch (e) {
        setError(e?.message || 'Failed to load events');
      } finally {
        if (mounted) setLoadingEvents(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  const handleUploadDocument = () => {
    if (!fileInputRef.current) return;
    fileInputRef.current.click();
  };

  const selectedDateEvents = events.filter(
    (event) => new Date(event.date).toDateString() === selectedDate.toDateString()
  );

  const upcomingEvents = events
    .filter((event) => {
      const d = new Date(event.date);
      return d.getFullYear() === visibleMonth.getFullYear() && d.getMonth() === visibleMonth.getMonth();
    })
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .slice(0, 8);

  const getEventTypeColor = (type) => {
    const colors = {
      exam: 'bg-red-500/20 text-red-400 border-red-500/30',
      class: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
      assignment: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
      holiday: 'bg-green-500/20 text-green-400 border-green-500/30',
      birthday: 'bg-purple-500/20 text-purple-400 border-purple-500/30'
    };
    return colors[type] || 'bg-white/10 text-white/60 border-white/20';
  };

  const getCategoryColor = (category) => {
    const colors = {
      exam: '#EF4444',
      class: '#3B82F6',
      assignment: '#F59E0B',
      holiday: '#10B981',
      birthday: '#8B5CF6',
      work: '#06B6D4',
      personal: '#EC4899',
      study: '#8B5CF6'
    };
    return colors[category] || '#3B82F6';
  };

  const getEventsForDate = (dateObj) => {
    return events.filter(
      (event) => new Date(event.date).toDateString() === dateObj.toDateString()
    );
  };

  const handleDateClick = (clickedDate) => {
    if (!clickedDate) return;
    
    setSelectedDate(clickedDate);
    
    // Open dialog immediately on any click
    openAddEventDialog(clickedDate, clickedDate);
  };

  const openAddEventDialog = (startDate, endDate = null) => {
    const start = formatDateLocal(startDate);
    const end = endDate ? formatDateLocal(endDate) : start;
    
    setFormData({
      ...formData,
      startDate: start,
      endDate: end
    });
    setEditingEventId(null);
    setIsEditMode(true);
    setIsDialogOpen(true);
  };

  const handleAddEventClick = () => {
    if (selectedDate) {
      openAddEventDialog(selectedDate, selectedDate);
    } else {
      openAddEventDialog(new Date(), new Date());
    }
  };

  const formatDateLocal = (dateObj) => {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const handleSaveEvent = async () => {
    const payload = {
      title: formData.title || 'Event',
      date: formData.startDate,
      description: formData.description || '',
      category: formData.category || 'personal',
      time: formData.allDay ? '00:00' : formData.startTime,
      end_time: formData.allDay ? '23:59' : formData.endTime,
      location: formData.location || '',
      attendees: undefined,
      recurrence: formData.repeat === 'none' ? undefined : formData.repeat,
      timezone: undefined,
    };
    try {
      if (editingEventId) {
        const updated = await apiUpdateEvent(editingEventId, payload);
        setEvents(prev => prev.map(e => e.id === editingEventId ? {
          ...e,
          title: updated.title,
          type: updated.category || 'personal',
          date: updated.date,
          time: updated.time || '00:00',
          description: updated.description || '',
          color: getCategoryColor(updated.category || 'personal'),
          endDate: updated.end_time ? updated.date : null,
          endTime: updated.end_time || null,
          location: updated.location || '',
          allDay: !updated.time,
          repeat: updated.recurrence || 'none',
        } : e));
      } else {
        const created = await createEvent(payload);
        const newEvent = {
          id: created.id,
          title: created.title,
          type: created.category || 'personal',
          date: created.date,
          time: created.time || '00:00',
          description: created.description || '',
          color: getCategoryColor(created.category || 'personal'),
          endDate: created.end_time ? created.date : null,
          endTime: created.end_time || null,
          location: created.location || '',
          allDay: !created.time,
          reminder: formData.reminder,
          repeat: created.recurrence || 'none',
        };
        setEvents(prev => [...prev, newEvent]);
      }
      setIsDialogOpen(false);
      resetForm();
      setEditingEventId(null);
      setIsEditMode(true);
    } catch (e) {
      alert(e?.message || 'Failed to save event');
    }
  };

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      startDate: '',
      endDate: '',
      startTime: '09:00',
      endTime: '10:00',
      allDay: false,
      location: '',
      category: 'class',
      reminder: '15min',
      repeat: 'none'
    });
  };

  const openExistingEvent = (event) => {
    setFormData({
      title: event.title || '',
      description: event.description || '',
      startDate: event.date || '',
      endDate: event.endDate || event.date || '',
      startTime: event.time || '09:00',
      endTime: event.endTime || '10:00',
      allDay: !!event.allDay,
      location: event.location || '',
      category: event.type || 'personal',
      reminder: event.reminder || '15min',
      repeat: event.repeat || 'none',
    });
    setEditingEventId(event.id);
    setIsEditMode(false);
    setIsDialogOpen(true);
  };

  const handleDeleteEvent = async (id) => {
    try {
      await apiDeleteEvent(id);
      setEvents((prev) => prev.filter((e) => e.id !== id));
    } catch (e) {
      alert(e?.message || 'Failed to delete event');
    }
  };

  const onSelectFile = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    setIsExtracting(true);
    try {
      // 1) Upload file to backend
      const form = new FormData();
      form.append('file', file, file.name);
      const uploadRes = await fetch('http://127.0.0.1:8000/api/upload', {
        method: 'POST',
        body: form,
      });
      if (!uploadRes.ok) throw new Error(`Upload failed: ${uploadRes.status}`);

      // 2) Send the file itself to extraction endpoint (direct upload form)
      const extractForm = new FormData();
      extractForm.append('file', file, file.name);
      const extractRes = await fetch('http://127.0.0.1:8000/api/extract-events', {
        method: 'POST',
        body: extractForm,
      });
      if (!extractRes.ok) throw new Error(`Extract failed: ${extractRes.status}`);
      const extractData = await extractRes.json();
      const raw = (extractData?.events || []);
      // build preview rows with selection and editability
      const previewRows = raw.map((ev, idx) => {
        const id = `${events.length + idx + 1}`;
        const candidate = {
          id,
          title: ev.title || 'Event',
          type: ev.category || 'personal',
          date: ev.date,
          time: ev.time || '00:00',
          description: ev.description || '',
          color: getCategoryColor(ev.category || 'personal'),
          endDate: null,
          endTime: null,
          location: ev.location || '',
          attendees: Array.isArray(ev.attendees) ? ev.attendees.join(', ') : (ev.attendees || ''),
          allDay: !ev.time,
          reminder: 'none',
          repeat: ev.recurrence || 'none',
          duplicate: events.some(e => e.title.trim().toLowerCase() === (ev.title || 'Event').trim().toLowerCase() && e.date === ev.date),
          selected: true,
        };
        if (candidate.duplicate) candidate.selected = false;
        return candidate;
      });
      setExtractedPreview(previewRows);
      setIsPreviewOpen(true);

      // Also auto-add silently if you want immediate import (kept as preview-only now)
      const newEvents = raw.map((ev, idx) => ({
        id: `${events.length + idx + 1}`,
        title: ev.title || 'Event',
        type: ev.category || 'personal',
        date: ev.date,
        time: ev.time || '00:00',
        description: ev.description || (''),
        color: getCategoryColor(ev.category || 'personal'),
        endDate: null,
        endTime: null,
        location: ev.location || '',
        allDay: !ev.time,
        reminder: 'none',
        repeat: ev.recurrence || 'none',
      }));
      // Do not auto-add; let user confirm in preview
    } catch (err) {
      console.error(err);
      alert('Failed to extract events from document.');
    } finally {
      setIsExtracting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  

  // Custom Calendar Component
  const CustomCalendar = () => {
    const [viewMode, setViewMode] = useState('date'); // 'date' | 'month' | 'year'
    
    const getDaysInMonth = (date) => {
      const year = date.getFullYear();
      const month = date.getMonth();
      const firstDay = new Date(year, month, 1);
      const lastDay = new Date(year, month + 1, 0);
      const daysInMonth = lastDay.getDate();
      const startingDayOfWeek = firstDay.getDay();
      
      return { daysInMonth, startingDayOfWeek, year, month };
    };

    const { daysInMonth, startingDayOfWeek, year, month } = getDaysInMonth(visibleMonth);
    const days = [];
    
    // Previous month days
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(null);
    }
    
    // Current month days
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(new Date(year, month, i));
    }

    const handleMouseDown = (day, event) => {
      if (!day) return;
      event.preventDefault();
      setMouseDownTime(Date.now());
      setMouseDownPos({ x: event.clientX, y: event.clientY });
      setIsDragging(false);
      setDragStartDate(day);
      setDragEndDate(day);
      setSelectedDate(day);
    };

    const handleMouseEnter = (day) => {
      if (dragStartDate && day) {
        // Check if mouse has moved significantly
        const timeDiff = Date.now() - mouseDownTime;
        if (timeDiff > 100) { // After 100ms, consider it a drag
          setIsDragging(true);
          setDragEndDate(day);
        }
      }
    };

    const handleMouseUp = (event) => {
      event.preventDefault();
      
      if (isDragging && dragStartDate && dragEndDate) {
        // It was a drag
        setIsDragging(false);
        const start = dragStartDate < dragEndDate ? dragStartDate : dragEndDate;
        const end = dragStartDate < dragEndDate ? dragEndDate : dragStartDate;
        
        // Open dialog for date range
        if (start.toDateString() !== end.toDateString()) {
          openAddEventDialog(start, end);
        } else {
          // Single date drag, treat as click
          openAddEventDialog(start, start);
        }
        
        setDragStartDate(null);
        setDragEndDate(null);
      } else if (dragStartDate) {
        // It was a click (not dragged)
        openAddEventDialog(dragStartDate, dragStartDate);
        setDragStartDate(null);
        setDragEndDate(null);
      }
      
      setMouseDownTime(null);
      setMouseDownPos(null);
    };

    const goPrev = () => {
      if (viewMode === 'date') {
        setVisibleMonth(new Date(year, month - 1, 1));
      } else if (viewMode === 'month') {
        setVisibleMonth(new Date(year - 1, month, 1));
      } else {
        setVisibleMonth(new Date(year - 12, month, 1));
      }
    };

    const goNext = () => {
      if (viewMode === 'date') {
        setVisibleMonth(new Date(year, month + 1, 1));
      } else if (viewMode === 'month') {
        setVisibleMonth(new Date(year + 1, month, 1));
      } else {
        setVisibleMonth(new Date(year + 12, month, 1));
      }
    };

    const onHeadingClick = () => {
      if (viewMode === 'date') setViewMode('month');
      else if (viewMode === 'month') setViewMode('year');
      else setViewMode('date');
    };

    const renderMonthGrid = () => {
      const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
      return (
        <div className="grid grid-cols-3 gap-3">
          {months.map((m, idx) => (
            <div
              key={m}
              className="p-4 rounded-lg bg-white/5 hover:bg-white/10 text-white/80 text-center cursor-pointer"
              onClick={() => {
                setVisibleMonth(new Date(year, idx, 1));
                setViewMode('date');
              }}
            >
              {m}
            </div>
          ))}
        </div>
      );
    };

    const renderYearGrid = () => {
      const start = 1900;
      const end = 2100;
      const years = [];
      for (let y = start; y <= end; y++) years.push(y);
      return (
        <div className="grid grid-cols-7 gap-2">
          {years.map((y) => (
            <div
              key={y}
              className="p-3 rounded-lg bg-white/5 hover:bg-white/10 text-white/80 text-center cursor-pointer"
              onClick={() => {
                setVisibleMonth(new Date(y, month, 1));
                setViewMode('month');
              }}
            >
              {y}
            </div>
          ))}
        </div>
      );
    };

    const isInRange = (day) => {
      if (!isDragging || !dragStartDate || !dragEndDate || !day) return false;
      const start = dragStartDate < dragEndDate ? dragStartDate : dragEndDate;
      const end = dragStartDate < dragEndDate ? dragEndDate : dragStartDate;
      
      // Compare dates only (ignore time)
      const dayDate = new Date(day.getFullYear(), day.getMonth(), day.getDate());
      const startDate = new Date(start.getFullYear(), start.getMonth(), start.getDate());
      const endDate = new Date(end.getFullYear(), end.getMonth(), end.getDate());
      
      return dayDate >= startDate && dayDate <= endDate;
    };

    const isSelected = (day) => {
      if (!day) return false;
      return selectedDate && day.toDateString() === selectedDate.toDateString();
    };

    const isToday = (day) => {
      if (!day) return false;
      return day.toDateString() === new Date().toDateString();
    };

    return (
      <div className="w-full" onMouseUp={handleMouseUp}>
        {/* Month/Year Navigation */}
        <div className="flex items-center justify-between mb-4">
          <button
            onClick={goPrev}
            className="p-2 hover:bg-white/10 rounded-lg text-white transition-colors"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
              <path d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" />
            </svg>
          </button>
          <h2
            className="text-xl font-semibold text-white cursor-pointer select-none"
            onClick={onHeadingClick}
          >
            {viewMode === 'date' && visibleMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            {viewMode === 'month' && `${year}`}
            {viewMode === 'year' && `1900 – 2100`}
          </h2>
          <button
            onClick={goNext}
            className="p-2 hover:bg-white/10 rounded-lg text-white transition-colors"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
              <path d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" />
            </svg>
          </button>
        </div>

        {viewMode === 'date' && (
          <>
            {/* Weekday Headers */}
            <div className="grid grid-cols-7 gap-2 mb-2">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                <div key={day} className="text-center text-sm font-medium text-white/60 py-1">
                  {day}
                </div>
              ))}
            </div>

            {/* Calendar Grid (no aspect-square to reduce height) */}
            <div className="grid grid-cols-7 gap-2">
              {days.map((day, index) => {
                const dayEvents = day ? getEventsForDate(day) : [];
                const hasEvents = dayEvents.length > 0;
                
                return (
                  <TooltipProvider key={index}>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div
                          className={`
                            relative p-2 rounded-lg cursor-pointer transition-all duration-200 min-h-[70px]
                            ${!day ? 'invisible' : ''}
                            ${isSelected(day) ? 'bg-cyan-500 text-white ring-2 ring-cyan-400' : ''}
                            ${isInRange(day) ? 'bg-cyan-500/50 text-white' : ''}
                            ${isToday(day) && !isSelected(day) && !isInRange(day) ? 'bg-white/10 text-white ring-1 ring-white/20' : ''}
                            ${!isSelected(day) && !isInRange(day) && !isToday(day) ? 'bg-white/5 hover:bg-white/10 text-white/80' : ''}
                            ${isDragging ? 'select-none' : ''}
                          `}
                          onMouseDown={(e) => handleMouseDown(day, e)}
                          onMouseEnter={() => handleMouseEnter(day)}
                          onMouseUp={(e) => handleMouseUp(e)}
                        >
                          {day && (
                            <>
                              <div className="flex items-center justify-between pointer-events-none">
                                <div className="font-medium text-sm">{day.getDate()}</div>
                                {hasEvents && dayEvents[0] && (
                                  <div className="text-[10px] text-white/70 truncate max-w-[70%] ml-2">
                                    {dayEvents[0].title}
                                  </div>
                                )}
                              </div>
                              {hasEvents && (
                                <div className="absolute bottom-1 left-1/2 transform -translate-x-1/2 flex gap-1 pointer-events-none">
                                  {dayEvents.slice(0, 3).map((event, i) => (
                                    <div
                                      key={i}
                                      className="w-1.5 h-1.5 rounded-full"
                                      style={{ backgroundColor: event.color }}
                                    />
                                  ))}
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      </TooltipTrigger>
                      {day && hasEvents && (
                        <TooltipContent className="bg-[#1a1a1c] border-white/10 text-white">
                          <div className="space-y-1 max-w-xs">
                            {dayEvents.map((event) => (
                              <div key={event.id} className="text-xs">
                                <span className="font-semibold">{event.time}</span> - {event.title}
                              </div>
                            ))}
                          </div>
                        </TooltipContent>
                      )}
                    </Tooltip>
                  </TooltipProvider>
                );
              })}
            </div>
          </>
        )}

        {viewMode === 'month' && (
          <div className="mt-2">{renderMonthGrid()}</div>
        )}
        {viewMode === 'year' && (
          <div className="mt-2">{renderYearGrid()}</div>
        )}
      </div>
    );
  };

  return (
    <div className="p-8 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white mb-1">Academic Planner</h1>
          <p className="text-white/60">Manage your schedule and deadlines</p>
        </div>
        <div className="flex gap-3">
          <div className="relative">
            <input
              ref={fileInputRef}
              type="file"
              onChange={onSelectFile}
              className="hidden"
              accept=".pdf,.docx,.pptx,.txt,.jpg,.jpeg,.png"
            />
            <Button
              onClick={handleUploadDocument}
              variant="outline"
              disabled={isExtracting}
              className="bg-white/5 text-white border-white/10 hover:bg-white/10"
            >
              <Upload size={18} className="mr-2" />
              {isExtracting ? 'Extracting…' : 'Upload & Extract Dates'}
            </Button>
          </div>
          <Button
            onClick={handleAddEventClick}
            className="bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white"
          >
            <Plus size={18} className="mr-2" />
            Add Event
          </Button>
        </div>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Large Calendar */}
        <Card className="lg:col-span-3 bg-[#111113]/50 backdrop-blur-xl border-white/10">
          <CardContent className="p-8">
            <CustomCalendar />

            {/* Selected Date Events */}
            {selectedDateEvents.length > 0 && (
              <div className="mt-8 pt-6 border-t border-white/10">
                <h3 className="text-white font-semibold mb-4 flex items-center gap-2">
                  <CalendarIcon size={18} className="text-cyan-400" />
                  Events on {selectedDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                </h3>
                <div className="space-y-3">
                  {selectedDateEvents.map((event) => (
                    <div
                      key={event.id}
                      className="p-4 rounded-lg bg-white/5 hover:bg-white/10 transition-colors border border-white/5 cursor-pointer"
                      onClick={() => openExistingEvent(event)}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <h4 className="font-semibold text-white">{event.title}</h4>
                            <Badge className={`text-xs ${getEventTypeColor(event.type)}`}>
                              {event.type}
                            </Badge>
                          </div>
                          <p className="text-sm text-white/60">{event.description}</p>
                          <div className="flex items-center gap-1 mt-2 text-xs text-white/40">
                            <Clock size={12} />
                            <span>{event.time}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Upcoming Events List */}
        <Card className="bg-[#111113]/50 backdrop-blur-xl border-white/10">
          <CardContent className="p-6">
            <h3 className="text-white font-semibold mb-4">Upcoming Events</h3>
            <div className="space-y-3">
              {upcomingEvents.map((event) => (
                <div
                  key={event.id}
                  className="p-3 rounded-lg bg-white/5 hover:bg-white/10 transition-colors"
                >
                    <div className="flex items-start gap-3">
                    <div
                      className="w-1 h-full rounded-full mt-1"
                      style={{ backgroundColor: event.color }}
                    ></div>
                    <div className="flex-1 min-w-0 cursor-pointer" onClick={() => { const d = new Date(event.date); setSelectedDate(d); setVisibleMonth(new Date(d.getFullYear(), d.getMonth(), 1)); openExistingEvent(event); }}>
                      <h4 className="font-medium text-white text-sm truncate">{event.title}</h4>
                      <p className="text-xs text-white/60 mt-1">
                        {new Date(event.date).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric'
                        })}
                      </p>
                      <Badge className={`text-xs mt-2 ${getEventTypeColor(event.type)}`}>
                        {event.type}
                      </Badge>
                    </div>
                    <Button
                      variant="outline"
                      onClick={() => handleDeleteEvent(event.id)}
                      className="bg-white/5 border-white/10 text-white/60 hover:bg-white/10 px-2 py-1 h-auto"
                    >
                      <X size={14} />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Add Event Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={(open) => { setIsDialogOpen(open); if (!open) { setEditingEventId(null); setIsEditMode(true); } }}>
        <DialogContent className="bg-[#111113] border-white/10 text-white max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold">{editingEventId ? (isEditMode ? 'Edit Event' : 'View Event') : 'Add New Event'}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Event Title */}
            <div className="space-y-2">
              <Label htmlFor="title" className="text-white/80">
                Event Title <span className="text-red-400">*</span>
              </Label>
              <Input
                id="title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="Enter event title"
                className="bg-white/5 border-white/10 text-white placeholder:text-white/40"
                disabled={editingEventId && !isEditMode}
              />
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label htmlFor="description" className="text-white/80">
                Description / Notes
              </Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Add event details..."
                rows={3}
                className="bg-white/5 border-white/10 text-white placeholder:text-white/40"
                disabled={editingEventId && !isEditMode}
              />
            </div>

            {/* Date Range */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="startDate" className="text-white/80">
                  Start Date
                </Label>
                <Input
                  id="startDate"
                  type="date"
                  value={formData.startDate}
                  onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                  className="bg-white/5 border-white/10 text-white"
                  disabled={editingEventId && !isEditMode}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="endDate" className="text-white/80">
                  End Date
                </Label>
                <Input
                  id="endDate"
                  type="date"
                  value={formData.endDate}
                  onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                  className="bg-white/5 border-white/10 text-white"
                  disabled={editingEventId && !isEditMode}
                />
              </div>
            </div>

            {/* All Day Checkbox */}
            <div className="flex items-center space-x-2">
              <Checkbox
                id="allDay"
                checked={formData.allDay}
                onCheckedChange={(checked) => setFormData({ ...formData, allDay: checked })}
                disabled={editingEventId && !isEditMode}
              />
              <Label htmlFor="allDay" className="text-white/80 cursor-pointer">
                All Day Event
              </Label>
            </div>

            {/* Time Range (if not all day) */}
            {!formData.allDay && (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="startTime" className="text-white/80 flex items-center gap-2">
                    <Clock size={14} />
                    Start Time
                  </Label>
                  <Input
                    id="startTime"
                    type="time"
                    value={formData.startTime}
                    onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                    className="bg-white/5 border-white/10 text-white"
                    disabled={editingEventId && !isEditMode}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="endTime" className="text-white/80 flex items-center gap-2">
                    <Clock size={14} />
                    End Time
                  </Label>
                  <Input
                    id="endTime"
                    type="time"
                    value={formData.endTime}
                    onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                    className="bg-white/5 border-white/10 text-white"
                    disabled={editingEventId && !isEditMode}
                  />
                </div>
              </div>
            )}

            {/* Location */}
            <div className="space-y-2">
              <Label htmlFor="location" className="text-white/80 flex items-center gap-2">
                <MapPin size={14} />
                Location
              </Label>
              <Input
                id="location"
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                placeholder="Add location"
                className="bg-white/5 border-white/10 text-white placeholder:text-white/40"
                disabled={editingEventId && !isEditMode}
              />
            </div>

            {/* Category */}
            <div className="space-y-2">
              <Label htmlFor="category" className="text-white/80 flex items-center gap-2">
                <Tag size={14} />
                Category / Tag
              </Label>
              <Select value={formData.category} onValueChange={(value) => setFormData({ ...formData, category: value })}>
                <SelectTrigger className={`bg-white/5 border-white/10 text-white ${editingEventId && !isEditMode ? 'pointer-events-none opacity-60' : ''}`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#1a1a1c] border-white/10 text-white">
                  <SelectItem value="class">Class</SelectItem>
                  <SelectItem value="exam">Exam</SelectItem>
                  <SelectItem value="assignment">Assignment</SelectItem>
                  <SelectItem value="study">Study</SelectItem>
                  <SelectItem value="work">Work</SelectItem>
                  <SelectItem value="personal">Personal</SelectItem>
                  <SelectItem value="holiday">Holiday</SelectItem>
                  <SelectItem value="birthday">Birthday</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Reminder */}
            <div className="space-y-2">
              <Label htmlFor="reminder" className="text-white/80 flex items-center gap-2">
                <Bell size={14} />
                Reminder
              </Label>
              <Select value={formData.reminder} onValueChange={(value) => setFormData({ ...formData, reminder: value })}>
                <SelectTrigger className={`bg-white/5 border-white/10 text-white ${editingEventId && !isEditMode ? 'pointer-events-none opacity-60' : ''}`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#1a1a1c] border-white/10 text-white">
                  <SelectItem value="none">No reminder</SelectItem>
                  <SelectItem value="5min">5 minutes before</SelectItem>
                  <SelectItem value="15min">15 minutes before</SelectItem>
                  <SelectItem value="30min">30 minutes before</SelectItem>
                  <SelectItem value="1hour">1 hour before</SelectItem>
                  <SelectItem value="1day">1 day before</SelectItem>
                  <SelectItem value="1week">1 week before</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Recurrence */}
            <div className="space-y-2">
              <Label htmlFor="repeat" className="text-white/80 flex items-center gap-2">
                <Repeat size={14} />
                Repeat / Recurrence
              </Label>
              <Select value={formData.repeat} onValueChange={(value) => setFormData({ ...formData, repeat: value })}>
                <SelectTrigger className={`bg-white/5 border-white/10 text-white ${editingEventId && !isEditMode ? 'pointer-events-none opacity-60' : ''}`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#1a1a1c] border-white/10 text-white">
                  <SelectItem value="none">Does not repeat</SelectItem>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="biweekly">Bi-weekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="yearly">Yearly</SelectItem>
                  <SelectItem value="weekdays">Every weekday (Mon-Fri)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsDialogOpen(false);
                resetForm();
                setEditingEventId(null);
                setIsEditMode(true);
              }}
              className="bg-white/5 border-white/10 text-white hover:bg-white/10"
            >
              {editingEventId ? 'Close' : 'Cancel'}
            </Button>
            {editingEventId ? (
              isEditMode ? (
                <Button
                  onClick={handleSaveEvent}
                  disabled={!formData.title}
                  className="bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white"
                >
                  Save Changes
                </Button>
              ) : (
                <Button
                  onClick={() => setIsEditMode(true)}
                  className="bg-white/10 border-white/10 text-white hover:bg-white/20"
                >
                  Edit
                </Button>
              )
            ) : (
              <Button
                onClick={handleSaveEvent}
                disabled={!formData.title}
                className="bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white"
              >
                Save Event
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Extraction Preview Dialog */}
      <Dialog open={isPreviewOpen} onOpenChange={setIsPreviewOpen}>
        <DialogContent className="bg-[#111113] border-white/10 text-white max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold">Review Extracted Events</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="text-sm text-white/60">
              Select which events to add. Duplicates are unselected by default.
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-white/70">
                  <tr>
                    <th className="p-2 text-left">Add</th>
                    <th className="p-2 text-left">Title</th>
                    <th className="p-2 text-left">Date</th>
                    <th className="p-2 text-left">Time</th>
                    <th className="p-2 text-left">Location</th>
                    <th className="p-2 text-left">Attendees</th>
                    <th className="p-2 text-left">Duplicate</th>
                  </tr>
                </thead>
                <tbody>
                  {extractedPreview.map((row, idx) => (
                    <tr key={row.id} className="border-t border-white/10">
                      <td className="p-2">
                        <Checkbox
                          checked={row.selected}
                          onCheckedChange={(v) => {
                            const val = Boolean(v);
                            setExtractedPreview((prev) => prev.map((r, i) => i === idx ? { ...r, selected: val } : r));
                          }}
                        />
                      </td>
                      <td className="p-2">
                        <Input
                          value={row.title}
                          onChange={(e) => setExtractedPreview((prev) => prev.map((r, i) => i === idx ? { ...r, title: e.target.value } : r))}
                          className="bg-white/5 border-white/10 text-white h-8"
                        />
                      </td>
                      <td className="p-2">
                        <Input
                          type="date"
                          value={row.date}
                          onChange={(e) => setExtractedPreview((prev) => prev.map((r, i) => i === idx ? { ...r, date: e.target.value } : r))}
                          className="bg-white/5 border-white/10 text-white h-8"
                        />
                      </td>
                      <td className="p-2">
                        <Input
                          placeholder="HH:MM"
                          value={row.time || ''}
                          onChange={(e) => setExtractedPreview((prev) => prev.map((r, i) => i === idx ? { ...r, time: e.target.value, allDay: !e.target.value } : r))}
                          className="bg-white/5 border-white/10 text-white h-8"
                        />
                      </td>
                      <td className="p-2">
                        <Input
                          value={row.location}
                          onChange={(e) => setExtractedPreview((prev) => prev.map((r, i) => i === idx ? { ...r, location: e.target.value } : r))}
                          className="bg-white/5 border-white/10 text-white h-8"
                        />
                      </td>
                      <td className="p-2">
                        <Input
                          value={row.attendees}
                          onChange={(e) => setExtractedPreview((prev) => prev.map((r, i) => i === idx ? { ...r, attendees: e.target.value } : r))}
                          className="bg-white/5 border-white/10 text-white h-8"
                        />
                      </td>
                      <td className="p-2">
                        {row.duplicate && <Badge className="text-xs bg-yellow-500/20 text-yellow-400 border-yellow-500/30">Duplicate</Badge>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsPreviewOpen(false)}
              className="bg-white/5 border-white/10 text-white hover:bg-white/10"
            >
              Close
            </Button>
            <Button
              variant="outline"
              onClick={() => setExtractedPreview((prev) => prev.map((r) => ({ ...r, selected: true })))}
              className="bg-white/5 border-white/10 text-white hover:bg-white/10"
            >
              Select All
            </Button>
            <Button
              onClick={() => {
                const toAdd = extractedPreview.filter(r => r.selected).map((r) => ({
                  id: `${events.length + 1 + Math.random()}`,
                  title: r.title,
                  type: r.type,
                  date: r.date,
                  time: r.time || '00:00',
                  description: r.description,
                  color: getCategoryColor(r.type),
                  endDate: r.endDate,
                  endTime: r.endTime,
                  location: r.location,
                  allDay: !r.time,
                  reminder: 'none',
                  repeat: r.repeat || 'none',
                }));
                if (toAdd.length) setEvents((prev) => [...prev, ...toAdd]);
                setIsPreviewOpen(false);
              }}
              className="bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white"
            >
              Add Selected
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Planner;
