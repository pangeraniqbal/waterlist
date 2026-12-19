import {
  animateModalClose,
  animateModalOpen,
  animateTaskEnter,
  animateTaskRemove,
} from '../animations/uiMotion.js';
import { createIcon } from '../utils/icons.js';
import { MAX_TASK_TITLE_LENGTH, setSafeText, validateTaskTitle } from '../utils/sanitize.js';

const DRAG_ACTIVATION_PX = 5;
const AUTO_SCROLL_EDGE_PX = 44;
const AUTO_SCROLL_SPEED_PX = 7;

function createDeleteConfirmController(modalElement) {
  if (!modalElement) {
    return {
      askConfirm: (_title, onConfirm) => onConfirm(),
    };
  }

  modalElement.replaceChildren();

  const panel = document.createElement('div');
  panel.className = 'neu-raised-lg rounded-3xl p-6 w-[min(90vw,360px)] space-y-5';

  const body = document.createElement('div');
  body.className = 'space-y-1.5';

  const titleEl = document.createElement('h2');
  titleEl.id = 'confirm-modal-title';
  titleEl.className = 'text-base font-bold text-inkBlue';
  setSafeText(titleEl, 'Hapus tugas ini?');

  const taskNameEl = document.createElement('p');
  taskNameEl.className = 'text-sm text-mutedBlue break-words leading-relaxed';

  body.append(titleEl, taskNameEl);

  const actions = document.createElement('div');
  actions.className = 'flex items-center justify-end gap-3';

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'neu-btn rounded-xl px-4 py-2 text-sm font-semibold text-mutedBlue';
  setSafeText(cancelBtn, 'Batal');

  const deleteBtn = document.createElement('button');
  deleteBtn.type = 'button';
  deleteBtn.className = 'neu-btn neu-btn-accent rounded-xl px-4 py-2 text-sm font-bold';
  setSafeText(deleteBtn, 'Hapus');

  actions.append(cancelBtn, deleteBtn);
  panel.append(body, actions);
  modalElement.appendChild(panel);

  let pendingCallback = null;
  let isClosing = false;

  function closeDialog(afterClose) {
    if (!modalElement.open || isClosing) {
      return;
    }

    isClosing = true;
    animateModalClose(panel, () => {
      isClosing = false;
      if (modalElement.open) {
        modalElement.close();
      }
      if (typeof afterClose === 'function') {
        afterClose();
      }
    });
  }

  cancelBtn.addEventListener('click', () => {
    pendingCallback = null;
    closeDialog();
  });

  deleteBtn.addEventListener('click', () => {
    const callback = pendingCallback;
    pendingCallback = null;
    closeDialog(() => {
      if (callback) {
        callback();
      }
    });
  });

  modalElement.addEventListener('click', (event) => {
    if (event.target === modalElement) {
      pendingCallback = null;
      closeDialog();
    }
  });

  modalElement.addEventListener('cancel', (event) => {
    event.preventDefault();
    pendingCallback = null;
    closeDialog();
  });

  return {
    askConfirm(taskTitle, onConfirm) {
      isClosing = false;
      pendingCallback = onConfirm;
      setSafeText(taskNameEl, taskTitle);

      if (!modalElement.open) {
        modalElement.showModal();
      }

      animateModalOpen(panel);

      requestAnimationFrame(() => {
        deleteBtn.focus();
      });
    },
  };
}

