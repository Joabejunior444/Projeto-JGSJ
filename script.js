/**
 * ==============================================================================
 * SHAPE PRO - PLATAFORMA DE GESTÃO DE ROTINA
 * Arquivo: script.js
 * Descrição: Lógica principal do aplicativo (Single Page Application - SPA)
 * Funcionalidades: Navegação, Tema, Hidratação, Dieta, Histórico de Peso e LocalStorage.
 * ==============================================================================
 */

"use strict"; // Força o JavaScript a ser rigoroso com erros e variáveis não declaradas

/**
 * ==============================================================================
 * 1. CONFIGURAÇÕES E CONSTANTES GLOBAIS
 * ==============================================================================
 */
const STORAGE_KEY = "@ShapePro:Data_v1"; // Chave do banco de dados do navegador (localStorage)

// Estrutura inicial de dados (Caso seja o primeiro acesso do usuário)
const INITIAL_STATE = {
    theme: "light",
    settings: {
        weight: 108.0,
        height: 195
    },
    progress: {
        diet: {},      // Salva os checkboxes da dieta: { "seg-c1": true, ... }
        grocery: {}    // Salva os checkboxes do mercado: { "groc-1": false, ... }
    },
    water: {
        date: new Date().toLocaleDateString('pt-BR'), // Para zerar no dia seguinte
        glassesFilled: 0,
        dailyGoal: 14 // 14 copos = 3.5 Litros
    },
    weightHistory: [
        { date: new Date().toLocaleDateString('pt-BR'), weight: 108.0 }
    ]
};

// Objeto global que guarda a memória atual do aplicativo
let appState = null;

/**
 * ==============================================================================
 * 2. INICIALIZAÇÃO DO SISTEMA (BOOTSTRAP)
 * ==============================================================================
 */

/**
 * Roda assim que o HTML termina de carregar no navegador
 */
document.addEventListener("DOMContentLoaded", () => {
    console.log("🚀 Iniciando Shape Pro App...");
    
    // 1. Carrega os dados salvos
    loadData();
    
    // 2. Aplica o tema salvo (Claro/Escuro)
    applyTheme();
    
    // 3. Atualiza a tela com os dados carregados
    syncUIData();
    
    // 4. Marca o dia atual na aba de dietas
    selectCurrentDay();
    
    // 5. Calcula as barras de progresso
    calcProgress();

    // 6. Configura os eventos de clique dos copos d'água e do mercado
    setupWaterTracker();
    setupGroceryTracker();

    console.log("✅ Sistema inicializado com sucesso!");
});


/**
 * ==============================================================================
 * 3. GERENCIAMENTO DE DADOS (LOCAL STORAGE)
 * ==============================================================================
 */

/**
 * Carrega as informações do LocalStorage. Se não existir, usa o INITIAL_STATE.
 */
function loadData() {
    try {
        const storedData = localStorage.getItem(STORAGE_KEY);
        if (storedData) {
            appState = JSON.parse(storedData);
            
            // Verificação de segurança: Se mudou o dia, zera a água!
            const today = new Date().toLocaleDateString('pt-BR');
            if (appState.water.date !== today) {
                console.log("📅 Novo dia detectado! Zerando copos d'água...");
                appState.water.date = today;
                appState.water.glassesFilled = 0;
                
                // Também poderíamos zerar a dieta aqui, mas vamos deixar manual por enquanto
                saveData();
            }
        } else {
            // Primeiro acesso
            appState = JSON.parse(JSON.stringify(INITIAL_STATE)); // Copia profunda
            saveData();
        }
    } catch (error) {
        console.error("❌ Erro ao carregar dados:", error);
        appState = JSON.parse(JSON.stringify(INITIAL_STATE));
    }
}

/**
 * Salva o estado atual do aplicativo no LocalStorage.
 */
function saveData() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
    } catch (error) {
        console.error("❌ Erro ao salvar dados:", error);
        alert("Erro ao salvar seu progresso. Seu navegador pode estar bloqueando o armazenamento.");
    }
}


/**
 * ==============================================================================
 * 4. NAVEGAÇÃO E MENU LATERAL (ROTEAMENTO SPA)
 * ==============================================================================
 */

/**
 * Alterna a visibilidade do menu lateral no celular.
 */
function toggleSidebar() {
    const sidebar = document.getElementById("app-sidebar");
    if (sidebar) {
        sidebar.classList.toggle("open");
    }
}

/**
 * Navega entre as telas do aplicativo (Dashboard, Diet, Water, etc).
 * @param {string} viewId - O ID da view de destino (ex: 'diet')
 */
