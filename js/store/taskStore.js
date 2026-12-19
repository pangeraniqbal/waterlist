import { sanitizeTaskTitle } from '../utils/sanitize.js';

const STORAGE_KEY = 'water_todo_v1';
const STORAGE_VERSION = 1;

const listeners = new Set();

let tasks = loadTasksFromStorage();

function generateTaskId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  const timestamp = Date.now().toString(36);
  const randomPart = Math.random().toString(36).slice(2, 10);
  return `task-${timestamp}-${randomPart}`;
}

function cloneTask(task) {
  return {
    id: task.id,
    title: task.title,
    priority: task.priority,
    completed: task.completed,
    order: task.order,
  };
}

function compareTasks(a, b) {
  if (a.priority !== b.priority) {
    return a.priority ? -1 : 1;
  }

  return a.order - b.order;
}

function normalizeTaskOrders(list) {
  const priorityGroup = list
    .filter((item) => item.priority)
    .sort((a, b) => a.order - b.order);

  const regularGroup = list
    .filter((item) => !item.priority)
    .sort((a, b) => a.order - b.order);

  const reindexedPriority = priorityGroup.map((item, index) => ({
    ...item,
    order: index,
  }));

  const reindexedRegular = regularGroup.map((item, index) => ({
    ...item,
    order: index,
  }));

  return [...reindexedPriority, ...reindexedRegular];
}

function parseStoredTask(raw, fallbackOrder, seenIds) {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const candidate = raw;
  const rawId = typeof candidate.id === 'string' ? candidate.id.trim() : '';
  if (!rawId || seenIds.has(rawId)) {
    return null;
  }

  const cleanTitle = sanitizeTaskTitle(candidate.title);
  if (!cleanTitle) {
    return null;
  }

  const orderValue = Number(candidate.order);
  const safeOrder = Number.isFinite(orderValue) ? orderValue : fallbackOrder;

  seenIds.add(rawId);

  return {
    id: rawId,
    title: cleanTitle,
    priority: Boolean(candidate.priority),
    completed: Boolean(candidate.completed),
    order: safeOrder,
  };
}

function loadTasksFromStorage() {
  try {
    if (typeof localStorage === 'undefined') {
      return [];
    }

    const rawJson = localStorage.getItem(STORAGE_KEY);
    if (!rawJson) {
      return [];
    }

    const parsed = JSON.parse(rawJson);
    const rawList = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray(parsed.tasks)
        ? parsed.tasks
        : [];

    const seenIds = new Set();
    const validTasks = [];

    for (let i = 0; i < rawList.length; i += 1) {
      const validTask = parseStoredTask(rawList[i], i, seenIds);
      if (validTask) {
        validTasks.push(validTask);
      }
    }

    return normalizeTaskOrders(validTasks);
  } catch {
    return [];
  }
}