function attachGroupDragAndDrop({ scrollContainer, isEditing, onReorder }) {

  let dragState = null;

  function getSiblingCards(listEl, placeholderEl) {
    return Array.from(listEl.children).filter(
      (child) => child !== placeholderEl && child.classList.contains('task-card')
    );
  }

  function animateSiblingFlip(siblings, prevTops) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    siblings.forEach((card) => {
      const prevTop = prevTops.get(card);
      if (prevTop === undefined) {
        return;
      }

      const nextTop = card.getBoundingClientRect().top;
      const deltaY = prevTop - nextTop;
      if (Math.abs(deltaY) < 1) {
        return;
      }

      card.style.transition = 'none';
      card.style.transform = `translate3d(0, ${deltaY}px, 0)`;

      void card.offsetHeight;

      card.style.transition = 'transform 170ms cubic-bezier(0.22, 1, 0.36, 1)';
      card.style.transform = 'translate3d(0, 0, 0)';

      const clearInline = () => {
        card.style.transition = '';
        card.style.transform = '';
      };

      card.addEventListener('transitionend', clearInline, { once: true });
      window.setTimeout(clearInline, 210);
    });
  }

  function updatePlaceholderPosition(pointerY) {
    if (!dragState || !dragState.active || !dragState.placeholderEl) {
      return;
    }

    const { listEl, placeholderEl } = dragState;
    const siblings = getSiblingCards(listEl, placeholderEl);
    if (siblings.length === 0) {
      return;
    }

    const prevTops = new Map();
    siblings.forEach((card) => {
      prevTops.set(card, card.getBoundingClientRect().top);
    });

    let insertBeforeEl = null;
    for (let i = 0; i < siblings.length; i += 1) {
      const rect = siblings[i].getBoundingClientRect();
      const midpoint = rect.top + rect.height / 2;
      if (pointerY < midpoint) {
        insertBeforeEl = siblings[i];
        break;
      }
    }

    const currentNext = placeholderEl.nextElementSibling;
    if (insertBeforeEl === currentNext) {
      return;
    }

    if (insertBeforeEl) {
      listEl.insertBefore(placeholderEl, insertBeforeEl);
    } else {
      listEl.appendChild(placeholderEl);
    }

    animateSiblingFlip(siblings, prevTops);
  }

  function updateFloatingPosition() {
    if (!dragState || !dragState.active || !dragState.floatingEl) {
      return;
    }

    const { floatingEl, listEl, cardRect, startX, latestX, latestY, offsetY } = dragState;
    const listRect = listEl.getBoundingClientRect();
    const containerRect = scrollContainer.getBoundingClientRect();

    const minTop = Math.max(listRect.top - 10, containerRect.top - 8);
    const maxTop = Math.max(
      minTop,
      Math.min(listRect.bottom - cardRect.height + 10, containerRect.bottom - cardRect.height + 8)
    );
    const rawTop = latestY - offsetY;
    const clampedTop = Math.max(minTop, Math.min(maxTop, rawTop));

    const deltaX = (latestX - startX) * 0.12;
    const deltaY = clampedTop - cardRect.top;

    floatingEl.style.transform = `translate3d(${deltaX}px, ${deltaY}px, 0) scale(1.02)`;
    return clampedTop + cardRect.height / 2;
  }

  function runAutoScroll() {
    if (!dragState || !dragState.active) {
      return;
    }

    const containerRect = scrollContainer.getBoundingClientRect();
    const pointerY = dragState.latestY;

    if (pointerY < containerRect.top + AUTO_SCROLL_EDGE_PX) {
      scrollContainer.scrollTop -= AUTO_SCROLL_SPEED_PX;
      const centerY = updateFloatingPosition();
      updatePlaceholderPosition(centerY ?? pointerY);
    } else if (pointerY > containerRect.bottom - AUTO_SCROLL_EDGE_PX) {
      scrollContainer.scrollTop += AUTO_SCROLL_SPEED_PX;
      const centerY = updateFloatingPosition();
      updatePlaceholderPosition(centerY ?? pointerY);
    }

    dragState.autoScrollRaf = window.requestAnimationFrame(runAutoScroll);
  }

  function activateDrag() {
    if (!dragState || dragState.active) {
      return;
    }

    const { sourceCard, listEl, cardRect } = dragState;

    const floatingEl = sourceCard.cloneNode(true);
    floatingEl.classList.add('is-dragging');
    floatingEl.style.left = `${cardRect.left}px`;
    floatingEl.style.top = `${cardRect.top}px`;
    floatingEl.style.width = `${cardRect.width}px`;
    floatingEl.style.height = `${cardRect.height}px`;
    floatingEl.setAttribute('aria-hidden', 'true');

    const placeholderEl = document.createElement('li');
    placeholderEl.className = 'drag-placeholder';
    placeholderEl.style.height = `${cardRect.height}px`;
    placeholderEl.setAttribute('aria-hidden', 'true');

    listEl.insertBefore(placeholderEl, sourceCard);
    sourceCard.remove();

    listEl.classList.add('is-drop-target');
    document.body.classList.add('is-dnd-active');
    document.body.appendChild(floatingEl);

    dragState.active = true;
    dragState.floatingEl = floatingEl;
    dragState.placeholderEl = placeholderEl;

    const centerY = updateFloatingPosition();
    updatePlaceholderPosition(centerY ?? dragState.latestY);
    dragState.autoScrollRaf = window.requestAnimationFrame(runAutoScroll);
  }

  function finishDrag(cancelled) {
    if (!dragState) {
      return;
    }

    const state = dragState;
    dragState = null;

    window.removeEventListener('pointermove', handlePointerMove);
    window.removeEventListener('pointerup', handlePointerUp);
    window.removeEventListener('pointercancel', handlePointerCancel);

    if (state.autoScrollRaf) {
      window.cancelAnimationFrame(state.autoScrollRaf);
    }

    if (!state.active) {
      return;
    }

    const { listEl, placeholderEl, floatingEl, sourceCard, initialGroupIds, initialSourceIndex } =
      state;

    let finalSlotIndex = initialSourceIndex;
    if (placeholderEl && placeholderEl.parentElement === listEl) {
      finalSlotIndex = Array.from(listEl.children).indexOf(placeholderEl);
      listEl.insertBefore(sourceCard, placeholderEl);
      placeholderEl.remove();
    }

    if (floatingEl) {
      floatingEl.remove();
    }

    listEl.classList.remove('is-drop-target');
    document.body.classList.remove('is-dnd-active');

    if (
      !cancelled &&
      finalSlotIndex >= 0 &&
      finalSlotIndex < initialGroupIds.length &&
      finalSlotIndex !== initialSourceIndex
    ) {
      const targetId = initialGroupIds[finalSlotIndex];
      if (targetId && targetId !== state.sourceId) {
        onReorder(state.sourceId, targetId);
      }
    }
  }

  function handlePointerMove(event) {
    if (!dragState || event.pointerId !== dragState.pointerId) {
      return;
    }

    dragState.latestX = event.clientX;
    dragState.latestY = event.clientY;

    if (!dragState.active) {
      const distance = Math.hypot(
        event.clientX - dragState.startX,
        event.clientY - dragState.startY
      );
      if (distance < DRAG_ACTIVATION_PX) {
        return;
      }
      activateDrag();
    }

    event.preventDefault();
    const centerY = updateFloatingPosition();
    updatePlaceholderPosition(centerY ?? event.clientY);
  }

  function handlePointerUp(event) {
    if (!dragState || event.pointerId !== dragState.pointerId) {
      return;
    }
    finishDrag(false);
  }

  function handlePointerCancel(event) {
    if (!dragState || event.pointerId !== dragState.pointerId) {
      return;
    }
    finishDrag(true);
  }

  scrollContainer.addEventListener('pointerdown', (event) => {
    if (dragState || isEditing()) {
      return;
    }

    if (event.pointerType === 'mouse' && event.button !== 0) {
      return;
    }

    const target = event.target;
    if (!target) {
      return;
    }

    if (target.closest('button, input, label, form')) {
      return;
    }

    if (event.pointerType === 'touch' && !target.closest('[data-drag-handle]')) {
      return;
    }

    const sourceCard = target.closest('.task-card');
    if (!sourceCard) {
      return;
    }

    const listEl = sourceCard.closest('ul[data-group]');
    if (!listEl || listEl.children.length < 2) {
      return;
    }

    const sourceId = sourceCard.dataset.taskId || '';
    if (!sourceId) {
      return;
    }

    const initialGroupIds = Array.from(listEl.children)
      .map((el) => el.dataset.taskId || '')
      .filter(Boolean);
    const initialSourceIndex = initialGroupIds.indexOf(sourceId);
    if (initialSourceIndex === -1) {
      return;
    }

    const cardRect = sourceCard.getBoundingClientRect();

    dragState = {
      pointerId: event.pointerId,
      sourceCard,
      sourceId,
      listEl,
      initialGroupIds,
      initialSourceIndex,
      startX: event.clientX,
      startY: event.clientY,
      latestX: event.clientX,
      latestY: event.clientY,
      offsetX: event.clientX - cardRect.left,
      offsetY: event.clientY - cardRect.top,
      cardRect,
      active: false,
      floatingEl: null,
      placeholderEl: null,
      autoScrollRaf: 0,
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: false });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
  });
}