function navigate(viewId) {
    // 1. Esconde todas as views
    const views = document.querySelectorAll(".app-view");
    views.forEach(view => view.classList.remove("active"));

    // 2. Remove o "active" de todos os botões do menu
    const navButtons = document.querySelectorAll(".nav-button");
    navButtons.forEach(btn => btn.classList.remove("active"));

    // 3. Mostra a view solicitada
    const targetView = document.getElementById(`view-${viewId}`);
    if (targetView) {
        targetView.classList.add("active");
    }

    // 4. Marca o botão do menu como ativo
    const targetButton = document.querySelector(`.nav-button[data-target="${viewId}"]`);
    if (targetButton) {
        targetButton.classList.add("active");
        
        // Atualiza o título no cabeçalho
        const titleText = targetButton.querySelector("span").innerText;
        document.getElementById("header-title").innerText = titleText;
    }

    // Fecha o menu no mobile após clicar
    const sidebar = document.getElementById("app-sidebar");
    if (sidebar.classList.contains("open")) {
        sidebar.classList.remove("open");
    }

    // Atualiza dados específicos se necessário
    if (viewId === 'dashboard') {
        updateDashboardStats();
    }
}


/**
 * ==============================================================================
 * 5. TEMA CLARO / ESCURO (DARK MODE)
 * ==============================================================================
 */

function toggleAppTheme() {
    appState.theme = appState.theme === "light" ? "dark" : "light";
    saveData();
    applyTheme();
}

function applyTheme() {
    const body = document.getElementById("app-body");
    const themeIcon = document.querySelector("#theme-btn use");
    
    if (appState.theme === "dark") {
        body.setAttribute("data-theme", "dark");
        if (themeIcon) themeIcon.setAttribute("xlink:href", "#icon-sun");
    } else {
        body.removeAttribute("data-theme");
        if (themeIcon) themeIcon.setAttribute("xlink:href", "#icon-moon");
    }
}


/**
 * ==============================================================================
 * 6. LÓGICA DA DIETA (CARDÁPIO SEMANAL)
 * ==============================================================================
 */

/**
 * Alterna as abas dos dias da semana (Segunda, Terça, etc).
 * @param {string} dayId - Abreviatura do dia (ex: 'seg', 'ter')
 */
function showDay(dayId) {
    // Esconde todos os painéis de dias
    const dayPanels = document.querySelectorAll(".day-panel");
    dayPanels.forEach(panel => panel.style.display = "none");

    // Remove classe 'active' de todos os botões de dia
    const dayTabs = document.querySelectorAll(".day-tab");
    dayTabs.forEach(tab => tab.classList.remove("active"));

    // Mostra o painel correto e ativa o botão
    const activePanel = document.getElementById(`day-${dayId}`);
    if (activePanel) activePanel.style.display = "block";

    // Encontra o botão clicado usando o onclick e adiciona active
    const activeTab = Array.from(dayTabs).find(tab => tab.getAttribute('onclick').includes(dayId));
    if (activeTab) activeTab.classList.add("active");

    calcProgress(); // Recalcula o progresso para o novo dia aberto
}

/**
 * Função inteligente: Descobre que dia é hoje e já abre a aba certa!
 */
function selectCurrentDay() {
    const diasDaSemana = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];
    const hoje = new Date().getDay(); // Retorna 0 (Domingo) a 6 (Sábado)
    const diaAbreviado = diasDaSemana[hoje];
    
    showDay(diaAbreviado);
}

/**
 * Calcula a barra de progresso verde no topo baseado nos checkboxes do dia visível.
 */
function calcProgress() {
    // 1. Primeiro salva o estado atual dos checkboxes
    saveCheckboxesState();

    // 2. Calcula o progresso do dia ATIVO na tela
    const activePanel = document.querySelector('.day-panel[style*="block"]');
    if (!activePanel) return;

    const checkboxes = activePanel.querySelectorAll('.meal-checkbox');
    const total = checkboxes.length;
    
    if (total === 0) return;

    let marcados = 0;
    checkboxes.forEach(box => {
        if (box.checked) marcados++;
    });

    const porcentagem = Math.round((marcados / total) * 100);
    
    // Atualiza a barra de progresso global no Topbar
    const fillBar = document.getElementById('global-fill');
    const textPercent = document.getElementById('global-percent');
    
    if (fillBar && textPercent) {
        fillBar.style.width = `${porcentagem}%`;
        textPercent.innerText = `${porcentagem}%`;
        
        // Se bateu 100%, fica verde forte!
        if (porcentagem === 100) {
            fillBar.style.backgroundColor = "var(--success)";
        } else {
            fillBar.style.backgroundColor = "var(--brand-primary)";
        }
    }

    updateDashboardStats();
}

