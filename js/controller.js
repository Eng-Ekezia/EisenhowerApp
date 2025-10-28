// js/controller.js

import { setState, getState } from './state.js';
import { taskService } from './services/task-service.js';
import { archiveService } from './services/archive-service.js';
import { dataService } from './services/data-service.js';
import { projectService } from './services/project-service.js';
import { projectArchiveService } from './services/project-archive-service.js';

export const eventHandlers = {
    // ... (handlers existentes: onToggleComplete, onDelete, etc.) ...

    onToggleComplete: (taskId) => {
        const { tasks } = getState();
        const task = tasks.find(t => t.id === taskId);
        if (task) {
            const updatedTasks = taskService.updateTask(tasks, taskId, { completed: !task.completed });
            setState({ tasks: updatedTasks });
        }
    },
    onDelete: (taskId) => {
        if (confirm('Tem certeza que deseja excluir esta tarefa?')) {
            const { tasks } = getState();
            const updatedTasks = taskService.deleteTask(tasks, taskId);
            setState({ tasks: updatedTasks });
        }
    },
    onArchive: (taskId) => {
        if (confirm('Deseja arquivar esta tarefa concluída?')) {
            const { tasks } = getState();
            const updatedTasks = taskService.archiveTask(tasks, taskId);
            setState({ tasks: updatedTasks });
        }
    },
    onRestore: (taskId) => {
        const restoredTask = taskService.restoreTask(taskId);
        if (restoredTask) {
            const { tasks } = getState();
            const newArchivedTasks = archiveService.getArchivedTasks();
            setState({
                tasks: [...tasks, restoredTask],
                archivedTasks: newArchivedTasks
            });
        }
    },
    onDeletePermanently: (taskId) => {
        if (confirm('Esta ação não pode ser desfeita. Excluir permanentemente?')) {
            taskService.deletePermanently(taskId);
            const newArchivedTasks = archiveService.getArchivedTasks();
            setState({ archivedTasks: newArchivedTasks });
        }
    },
    onUpdate: (taskId, updates) => {
        const { tasks } = getState();
        const updatedTasks = taskService.updateTask(tasks, taskId, updates);
        setState({ tasks: updatedTasks });
    },
    onSaveNewTask: (quadrant, text, dueDate) => {
        const { tasks } = getState();
        const updatedTasks = taskService.addTask(tasks, quadrant, text, dueDate, null);
        setState({ tasks: updatedTasks });
    },
    onDrop: (taskId, newQuadrantId, targetId) => {
        const { tasks } = getState();
        const updatedTasks = taskService.moveTask(tasks, {
            draggedId: taskId,
            targetId: targetId,
            newQuadrantId: newQuadrantId
        });
        setState({ tasks: updatedTasks });
    },
    onToggleMatrixView: () => {
        const { matrixViewMode } = getState();
        const newMode = matrixViewMode === 'grid' ? 'columns' : 'grid';
        setState({ matrixViewMode: newMode });
    },
    onSetView: (viewName) => {
        if (['matrix', 'projects'].includes(viewName)) {
            setState({ activeView: viewName, viewingProjectId: null });
        }
    },
    onAddSubtask: (taskId, subtaskText) => {
        const { tasks } = getState();
        const { updatedTasks } = taskService.addSubtask(tasks, taskId, subtaskText);
        setState({ tasks: updatedTasks });
    },
    onUpdateSubtask: (taskId, subtaskId, updates) => {
        const { tasks } = getState();
        const updatedTasks = taskService.updateSubtask(tasks, taskId, subtaskId, updates);
        setState({ tasks: updatedTasks });
    },
    onDeleteSubtask: (taskId, subtaskId) => {
        const { tasks } = getState();
        const updatedTasks = taskService.deleteSubtask(tasks, taskId, subtaskId);
        setState({ tasks: updatedTasks });
    },

    // --- Handlers para a View de Projetos ---
    onViewProject: (projectId) => {
        setState({ viewingProjectId: projectId });
    },
    onBackToProjectList: () => {
        setState({ viewingProjectId: null });
    },
    onSaveNewProject: (projectData, taskIdToLink = null) => { // Modificado para aceitar taskIdToLink
        if (!projectData.name || !projectData.name.trim()) {
            alert('O nome do projeto é obrigatório.');
            return null; // Retorna null para indicar falha
        }
        const updatedProjects = projectService.addProject(projectData);
        const newProject = updatedProjects[updatedProjects.length - 1]; // Pega o projeto recém-criado
        setState({ projects: updatedProjects });

        // Se um taskIdToLink foi fornecido, vincula a tarefa agora
        if (taskIdToLink && newProject) {
            eventHandlers.onLinkTaskToProject(taskIdToLink, newProject.id);
        }
        return newProject; // Retorna o novo projeto
    },
    onUpdateProject: (projectId, projectData) => {
        if (!projectData.name || !projectData.name.trim()) {
            alert('O nome do projeto é obrigatório.');
            return;
        }
        const updatedProjects = projectService.updateProject(projectId, projectData);
        setState({ projects: updatedProjects });
    },
    onDeleteProject: (projectId) => {
        const { projects, tasks } = getState();
        const projectToDelete = projects.find(p => p.id === projectId);
        
        if (confirm(`Atenção: Você está prestes a excluir o projeto "${projectToDelete.name}" e TODAS as suas tarefas associadas. Esta ação não pode ser desfeita. Deseja continuar?`)) {
            const updatedProjects = projectService.deleteProject(projectId);
            const updatedTasks = taskService.deleteTasksByProjectId(tasks, projectId);
            
            setState({ 
                projects: updatedProjects,
                tasks: updatedTasks,
                viewingProjectId: null 
            });
        }
    },
    onSaveNewProjectTask: (projectId, taskText) => {
        const { tasks } = getState();
        const updatedTasks = taskService.addTask(tasks, null, taskText, null, projectId);
        setState({ tasks: updatedTasks });
    },
    
    // --- Handlers para Tarefas Planejadas ---
    onUpdateProjectTask: (taskId, updates) => {
        const { tasks } = getState();
        const updatedTasks = taskService.updateTask(tasks, taskId, updates);
        setState({ tasks: updatedTasks });
    },
    onDeleteProjectTask: (taskId) => {
        if (confirm('Tem certeza que deseja excluir esta tarefa planejada?')) {
            const { tasks } = getState();
            const updatedTasks = taskService.deleteTask(tasks, taskId);
            setState({ tasks: updatedTasks });
        }
    },
    onPromoteTaskToMatrix: (taskId, isUrgent, isImportant) => {
        let quadrant;
        if (isImportant && isUrgent) quadrant = 'q1';
        else if (isImportant && !isUrgent) quadrant = 'q2';
        else if (!isImportant && isUrgent) quadrant = 'q3';
        else quadrant = 'q4';

        const { tasks } = getState();
        const updatedTasks = taskService.updateTask(tasks, taskId, { quadrant: quadrant });
        setState({ tasks: updatedTasks });
    },

    // --- Ciclo de Vida do Projeto ---
    onCompleteProject: (projectId) => {
        const { projects } = getState();
        const project = projects.find(p => p.id === projectId);
        if (!project) return;
        
        const newStatus = project.status === 'completed' ? 'active' : 'completed';
        const updatedProjects = projectService.updateProject(projectId, { status: newStatus });
        setState({ projects: updatedProjects });
    },
    onArchiveProject: (projectId) => {
        const { projects } = getState();
        const projectToArchive = projects.find(p => p.id === projectId);
        if (!projectToArchive) return;

        if (confirm(`Deseja arquivar o projeto "${projectToArchive.name}"? As tarefas não serão excluídas, mas o projeto sairá da lista principal.`)) {
            const updatedProjects = projectService.updateProject(projectId, { status: 'archived' });
            
            projectArchiveService.archiveProject(projectToArchive);
            
            const newActiveProjects = updatedProjects.filter(p => p.id !== projectId);
            const newArchivedProjects = projectArchiveService.getArchivedProjects();

            setState({ 
                projects: newActiveProjects,
                archivedProjects: newArchivedProjects,
                viewingProjectId: null 
            });
        }
    },
    onRestoreProject: (projectId) => {
        const { restoredProject } = projectArchiveService.restoreProject(projectId);
        
        if (restoredProject) {
            const updatedProject = { ...restoredProject, status: 'active', completedAt: null };
            
            projectService.updateProject(projectId, updatedProject); // Salva no localStorage
            
            const { projects } = getState();
            const newArchivedProjects = projectArchiveService.getArchivedProjects();
            
            // Adiciona de volta ao estado ativo
            setState({
                projects: [...projects, updatedProject],
                archivedProjects: newArchivedProjects
            });
        }
    },
    onDeletePermanentlyProject: (projectId) => {
        const { archivedProjects, tasks } = getState();
        const projectToDelete = archivedProjects.find(p => p.id === projectId);
        
        if (confirm(`Atenção: Excluir permanentemente o projeto "${projectToDelete.name}" também excluirá TODAS as suas tarefas associadas. Esta ação não pode ser desfeita. Deseja continuar?`)) {
            projectArchiveService.deletePermanently(projectId);
            const updatedTasks = taskService.deleteTasksByProjectId(tasks, projectId);
            const newArchivedProjects = projectArchiveService.getArchivedProjects();
            setState({ 
                tasks: updatedTasks,
                archivedProjects: newArchivedProjects
            });
        }
    },

    // --- NOVOS HANDLERS: VINCULAR TAREFA A PROJETO ---
    /**
     * Chamado pelo task-card-component para abrir e popular o modal.
     * A lógica real estará em app.js.
     */
    onShowLinkProjectModal: (taskId) => {
        // A implementação será feita no app.js
        console.log(`Pedido para mostrar modal de vinculação para tarefa ID: ${taskId}`);
    },

    /**
     * Chamado pelo modal ao selecionar um projeto existente.
     */
    onLinkTaskToProject: (taskId, projectId) => {
        const { tasks } = getState();
        console.log(`Vinculando tarefa ${taskId} ao projeto ${projectId}`);
        const updatedTasks = taskService.updateTask(tasks, taskId, { projectId: projectId });
        setState({ tasks: updatedTasks });
        // Lógica para fechar o modal será adicionada no app.js
    },

    /**
     * Chamado pelo modal ao criar um novo projeto para vincular.
     */
    onSaveNewProjectAndLinkTask: (taskId, newProjectName) => {
        console.log(`Criando novo projeto '${newProjectName}' e vinculando tarefa ${taskId}`);
        // Chama o onSaveNewProject modificado, passando o taskId
        const newProject = eventHandlers.onSaveNewProject({ name: newProjectName, description: '' }, taskId);
        // Se a criação foi bem-sucedida (não nula), o onSaveNewProject já chamará onLinkTaskToProject.
        // Lógica para fechar o modal será adicionada no app.js
        return newProject; // Retorna para que app.js saiba se deve fechar o modal
    }

};

export function init() {
    // Função init permanece vazia, pois a inicialização principal está em app.js
}