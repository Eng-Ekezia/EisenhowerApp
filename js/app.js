// js/app.js

import { subscribe, getState, setState } from './state.js';
import { init as initController, eventHandlers } from './controller.js';
import { matrixView } from './ui/matrix-view.js';
import { projectsView } from './ui/projects-view.js';
import { notificationService } from './services/notification-service.js';
import { dataService } from './services/data-service.js';
import { archiveService } from './services/archive-service.js';
import { taskService } from './services/task-service.js';
import { projectService } from './services/project-service.js';
import { projectArchiveService } from './services/project-archive-service.js';


function render() {
    const state = getState();
    const navButtons = document.querySelectorAll('.segmented-control__button');
    const headerTitle = document.querySelector('.header__title');

    if (headerTitle) {
        headerTitle.textContent = state.activeView === 'projects' ? 'Meus Projetos' : 'Matriz de Eisenhower';
    }

    navButtons.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.view === state.activeView);
    });
    
    const matrixContainer = document.getElementById('matrix-view');
    const projectsContainer = document.getElementById('projects-view');
   
    matrixView.updateViewMode(state.matrixViewMode);
    
    if (state.activeView === 'matrix') {
        matrixContainer.classList.remove('hidden');
        projectsContainer.classList.add('hidden');
        matrixView.render(state, eventHandlers);
    } else if (state.activeView === 'projects') {
        matrixContainer.classList.add('hidden');
        projectsContainer.classList.remove('hidden');
        projectsView.render(state, eventHandlers);
    }
    
    const archivedTasks = archiveService.getArchivedTasks();
    matrixView.renderArchivedTasks(archivedTasks, eventHandlers);
    projectsView.renderArchivedProjects(state.archivedProjects, eventHandlers);
}