/**
 * Varre todos os checkboxes da dieta e salva no banco de dados.
 */
function saveCheckboxesState() {
    const dietCheckboxes = document.querySelectorAll('.meal-checkbox');
    dietCheckboxes.forEach(box => {
        if (box.id) {
            appState.progress.diet[box.id] = box.checked;
        }
    });
    saveData();
}


/**
 * ==============================================================================
 * 7. RASTREADOR DE ÁGUA (WATER TRACKER)
 * ==============================================================================
 */

function setupWaterTracker() {
    const glasses = document.querySelectorAll('.glass-btn');
    
    // Configura o evento de clique para cada copo
    glasses.forEach((glass, index) => {
        glass.onclick = function() {
            // Se já está cheio e clica no último, esvazia
            if (this.classList.contains('filled')) {
                appState.water.glassesFilled--;
                this.classList.remove('filled');
            } else {
                // Se está vazio, enche ele
                appState.water.glassesFilled++;
                this.classList.add('filled');
            }
            
            // Trava para não ficar negativo ou maior que o total
            if (appState.water.glassesFilled < 0) appState.water.glassesFilled = 0;
            if (appState.water.glassesFilled > appState.water.dailyGoal) appState.water.glassesFilled = appState.water.dailyGoal;

            saveData();
            updateDashboardStats();
        };
    });
}

/**
 * Sincroniza visualmente os copos de água com a memória salva.
 */
function syncWaterUI() {
    const glasses = document.querySelectorAll('.glass-btn');
    const filledCount = appState.water.glassesFilled;
    
    glasses.forEach((glass, index) => {
        if (index < filledCount) {
            glass.classList.add('filled');
        } else {
            glass.classList.remove('filled');
        }
    });
}

function resetWater() {
    if (confirm("Tem certeza que deseja zerar a contagem de água de hoje?")) {
        appState.water.glassesFilled = 0;
        saveData();
        syncWaterUI();
        updateDashboardStats();
    }
}


/**
 * ==============================================================================
 * 8. LISTA DE COMPRAS (GROCERY)
 * ==============================================================================
 */

function setupGroceryTracker() {
    const groceryArea = document.querySelector('.grocery-list');
    if (!groceryArea) return;

    const groceryBoxes = groceryArea.querySelectorAll('input[type="checkbox"]');
    
    // Gera um ID falso se não tiver, e adiciona evento de salvar
    groceryBoxes.forEach((box, index) => {
        const boxId = `groc-${index}`;
        box.id = boxId; // Adiciona ID para salvar no state
        
        box.addEventListener('change', () => {
            appState.progress.grocery[boxId] = box.checked;
            saveData();
        });
    });
}

function syncGroceryUI() {
    const groceryArea = document.querySelector('.grocery-list');
    if (!groceryArea) return;
    
    const groceryBoxes = groceryArea.querySelectorAll('input[type="checkbox"]');
    groceryBoxes.forEach(box => {
        if (box.id && appState.progress.grocery[box.id]) {
            box.checked = true;
        }
    });
}


/**
 * ==============================================================================
 * 9. HISTÓRICO DE PESO (WEIGHT TRACKING)
 * ==============================================================================
 */

/**
 * Adiciona um novo peso à lista e atualiza a tabela.
 */
function addWeight() {
    const inputArea = document.getElementById("weight-input");
    const weightValue = parseFloat(inputArea.value);

    // Validação básica
    if (isNaN(weightValue) || weightValue < 50 || weightValue > 250) {
        alert("Por favor, insira um peso válido (ex: 107.5).");
        return;
    }

    const today = new Date().toLocaleDateString('pt-BR');
    
    // Verifica se já pesou hoje para atualizar em vez de duplicar
    const lastEntry = appState.weightHistory[appState.weightHistory.length - 1];
    
    if (lastEntry && lastEntry.date === today) {
        lastEntry.weight = weightValue;
    } else {
        appState.weightHistory.push({ date: today, weight: weightValue });
    }

    // Atualiza a configuração global com o novo peso atual
    appState.settings.weight = weightValue;
    
    inputArea.value = ''; // Limpa o campo
    saveData();
    syncWeightUI();
    updateDashboardStats();
}

/**
 * Constrói as linhas (`<tr>`) da tabela de histórico usando os dados salvos.
 */