function saveTasksToStorage(nextTasks) {
  try {
    if (typeof localStorage === 'undefined') {
      return false;
    }

    const payload = {
      version: STORAGE_VERSION,
      tasks: nextTasks.map(cloneTask),
    };

    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

function commitTasks(nextTasks) {
  tasks = normalizeTaskOrders(nextTasks);
  saveTasksToStorage(tasks);

  const snapshot = getTasks();
  listeners.forEach((listener) => {
    try {
      listener(snapshot);
    } catch {

    }
  });
}

export function getTasks() {
  return [...tasks].sort(compareTasks).map(cloneTask);
}

export function addTask({ title, priority = false } = {}) {
  const cleanTitle = sanitizeTaskTitle(title);
  if (!cleanTitle) {
    return null;
  }

  const isPriority = Boolean(priority);
  const groupCount = tasks.filter((item) => item.priority === isPriority).length;

  const newTask = {
    id: generateTaskId(),
    title: cleanTitle,
    priority: isPriority,
    completed: false,
    order: groupCount,
  };

  commitTasks([...tasks, newTask]);

  const saved = tasks.find((item) => item.id === newTask.id);
  return saved ? cloneTask(saved) : cloneTask(newTask);
}

export function updateTask(id, updates = {}) {
  if (typeof id !== 'string' || !id) {
    return null;
  }

  const existing = tasks.find((item) => item.id === id);
  if (!existing) {
    return null;
  }

  let nextTitle = existing.title;
  if (updates.title !== undefined) {
    const cleanTitle = sanitizeTaskTitle(updates.title);
    if (!cleanTitle) {
      return null;
    }
    nextTitle = cleanTitle;
  }

  const nextPriority =
    updates.priority !== undefined ? Boolean(updates.priority) : existing.priority;
  const groupChanged = nextPriority !== existing.priority;

  const targetGroupCount = groupChanged
    ? tasks.filter((item) => item.priority === nextPriority && item.id !== id).length
    : existing.order;

  const nextTasks = tasks.map((item) => {
    if (item.id !== id) {
      return item;
    }

    return {
      ...item,
      title: nextTitle,
      priority: nextPriority,
      order: groupChanged ? targetGroupCount : item.order,
    };
  });

  commitTasks(nextTasks);

  const updated = tasks.find((item) => item.id === id);
  return updated ? cloneTask(updated) : null;
}

export function toggleTask(id) {
  if (typeof id !== 'string' || !id) {
    return null;
  }

  const existing = tasks.find((item) => item.id === id);
  if (!existing) {
    return null;
  }

  const nextTasks = tasks.map((item) =>
    item.id === id ? { ...item, completed: !item.completed } : item
  );

  commitTasks(nextTasks);

  const toggled = tasks.find((item) => item.id === id);
  return toggled ? cloneTask(toggled) : null;
}

export function deleteTask(id) {
  if (typeof id !== 'string' || !id) {
    return false;
  }

  const exists = tasks.some((item) => item.id === id);
  if (!exists) {
    return false;
  }

  const nextTasks = tasks.filter((item) => item.id !== id);
  commitTasks(nextTasks);
  return true;
}

export function reorderTasks(sourceId, targetId) {
  if (!sourceId || !targetId || sourceId === targetId) {
    return false;
  }

  const sourceTask = tasks.find((item) => item.id === sourceId);
  const targetTask = tasks.find((item) => item.id === targetId);

  if (!sourceTask || !targetTask) {
    return false;
  }

  if (sourceTask.priority !== targetTask.priority) {
    return false;
  }

  const isPriorityGroup = sourceTask.priority;
  const sameGroup = tasks
    .filter((item) => item.priority === isPriorityGroup)
    .sort((a, b) => a.order - b.order);
  const otherGroup = tasks.filter((item) => item.priority !== isPriorityGroup);

  const sourceIndex = sameGroup.findIndex((item) => item.id === sourceId);
  const targetIndex = sameGroup.findIndex((item) => item.id === targetId);

  if (sourceIndex === -1 || targetIndex === -1) {
    return false;
  }

  const reorderedGroup = [...sameGroup];
  const [movedTask] = reorderedGroup.splice(sourceIndex, 1);
  reorderedGroup.splice(targetIndex, 0, movedTask);

  const reindexedGroup = reorderedGroup.map((item, index) => ({
    ...item,
    order: index,
  }));

  commitTasks([...otherGroup, ...reindexedGroup]);
  return true;
}

export function getWaterPercentage() {
  if (tasks.length === 0) {
    return 0;
  }

  const completedCount = tasks.reduce(
    (count, item) => (item.completed ? count + 1 : count),
    0
  );

  const percentage = Math.round((completedCount / tasks.length) * 100);
  return Math.max(0, Math.min(100, percentage));
}

export function getTaskStats() {
  const total = tasks.length;
  const completed = tasks.reduce(
    (count, item) => (item.completed ? count + 1 : count),
    0
  );

  return {
    total,
    completed,
    percentage: getWaterPercentage(),
  };
}

export function subscribe(listener) {
  if (typeof listener !== 'function') {
    return () => {};
  }

  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export default {
  getTasks,
  addTask,
  updateTask,
  toggleTask,
  deleteTask,
  reorderTasks,
  getWaterPercentage,
  getTaskStats,
  subscribe,
};