function bindStaticEvents() {
    // ... (Seletores existentes: sheet, helpBtn, statsBtn, etc.) ...
    const sheet = document.getElementById('sheet-menu');
    const openBtn = document.getElementById('menu-btn');
    const closeTriggers = document.querySelectorAll('[data-action="close-sheet"]');
    
    const helpBtn = document.getElementById('sheet-help-btn');
    const statsBtn = document.getElementById('sheet-stats-btn');
    const archiveBtn = document.getElementById('sheet-archive-btn');
    const projectArchiveBtn = document.getElementById('sheet-project-archive-btn');

    const exportBtn = document.getElementById('sheet-export-btn');
    const importBtn = document.getElementById('sheet-import-btn');
    const fileInput = document.getElementById('import-file-input');
    const viewToggleButton = document.getElementById('sheet-view-toggle-btn');
    
    // NOVO: Seletores para botões de impressão
    const printAllBtn = document.getElementById('print-all-quadrants');
    //const printSeparateBtn = document.getElementById('print-separate-quadrants');
    
    const navButtons = document.querySelectorAll('.segmented-control__button');
    navButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            eventHandlers.onSetView(btn.dataset.view);
        });
    });

    const openSheet = () => sheet.classList.add('is-open');
    const closeSheet = () => {
        sheet.classList.add('is-closing');
        sheet.addEventListener('animationend', () => {
            sheet.classList.remove('is-open', 'is-closing');
        }, { once: true });
    };
    if (sheet && openBtn) {
        openBtn.addEventListener('click', openSheet);
        closeTriggers.forEach(trigger => trigger.addEventListener('click', closeSheet));
    }

    if (viewToggleButton) {
        viewToggleButton.addEventListener('click', () => {
            eventHandlers.onToggleMatrixView();
            closeSheet(); 
        });
    }

    // --- LÓGICA GENÉRICA PARA MODAIS ---
    function setupModal(modalId, openHandler) {
        const modal = document.getElementById(modalId);
        if (!modal) return;
        
        // Permite uma função de setup ao abrir
        if(openHandler) openHandler(modal); 

        modal.querySelectorAll(`[data-action^="close-${modalId}"]`).forEach(trigger => {
            trigger.addEventListener('click', () => modal.classList.add('hidden'));
        });
        
        // Fecha ao clicar no overlay
        const overlay = modal.querySelector('.modal__overlay');
        if (overlay && overlay.dataset.action === `close-${modalId}`) {
             overlay.addEventListener('click', () => modal.classList.add('hidden'));
        }
    }

    // --- CONFIGURAÇÃO DOS MODAIS EXISTENTES ---
    setupModal('help-modal', (modal) => {
        if (helpBtn) helpBtn.addEventListener('click', () => {
            modal.classList.remove('hidden');
            closeSheet();
        });
    });

    setupModal('stats-modal', (modal) => {
        if (statsBtn) statsBtn.addEventListener('click', () => {
            const { tasks } = getState();
            const stats = dataService.calculateStats(tasks);
            matrixView.displayStats(stats);
            modal.classList.remove('hidden');
            closeSheet();
        });
    });

    setupModal('archive-modal', (modal) => {
        if (archiveBtn) archiveBtn.addEventListener('click', () => {
            modal.classList.remove('hidden');
            closeSheet();
        });
    });
    
    setupModal('project-archive-modal', (modal) => {
        if (projectArchiveBtn) projectArchiveBtn.addEventListener('click', () => {
            modal.classList.remove('hidden');
            closeSheet();
        });
    });
    
    // --- LÓGICA DO MODAL DE PROJETO (CRIAR E EDITAR) ---
    const projectModal = document.getElementById('project-modal');
    if (projectModal) {
        const projectForm = document.getElementById('project-form');
        const modalTitle = document.getElementById('project-modal-title');
        const nameInput = document.getElementById('project-name');
        const descriptionInput = document.getElementById('project-description');
        let editingProjectId = null;

        eventHandlers.onShowAddProjectModal = () => {
            editingProjectId = null; 
            projectForm.reset();
            modalTitle.textContent = 'Novo Projeto';
            projectModal.classList.remove('hidden');
        };

        eventHandlers.onShowEditProjectModal = (projectId) => {
            const { projects } = getState();
            const project = projects.find(p => p.id === projectId);
            if (project) {
                editingProjectId = projectId; 
                modalTitle.textContent = 'Editar Projeto';
                nameInput.value = project.name;
                descriptionInput.value = project.description;
                projectModal.classList.remove('hidden');
            }
        };
        
        setupModal('project-modal'); // Registra os botões de fechar

        projectForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const projectData = {
                name: nameInput.value,
                description: descriptionInput.value
            };

            if (editingProjectId) {
                eventHandlers.onUpdateProject(editingProjectId, projectData);
            } else {
                eventHandlers.onSaveNewProject(projectData);
            }

            projectForm.reset();
            editingProjectId = null;
            projectModal.classList.add('hidden');
        });
    }

    // --- NOVO: LÓGICA DO MODAL DE VINCULAR TAREFA ---
    const linkProjectModal = document.getElementById('link-project-modal');
    if (linkProjectModal) {
        const selectElement = document.getElementById('link-project-select');
        const existingForm = document.getElementById('link-project-existing-form');
        const newForm = document.getElementById('link-project-new-form');
        const newProjectNameInput = document.getElementById('link-new-project-name');
        let currentTaskId = null; // Para guardar o ID da tarefa a ser vinculada

        // Implementação do handler que o task-card chama
        eventHandlers.onShowLinkProjectModal = (taskId) => {
            const { projects } = getState();
            currentTaskId = taskId; // Guarda o ID da tarefa

            // Limpa e popula o select
            selectElement.innerHTML = '<option value="">Selecione um projeto...</option>'; // Opção padrão
            projects
                .filter(p => p.status !== 'archived') // Exclui arquivados
                .sort((a,b) => a.name.localeCompare(b.name)) // Ordena por nome
                .forEach(project => {
                    const option = document.createElement('option');
                    option.value = project.id;
                    option.textContent = project.name;
                    selectElement.appendChild(option);
                });
            
            // Reseta os formulários
            existingForm.reset();
            newForm.reset();
            
            // Exibe o modal
            linkProjectModal.classList.remove('hidden');
        };

        // Registra os botões de fechar do modal
        setupModal('link-project-modal');

        // Handler para vincular a um projeto existente
        existingForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const selectedProjectId = selectElement.value;
            if (selectedProjectId && currentTaskId) {
                eventHandlers.onLinkTaskToProject(currentTaskId, selectedProjectId);
                linkProjectModal.classList.add('hidden'); // Fecha o modal
            } else if (!selectedProjectId) {
                alert('Por favor, selecione um projeto.');
            }
        });

        // Handler para criar um novo projeto e vincular
        newForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const newProjectName = newProjectNameInput.value.trim();
            if (newProjectName && currentTaskId) {
                // Chama o handler que cria E vincula
                const success = eventHandlers.onSaveNewProjectAndLinkTask(currentTaskId, newProjectName);
                if (success) { // Só fecha se a criação/vinculação der certo
                     linkProjectModal.classList.add('hidden'); // Fecha o modal
                }
            } else if (!newProjectName) {
                 alert('Por favor, digite o nome do novo projeto.');
            }
        });
    }


    // --- Importação / Exportação ---
    if (exportBtn) {
        exportBtn.addEventListener('click', () => {
            dataService.exportTasks();
            closeSheet();
        });
    }

    if (importBtn && fileInput) {
        importBtn.addEventListener('click', () => {
            fileInput.click();
            closeSheet();
        });
        fileInput.addEventListener('change', (event) => {
            const file = event.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (e) => {
                const jsonContent = e.target.result;
                if (confirm('Atenção: Isso substituirá todos os seus projetos, tarefas atuais e arquivadas. Deseja continuar?')) {
                    const importedData = dataService.importTasks(jsonContent);
                    if (importedData) {
                        projectService.saveProjects(importedData.projects);
                        taskService.saveTasks(importedData.activeTasks);
                        archiveService.saveArchivedTasks(importedData.archivedTasks);
                        projectArchiveService.saveArchivedProjects(importedData.archivedProjects);
                        
                        setState({ 
                            projects: importedData.projects,
                            tasks: importedData.activeTasks,
                            archivedTasks: importedData.archivedTasks,
                            archivedProjects: importedData.archivedProjects 
                        });
                        
                        alert('Dados importados com sucesso!');
                    } else {
                        alert('Erro: O arquivo selecionado é inválido ou está corrompido.');
                    }
                }
                fileInput.value = '';
            };
            reader.readAsText(file);
        });
    }
    
    // --- Lógica de Impressão ---
    if (printAllBtn) {
        printAllBtn.addEventListener('click', () => {
            closeSheet();
            // Espera a animação de 400ms do 'sheet' terminar
            setTimeout(() => {
                window.print();
            }, 500);
        });
    }
    
    
    
    // --- Drag and Drop ---
    matrixView.bindDragAndDropEvents(eventHandlers);
}

function init() {
    subscribe(render);
    bindStaticEvents();
    initController(); // Agora não carrega mais dados, apenas inicializa o controller

    // Carrega todos os dados iniciais do localStorage
    const initialTasks = taskService.getTasks();
    const initialArchivedTasks = archiveService.getArchivedTasks();
    const initialProjects = projectService.getProjects();
    const initialArchivedProjects = projectArchiveService.getArchivedProjects();
    
    // Define o estado inicial da aplicação
    setState({
        tasks: initialTasks,
        archivedTasks: initialArchivedTasks,
        projects: initialProjects.filter(p => p.status !== 'archived'), // Apenas projetos ativos no estado principal
        archivedProjects: initialArchivedProjects, 
        activeView: 'matrix',
        viewingProjectId: null,
        matrixViewMode: 'grid' // Ou o último modo salvo, se implementado
    });
    
    // Inicia o serviço de notificação
    notificationService.start(() => getState().tasks);
}

// Inicia a aplicação
init();