function syncWeightUI() {
    const tbody = document.getElementById("weight-tbody");
    if (!tbody) return;
    
    tbody.innerHTML = ''; // Limpa a tabela atual

    // Pega o peso inicial para calcular a perda total
    const pesoInicial = appState.weightHistory[0].weight;

    // Recria as linhas, invertendo para mostrar a mais nova primeiro
    const historicoInvertido = [...appState.weightHistory].reverse();

    historicoInvertido.forEach((entry, index) => {
        const tr = document.createElement("tr");
        
        // Data
        const tdDate = document.createElement("td");
        tdDate.innerText = entry.date;
        
        // Peso
        const tdWeight = document.createElement("td");
        tdWeight.innerHTML = `<strong>${entry.weight.toFixed(1)} kg</strong>`;
        
        // Diferença (Calcula a diferença pro peso anterior)
        const tdDiff = document.createElement("td");
        if (index === historicoInvertido.length - 1) {
            tdDiff.innerText = "Inicial";
        } else {
            // Pega o peso da pesagem anterior (lembrando que a lista tá invertida)
            const pesoAnterior = historicoInvertido[index + 1].weight;
            const diff = entry.weight - pesoAnterior;
            
            if (diff > 0) {
                tdDiff.innerHTML = `<span class="text-danger">+${diff.toFixed(1)} kg ↗</span>`;
            } else if (diff < 0) {
                tdDiff.innerHTML = `<span style="color: var(--success);">${diff.toFixed(1)} kg ↘</span>`;
            } else {
                tdDiff.innerText = "Manteve =";
            }
        }

        tr.appendChild(tdDate);
        tr.appendChild(tdWeight);
        tr.appendChild(tdDiff);
        tbody.appendChild(tr);
    });
}


/**
 * ==============================================================================
 * 10. ATUALIZAÇÃO DA INTERFACE & UTILITÁRIOS
 * ==============================================================================
 */

/**
 * Função Mestre que roda ao iniciar para preencher a tela com os dados salvos.
 */
function syncUIData() {
    // 1. Marca os checkboxes da dieta salvos
    for (const [id, isChecked] of Object.entries(appState.progress.diet)) {
        const box = document.getElementById(id);
        if (box) box.checked = isChecked;
    }
    
    // 2. Sincroniza Água, Mercado e Peso
    syncWaterUI();
    syncGroceryUI();
    syncWeightUI();

    // 3. Preenche o Modal de Configurações
    const confPeso = document.getElementById("conf-peso");
    const confAltura = document.getElementById("conf-altura");
    if (confPeso) confPeso.value = appState.settings.weight;
    if (confAltura) confAltura.value = appState.settings.height;
    
    updateDashboardStats();
}

/**
 * Atualiza os grandes números na tela de "Visão Geral" (Dashboard)
 */
function updateDashboardStats() {
    // 1. Atualiza Água
    const dashWater = document.getElementById('dash-water');
    if (dashWater) {
        dashWater.innerText = `${appState.water.glassesFilled} / ${appState.water.dailyGoal} Copos`;
    }

    // 2. Atualiza Peso Atual
    const dashWeight = document.getElementById('dash-weight');
    if (dashWeight) {
        dashWeight.innerText = `${appState.settings.weight.toFixed(1)} kg`;
    }

    // 3. Atualiza Refeições do dia atual
    // (Lógica simples: conta quantos boxes de refeição estão marcados no painel ativo)
    const dashFood = document.getElementById('dash-food');
    const activePanel = document.querySelector('.day-panel[style*="block"]');
    
    if (dashFood && activePanel) {
        const checkboxes = activePanel.querySelectorAll('.meal-checkbox');
        let marcados = 0;
        checkboxes.forEach(b => { if(b.checked) marcados++ });
        dashFood.innerText = `${marcados} / ${checkboxes.length} Itens`;
    }
}


/**
 * ==============================================================================
 * 11. SISTEMA DE MODAL (CONFIGURAÇÕES) E RESET
 * ==============================================================================
 */

function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.add("open");
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove("open");
        
        // Se fechou as configurações, salva os dados dos inputs
        if (modalId === 'settings-modal') {
            const peso = parseFloat(document.getElementById("conf-peso").value);
            const altura = parseInt(document.getElementById("conf-altura").value);
            
            if (!isNaN(peso)) appState.settings.weight = peso;
            if (!isNaN(altura)) appState.settings.height = altura;
            
            saveData();
            updateDashboardStats();
        }
    }
}

/**
 * Apaga tudo como se o aplicativo tivesse acabado de ser instalado.
 * CUIDADO: Destrutivo!
 */
function clearAllData() {
    if (confirm("🚨 ATENÇÃO: Você tem certeza que deseja apagar TODO o seu histórico e começar do zero?")) {
        localStorage.removeItem(STORAGE_KEY);
        alert("Dados apagados. O sistema será reiniciado.");
        window.location.reload(); // Recarrega a página para limpar a memória
    }
}