import taskStore from './store/taskStore.js';
import { renderNavbar } from './components/renderNavbar.js';
import { renderTaskList } from './components/renderTaskList.js';
import { renderWaterGlass } from './components/renderWaterGlass.js';
import { renderAddControl } from './components/renderAddControl.js';
import { createWaterEngine } from './water/waterEngine.js';

function initApp() {
  const navbarRoot = document.getElementById('navbar-root');
  const taskListRoot = document.getElementById('task-list-root');
  const waterGlassRoot = document.getElementById('water-glass-root');
  const addControlRoot = document.getElementById('add-control-root');
  const taskModal = document.getElementById('task-modal');
  const confirmModal = document.getElementById('confirm-modal');

  const initialTasks = taskStore.getTasks();
  const initialPercentage = taskStore.getWaterPercentage();

  let knownTaskIds = new Set(initialTasks.map((task) => task.id));

  let pendingWaterReason = 'none';

  renderNavbar(navbarRoot);

  const waterGlass = renderWaterGlass(waterGlassRoot, {
    initialPercentage,
  });

  const waterEngine = createWaterEngine(waterGlass.canvas, {
    initialPercentage,
  });

  const taskList = renderTaskList({
    container: taskListRoot,
    confirmModalElement: confirmModal,
    onToggleTask: (id) => {
      const targetTask = taskStore.getTasks().find((item) => item.id === id);
      if (!targetTask) {
        return;
      }
      pendingWaterReason = targetTask.completed ? 'uncomplete' : 'complete';
      taskStore.toggleTask(id);
    },
    onUpdateTask: (id, updates) => {
      pendingWaterReason = 'none';
      return Boolean(taskStore.updateTask(id, updates));
    },
    onDeleteTask: (id) => {
      pendingWaterReason = 'delete';
      taskStore.deleteTask(id);
    },
    onReorderTask: (sourceId, targetId) => {
      pendingWaterReason = 'none';
      taskStore.reorderTasks(sourceId, targetId);
    },
  });

  renderAddControl({
    buttonContainer: addControlRoot,
    modalElement: taskModal,
    onAddTask: ({ title, priority }) => {
      pendingWaterReason = 'add';
      const created = taskStore.addTask({ title, priority });
      if (!created) {
        pendingWaterReason = 'none';
        return false;
      }
      return true;
    },
  });

  function syncUI(tasks, { animateNew = false, reason = 'none' } = {}) {
    let animateTaskId;
    if (animateNew) {
      const newlyAdded = tasks.find((task) => !knownTaskIds.has(task.id));
      if (newlyAdded) {
        animateTaskId = newlyAdded.id;
      }
    }

    knownTaskIds = new Set(tasks.map((task) => task.id));

    const nextPercentage = taskStore.getWaterPercentage();

    taskList.render(tasks, { animateTaskId });
    waterGlass.updatePercentage(nextPercentage);
    waterEngine.setLevel(nextPercentage, { reason });
  }

  taskStore.subscribe((tasks) => {
    const reason = pendingWaterReason;
    pendingWaterReason = 'none';
    syncUI(tasks, { animateNew: true, reason });
  });

  syncUI(initialTasks, { animateNew: false, reason: 'init' });
}

initApp();
