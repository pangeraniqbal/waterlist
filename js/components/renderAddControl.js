import { animateModalClose, animateModalOpen } from '../animations/uiMotion.js';
import { createIcon } from '../utils/icons.js';
import { MAX_TASK_TITLE_LENGTH, setSafeText, validateTaskTitle } from '../utils/sanitize.js';

export function renderAddControl({ buttonContainer, modalElement, onAddTask }) {
  if (!buttonContainer || !modalElement) {
    return {
      openModal: () => {},
      closeModal: () => {},
    };
  }

  buttonContainer.replaceChildren();

  const openBtn = document.createElement('button');
  openBtn.type = 'button';
  openBtn.id = 'open-add-modal-btn';
  openBtn.className =
    'neu-btn neu-btn-accent rounded-2xl px-5 py-3 text-sm font-bold tracking-tight whitespace-nowrap w-full max-w-xs lg:w-auto';

  const plusIcon = createIcon('plus', 'w-[18px] h-[18px] shrink-0');
  const btnLabel = document.createElement('span');
  setSafeText(btnLabel, 'Tambah Tugas');
  openBtn.append(plusIcon, btnLabel);

  buttonContainer.appendChild(openBtn);

  modalElement.replaceChildren();

  const panel = document.createElement('div');
  panel.className = 'neu-raised-lg rounded-3xl p-6 sm:p-7 w-[min(92vw,420px)]';

  const heading = document.createElement('h2');
  heading.id = 'task-modal-title';
  heading.className = 'text-base sm:text-lg font-bold tracking-tight text-inkBlue mb-5';
  setSafeText(heading, 'Tambah Tugas');

  const form = document.createElement('form');
  form.id = 'task-form';
  form.className = 'space-y-4';
  form.noValidate = true;

  const inputGroup = document.createElement('div');
  inputGroup.className = 'space-y-1.5';

  const titleInput = document.createElement('input');
  titleInput.type = 'text';
  titleInput.id = 'task-title-input';
  titleInput.name = 'title';
  titleInput.maxLength = MAX_TASK_TITLE_LENGTH;
  titleInput.autocomplete = 'off';
  titleInput.placeholder = 'Tulis nama tugas...';
  titleInput.setAttribute('aria-label', 'Nama tugas');
  titleInput.required = true;
  titleInput.className =
    'neu-input rounded-2xl px-4 py-3 text-sm font-medium text-inkBlue';

  const errorText = document.createElement('p');
  errorText.id = 'task-title-error';
  errorText.setAttribute('role', 'alert');
  errorText.className = 'hidden text-xs font-semibold text-accentBlue px-1';

  inputGroup.append(titleInput, errorText);

  const priorityLabel = document.createElement('label');
  priorityLabel.htmlFor = 'task-priority-input';
  priorityLabel.className =
    'inline-flex items-center gap-3 px-1 py-1 cursor-pointer select-none';

  const priorityInput = document.createElement('input');
  priorityInput.type = 'checkbox';
  priorityInput.id = 'task-priority-input';
  priorityInput.name = 'priority';
  priorityInput.className = 'neu-checkbox';

  const priorityLabelText = document.createElement('span');
  priorityLabelText.className = 'text-sm font-semibold text-inkBlue';
  setSafeText(priorityLabelText, 'Prioritas');

  priorityLabel.append(priorityInput, priorityLabelText);

  const actions = document.createElement('div');
  actions.className = 'flex items-center justify-end gap-3 pt-2';

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'neu-btn rounded-xl px-4 py-2.5 text-sm font-semibold text-mutedBlue';
  setSafeText(cancelBtn, 'Batal');

  const submitBtn = document.createElement('button');
  submitBtn.type = 'submit';
  submitBtn.className = 'neu-btn neu-btn-accent rounded-xl px-5 py-2.5 text-sm font-bold';
  setSafeText(submitBtn, 'Tambah');

  actions.append(cancelBtn, submitBtn);
  form.append(inputGroup, priorityLabel, actions);
  panel.append(heading, form);
  modalElement.appendChild(panel);

  function clearError() {
    errorText.classList.add('hidden');
    setSafeText(errorText, '');
  }

  function showError(message) {
    setSafeText(errorText, message);
    errorText.classList.remove('hidden');
  }

  function resetForm() {
    form.reset();
    clearError();
  }

  let isClosing = false;

  function openModal() {
    isClosing = false;
    resetForm();
    if (!modalElement.open) {
      modalElement.showModal();
    }
    animateModalOpen(panel);
    requestAnimationFrame(() => {
      titleInput.focus();
    });
  }

  function closeModal() {
    if (!modalElement.open || isClosing) {
      return;
    }

    isClosing = true;
    animateModalClose(panel, () => {
      isClosing = false;
      if (modalElement.open) {
        modalElement.close();
      }
      resetForm();
      openBtn.focus();
    });
  }

  openBtn.addEventListener('click', openModal);
  cancelBtn.addEventListener('click', closeModal);

  titleInput.addEventListener('input', () => {
    if (!errorText.classList.contains('hidden')) {
      clearError();
    }
  });

  modalElement.addEventListener('click', (event) => {
    if (event.target === modalElement) {
      closeModal();
    }
  });

  modalElement.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeModal();
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();

    const validation = validateTaskTitle(titleInput.value);
    if (!validation.valid) {
      showError(validation.error);
      titleInput.focus();
      return;
    }

    const added = onAddTask({
      title: validation.value,
      priority: priorityInput.checked,
    });

    if (added) {
      closeModal();
    } else {
      showError('Nama tugas tidak valid.');
      titleInput.focus();
    }
  });

  return {
    openModal,
    closeModal,
  };
}