export function renderTaskList({
  container,
  confirmModalElement = null,
  onToggleTask,
  onUpdateTask,
  onDeleteTask,
  onReorderTask,
}) {
  if (!container) {
    return {
      render: () => {},
    };
  }

  container.replaceChildren();

  const { askConfirm } = createDeleteConfirmController(confirmModalElement);

  const panel = document.createElement('div');
  panel.className =
    'task-list-panel custom-scrollbar flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-4 lg:p-4';

  const priorityList = document.createElement('ul');
  priorityList.id = 'priority-task-list';
  priorityList.dataset.group = 'priority';
  priorityList.setAttribute('aria-label', 'Daftar tugas prioritas');
  priorityList.className = 'hidden space-y-3';

  const regularList = document.createElement('ul');
  regularList.id = 'regular-task-list';
  regularList.dataset.group = 'regular';
  regularList.setAttribute('aria-label', 'Daftar tugas');
  regularList.className = 'hidden space-y-3';

  const emptyState = document.createElement('div');
  emptyState.id = 'empty-state';
  emptyState.className = 'h-full min-h-[160px] flex items-center justify-center px-4 py-10';

  const emptyText = document.createElement('p');
  emptyText.className = 'text-sm font-medium text-mutedBlue text-center select-none';
  setSafeText(emptyText, 'Belum ada tugas.');
  emptyState.appendChild(emptyText);

  panel.append(priorityList, regularList, emptyState);
  container.appendChild(panel);

  let editingTaskId = null;

  const deletingTaskIds = new Set();

  let currentTasks = [];

  attachGroupDragAndDrop({
    scrollContainer: panel,
    isEditing: () => editingTaskId !== null,
    onReorder: (sourceId, targetId) => {
      onReorderTask(sourceId, targetId);
    },
  });

  function createReadCard(task) {
    const li = document.createElement('li');
    li.dataset.taskId = task.id;
    li.dataset.group = task.priority ? 'priority' : 'regular';

    const cardClasses = [
      'task-card',
      'task-card--draggable',
      'flex',
      'items-center',
      'gap-2.5',
      'sm:gap-3',
      'px-3',
      'sm:px-3.5',
      'py-3',
    ];
    if (task.priority) {
      cardClasses.push('task-card--priority');
    }
    if (task.completed) {
      cardClasses.push('task-card--completed');
    }
    li.className = cardClasses.join(' ');

    const grip = document.createElement('span');
    grip.className = 'task-drag-handle';
    grip.dataset.dragHandle = 'true';
    grip.setAttribute('aria-hidden', 'true');
    grip.title = 'Seret untuk ubah urutan';
    grip.appendChild(createIcon('grip', 'w-4 h-4'));

    const checkBtn = document.createElement('button');
    checkBtn.type = 'button';
    checkBtn.setAttribute('role', 'checkbox');
    checkBtn.setAttribute('aria-checked', String(task.completed));
    checkBtn.setAttribute(
      'aria-label',
      task.completed ? `Tandai belum selesai: ${task.title}` : `Tandai selesai: ${task.title}`
    );
    checkBtn.className = task.completed
      ? 'task-check-btn task-check-btn--checked'
      : 'task-check-btn';

    if (task.completed) {
      checkBtn.appendChild(createIcon('check', 'w-3.5 h-3.5'));
    }

    checkBtn.addEventListener('click', () => {
      onToggleTask(task.id);
    });

    const content = document.createElement('div');
    content.className = 'flex-1 min-w-0';

    const titleEl = document.createElement('p');
    titleEl.className = 'task-title text-sm font-semibold text-inkBlue leading-snug break-words w-full';
    setSafeText(titleEl, task.title);
    content.appendChild(titleEl);

    const actions = document.createElement('div');
    actions.className = 'flex items-center gap-1.5 sm:gap-2 shrink-0';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'neu-icon-btn';
    editBtn.setAttribute('aria-label', `Edit tugas ${task.title}`);
    editBtn.title = 'Edit';
    editBtn.appendChild(createIcon('edit', 'w-3.5 h-3.5'));
    editBtn.addEventListener('click', () => {
      editingTaskId = task.id;
      render(currentTasks);
    });

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'neu-icon-btn';
    deleteBtn.setAttribute('aria-label', `Hapus tugas ${task.title}`);
    deleteBtn.title = 'Hapus';
    deleteBtn.appendChild(createIcon('trash', 'w-3.5 h-3.5'));
    deleteBtn.addEventListener('click', () => {
      if (deletingTaskIds.has(task.id)) {
        return;
      }

      const executeDelete = () => {
        if (deletingTaskIds.has(task.id)) {
          return;
        }
        deletingTaskIds.add(task.id);

        if (editingTaskId === task.id) {
          editingTaskId = null;
        }

        const cardToRemove = Array.from(panel.querySelectorAll('.task-card')).find(
          (el) => el.dataset.taskId === task.id
        );

        animateTaskRemove(cardToRemove || null, () => {
          deletingTaskIds.delete(task.id);
          onDeleteTask(task.id);
        });
      };

      if (task.completed) {
        executeDelete();
        return;
      }

      askConfirm(task.title, executeDelete);
    });

    actions.append(editBtn, deleteBtn);
    li.append(grip, checkBtn, content, actions);

    return li;
  }

  function createInlineEditCard(task) {
    const li = document.createElement('li');
    li.dataset.taskId = task.id;
    li.dataset.group = task.priority ? 'priority' : 'regular';
    li.className = task.priority
      ? 'task-card task-card--priority px-3.5 py-3'
      : 'task-card px-3.5 py-3';

    let draftPriority = task.priority;

    const form = document.createElement('form');
    form.className = 'space-y-2.5 w-full';
    form.noValidate = true;

    const input = document.createElement('input');
    input.type = 'text';
    input.name = 'title';
    input.maxLength = MAX_TASK_TITLE_LENGTH;
    input.autocomplete = 'off';
    input.value = task.title;
    input.setAttribute('aria-label', 'Edit nama tugas');
    input.className = 'neu-input rounded-xl px-3.5 py-2 text-sm font-medium text-inkBlue';

    const errorEl = document.createElement('p');
    errorEl.setAttribute('role', 'alert');
    errorEl.className = 'hidden text-xs font-semibold text-accentBlue px-1';

    const controlsRow = document.createElement('div');
    controlsRow.className = 'flex items-center justify-between gap-2 flex-wrap';

    const priorityToggle = document.createElement('button');
    priorityToggle.type = 'button';
    priorityToggle.className = 'task-priority-toggle';
    priorityToggle.setAttribute('aria-pressed', String(draftPriority));
    priorityToggle.appendChild(createIcon('star', 'w-3 h-3 shrink-0'));
    const priorityText = document.createElement('span');
    setSafeText(priorityText, 'Prioritas');
    priorityToggle.appendChild(priorityText);

    priorityToggle.addEventListener('click', () => {
      draftPriority = !draftPriority;
      priorityToggle.setAttribute('aria-pressed', String(draftPriority));
    });

    const rightBtns = document.createElement('div');
    rightBtns.className = 'flex items-center gap-2 ml-auto';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'neu-btn rounded-xl px-3 py-1.5 text-xs font-semibold text-mutedBlue';
    setSafeText(cancelBtn, 'Batal');

    const saveBtn = document.createElement('button');
    saveBtn.type = 'submit';
    saveBtn.className = 'neu-btn neu-btn-accent rounded-xl px-3.5 py-1.5 text-xs font-bold';
    setSafeText(saveBtn, 'Simpan');

    rightBtns.append(cancelBtn, saveBtn);
    controlsRow.append(priorityToggle, rightBtns);
    form.append(input, errorEl, controlsRow);
    li.appendChild(form);

    function cancelEdit() {
      editingTaskId = null;
      render(currentTasks);
    }

    cancelBtn.addEventListener('click', cancelEdit);

    input.addEventListener('input', () => {
      if (!errorEl.classList.contains('hidden')) {
        errorEl.classList.add('hidden');
        setSafeText(errorEl, '');
      }
    });

    input.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        cancelEdit();
      }
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const validation = validateTaskTitle(input.value);
      if (!validation.valid) {
        setSafeText(errorEl, validation.error);
        errorEl.classList.remove('hidden');
        input.focus();
        return;
      }

      editingTaskId = null;
      const saved = onUpdateTask(task.id, {
        title: validation.value,
        priority: draftPriority,
      });

      if (!saved) {
        editingTaskId = task.id;
        setSafeText(errorEl, 'Nama tugas tidak valid.');
        errorEl.classList.remove('hidden');
        input.focus();
      }
    });

    requestAnimationFrame(() => {
      input.focus();
      const endPos = input.value.length;
      input.setSelectionRange(endPos, endPos);
    });

    return li;
  }

  function render(tasks, { animateTaskId } = {}) {
    currentTasks = tasks;

    if (editingTaskId && !tasks.some((item) => item.id === editingTaskId)) {
      editingTaskId = null;
    }

    const previousScrollTop = panel.scrollTop;

    const priorityTasks = tasks.filter((item) => item.priority);
    const regularTasks = tasks.filter((item) => !item.priority);

    const priorityFragment = document.createDocumentFragment();
    priorityTasks.forEach((task) => {
      const card =
        editingTaskId === task.id ? createInlineEditCard(task) : createReadCard(task);
      priorityFragment.appendChild(card);
    });

    const regularFragment = document.createDocumentFragment();
    regularTasks.forEach((task) => {
      const card =
        editingTaskId === task.id ? createInlineEditCard(task) : createReadCard(task);
      regularFragment.appendChild(card);
    });

    priorityList.replaceChildren(priorityFragment);
    regularList.replaceChildren(regularFragment);

    const hasPriority = priorityTasks.length > 0;
    const hasRegular = regularTasks.length > 0;
    const isEmpty = !hasPriority && !hasRegular;

    priorityList.classList.toggle('hidden', !hasPriority);
    regularList.classList.toggle('hidden', !hasRegular);
    regularList.classList.toggle('mt-3', hasPriority && hasRegular);
    emptyState.classList.toggle('hidden', !isEmpty);

    panel.scrollTop = previousScrollTop;

    if (animateTaskId) {
      const newCard = Array.from(panel.querySelectorAll('.task-card')).find(
        (el) => el.dataset.taskId === animateTaskId
      );
      if (newCard) {
        newCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        animateTaskEnter(newCard);
      }
    }
  }

  return {
    render,
  };
}
