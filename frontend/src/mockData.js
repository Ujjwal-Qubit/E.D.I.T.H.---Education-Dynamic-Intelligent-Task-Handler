// Mock data for E.D.I.T.H. application

export const mockUser = {
  id: '1',
  name: 'Alex Thompson',
  email: 'alex.thompson@student.edu',
  birthday: '2003-05-15',
  avatar: null,
  deepReasoningUsed: 2,
  deepReasoningLimit: 5,
  streak: 7,
  totalStudyHours: 145
};

export const mockEvents = [
  {
    id: '1',
    title: 'Machine Learning Midterm',
    type: 'exam',
    date: '2025-07-25',
    time: '14:00',
    description: 'Chapters 1-6, Focus on Neural Networks',
    color: '#EF4444'
  },
  {
    id: '2',
    title: 'Data Structures Lab',
    type: 'class',
    date: '2025-07-18',
    time: '10:00',
    description: 'Binary Trees Implementation',
    color: '#3B82F6'
  },
  {
    id: '3',
    title: 'Research Paper Due',
    type: 'assignment',
    date: '2025-07-22',
    time: '23:59',
    description: 'AI Ethics Paper - 3000 words',
    color: '#F59E0B'
  },
  {
    id: '4',
    title: 'Summer Break Starts',
    type: 'holiday',
    date: '2025-07-30',
    time: '00:00',
    description: 'End of semester',
    color: '#10B981'
  },
  {
    id: '5',
    title: 'Birthday',
    type: 'birthday',
    date: '2025-05-15',
    time: '00:00',
    description: 'Your special day!',
    color: '#8B5CF6'
  }
];

export const mockDocumentCategories = [
  {
    id: 'cat1',
    name: 'Computer Science',
    subcategories: [
      { id: 'sub1', name: 'Machine Learning', parentId: 'cat1' },
      { id: 'sub2', name: 'Data Structures', parentId: 'cat1' },
      { id: 'sub3', name: 'Algorithms', parentId: 'cat1' }
    ]
  },
  {
    id: 'cat2',
    name: 'Mathematics',
    subcategories: [
      { id: 'sub4', name: 'Calculus', parentId: 'cat2' },
      { id: 'sub5', name: 'Linear Algebra', parentId: 'cat2' }
    ]
  },
  {
    id: 'cat3',
    name: 'Research Papers',
    subcategories: []
  },
  {
    id: 'private',
    name: 'Private Vault',
    isPrivate: true,
    subcategories: []
  }
];

export const mockDocuments = [
  {
    id: 'doc1',
    name: 'Neural Networks Lecture Notes.pdf',
    category: 'sub1',
    uploadDate: '2025-07-10',
    size: '2.4 MB',
    isPrivate: false
  },
  {
    id: 'doc2',
    name: 'Binary Tree Implementation.pdf',
    category: 'sub2',
    uploadDate: '2025-07-12',
    size: '1.8 MB',
    isPrivate: false
  },
  {
    id: 'doc3',
    name: 'Calculus Assignment 5.pdf',
    category: 'sub4',
    uploadDate: '2025-07-08',
    size: '890 KB',
    isPrivate: false
  },
  {
    id: 'doc4',
    name: 'Personal Journal.pdf',
    category: 'private',
    uploadDate: '2025-07-15',
    size: '456 KB',
    isPrivate: true
  }
];

export const mockChatHistory = [
  {
    id: 'msg1',
    role: 'user',
    content: 'Explain the backpropagation algorithm',
    timestamp: '2025-07-16T10:30:00',
    usedDeepReasoning: false
  },
  {
    id: 'msg2',
    role: 'assistant',
    content: 'Backpropagation is a supervised learning algorithm used to train neural networks. It works by calculating the gradient of the loss function with respect to each weight by the chain rule, computing the gradient one layer at a time, iterating backward from the last layer to avoid redundant calculations.',
    timestamp: '2025-07-16T10:30:15',
    usedDeepReasoning: false
  },
  {
    id: 'msg3',
    role: 'user',
    content: 'Can you help me with my binary tree assignment?',
    timestamp: '2025-07-16T11:45:00',
    usedDeepReasoning: false
  },
  {
    id: 'msg4',
    role: 'assistant',
    content: 'Of course! I can help you with your binary tree assignment. What specific aspect are you working on - insertion, deletion, traversal, or something else?',
    timestamp: '2025-07-16T11:45:05',
    usedDeepReasoning: false
  }
];

export const mockProductivitySessions = [
  {
    id: 'session1',
    date: '2025-07-16',
    focusTime: 120,
    breaks: 3,
    tasksCompleted: 5,
    rating: 4
  },
  {
    id: 'session2',
    date: '2025-07-15',
    focusTime: 90,
    breaks: 2,
    tasksCompleted: 3,
    rating: 3
  },
  {
    id: 'session3',
    date: '2025-07-14',
    focusTime: 150,
    breaks: 4,
    tasksCompleted: 7,
    rating: 5
  }
];

export const mockTodos = [
  {
    id: 'todo1',
    text: 'Review ML midterm notes',
    completed: false,
    priority: 'high'
  },
  {
    id: 'todo2',
    text: 'Complete Data Structures lab',
    completed: true,
    priority: 'high'
  },
  {
    id: 'todo3',
    text: 'Read research paper on transformers',
    completed: false,
    priority: 'medium'
  },
  {
    id: 'todo4',
    text: 'Practice coding problems',
    completed: false,
    priority: 'low'
  }
];

export const mockAchievements = [
  { id: 'ach1', name: '7-Day Streak', unlocked: true, icon: 'flame' },
  { id: 'ach2', name: '100 Hours', unlocked: true, icon: 'clock' },
  { id: 'ach3', name: 'Early Bird', unlocked: false, icon: 'sunrise' },
  { id: 'ach4', name: 'Night Owl', unlocked: true, icon: 'moon' }
];
