// ============================================================================
// 0. CAPTURA DE ELEMENTOS DO DOM
// ============================================================================

const messageForm = document.getElementById("messageForm");
const messageInput = document.getElementById("messageInput");
const messagesContainer = document.getElementById("messages");
const welcomeSection = document.getElementById("welcome");
const contentArea = document.querySelector(".content");
const composerForm = document.querySelector(".composer");

const newPlanButton = document.getElementById("planButton");
const recentList = document.getElementById("recentList");

const settingsButton = document.getElementById("settingsButton");
const settingsSection = document.getElementById("settingsSection");
const settingsForm = document.getElementById("settingsForm");
const closeSettingsButton = document.getElementById("closeSettingsButton");

const activeProviderSelect = document.getElementById("activeProviderSelect");
const providerConfigSelect = document.getElementById("providerConfigSelect");

const systemPromptInput = document.getElementById("systemPromptInput");
const apiEndpointInput = document.getElementById("apiEndpointInput");
const apiKeyInput = document.getElementById("apiKeyInput");

const modalOverlay = document.getElementById("modalOverlay");
const modalIcon = document.getElementById("modalIcon");
const modalTitle = document.getElementById("modalTitle");
const modalMessage = document.getElementById("modalMessage");
const modalCancel = document.getElementById("modalCancel");
const modalConfirm = document.getElementById("modalConfirm");

// ============================================================================
// 1. CONSTANTES DE ARMAZENAMENTO E ESTADO INICIAL
// ============================================================================

const SETTINGS_STORAGE_KEY = "finance_ia_provider_settings_v1";
const CONVERSATIONS_STORAGE_KEY = "finance_ia_conversations_v1";

/**
 * Retorna a estrutura padrão de configurações caso não exista nada no localStorage.
 */
function getDefaultSettings() {
    return {
        activeProvider: "gemini",
        providers: {
            gemini: {
                systemPrompt: "",
                apiEndpoint: "",
                apiKey: ""
            },
            chatgpt: {
                systemPrompt: "",
                apiEndpoint: "",
                apiKey: ""
            }
        }
    };
}

/**
 * Carrega as configurações salvas no localStorage (ou usa o padrão).
 */
function loadSettings() {
    try {
        const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
        if (!saved) return getDefaultSettings();

        const parsed = JSON.parse(saved);
        const defaults = getDefaultSettings();

        return {
            activeProvider: parsed.activeProvider || defaults.activeProvider,
            providers: {
                gemini: { ...defaults.providers.gemini, ...(parsed.providers?.gemini || {}) },
                chatgpt: { ...defaults.providers.chatgpt, ...(parsed.providers?.chatgpt || {}) }
            }
        };
    } catch (error) {
        console.error("Erro ao carregar configurações:", error);
        return getDefaultSettings();
    }
}

/**
 * Salva o objeto de configurações atual no localStorage.
 */
function saveSettingsToStorage() {
     try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(assistantSettings));
    } catch (error) {
        console.error("Erro ao salvar configurações:", error);
    }
}

/**
 * Lê as conversas guardadas no localStorage.
 */
function loadConversations() {
    try {
        const saved = localStorage.getItem(CONVERSATIONS_STORAGE_KEY);
        if (!saved) {
            return { activeConversationId: null, conversations: [] };
        }

        const parsed = JSON.parse(saved);
        return {
            activeConversationId: parsed.activeConversationId || null,
            conversations: Array.isArray(parsed.conversations) ? parsed.conversations : []
        };
    } catch (error) {
        console.error("Erro ao carregar conversas:", error);
        return { activeConversationId: null, conversations: [] };
    }
}

/**
 * Grava o estado atual das conversas no localStorage.
 */
function saveConversationsToStorage() {
    try {
        localStorage.setItem(CONVERSATIONS_STORAGE_KEY, JSON.stringify(chatState));
    } catch (error) {
        console.error("Erro ao salvar conversas:", error);
    }
}

let assistantSettings = loadSettings();
let chatState = loadConversations();

// ============================================================================
// 2. MODAL PADRÃO DO SISTEMA
// ============================================================================

/**
 * Exibe o modal padrão e retorna uma promessa com a escolha do usuário.
 */
function mostrarModal({
    tipo = "sucesso",
    titulo = "Aviso",
    mensagem = "",
    confirmacao = false
}) {
    const icones = {
        sucesso: '<i class="fa-solid fa-circle-check"></i>',
        erro: '<i class="fa-solid fa-circle-xmark"></i>',
        atencao: '<i class="fa-solid fa-triangle-exclamation"></i>',
        confirmacao: '<i class="fa-solid fa-circle-question"></i>'
    };

    modalIcon.innerHTML = icones[tipo] || icones.sucesso;
    modalTitle.textContent = titulo;
    modalMessage.textContent = mensagem;
    modalCancel.style.display = confirmacao ? "inline-block" : "none";
    modalConfirm.textContent = confirmacao ? "Confirmar" : "Entendi";
    modalOverlay.style.display = "flex";

    return new Promise((resolve) => {
        function finalizar(resultado) {
            modalOverlay.style.display = "none";
            modalConfirm.removeEventListener("click", confirmar);
            modalCancel.removeEventListener("click", cancelar);
            resolve(resultado);
        }

        function confirmar() {
            finalizar(true);
        }

        function cancelar() {
            finalizar(false);
        }

        modalConfirm.addEventListener("click", confirmar);
        modalCancel.addEventListener("click", cancelar);
    });
}

// ============================================================================
// 2.1. RESPOSTAS AUTOMÁTICAS DO ASSISTENTE
// ============================================================================

//criei uma variavel para receber algumas frases prontas
const greetingMessages = [
    "Olá! Seja bem-vindo ao Finance IA. Como posso ajudar você hoje?",
    "Oi! Estou aqui para ajudar você a organizar suas finanças.",
    "Olá! Vamos trabalhar juntos para melhorar sua saúde financeira?",
    "Que bom ter você por aqui! Como podemos começar?",
    "Olá! Estou pronto para ajudar no seu planejamento financeiro.",
    "Oi! Vamos analisar suas finanças e encontrar boas oportunidades?",
    "Seja bem-vindo! Conte comigo para ajudar na sua organização financeira.",
    "Olá! Vamos dar mais um passo em direção aos seus objetivos financeiros?",
    "Oi! Estou aqui para ajudar você a tomar decisões financeiras mais conscientes.",
    "Olá! Como posso contribuir com seu planejamento financeiro hoje?"
];

/**
 * Seleciona 2 mensagens aleatórias sem repetir.
 */
function getRandomGreetings() {

    const shuffledMessages = [...greetingMessages]
        .sort(() => Math.random() - 0.5);
    //retorna 2 mensagens, caso queria aumentar/diminuir, basta alterar o segundo valor 
    return shuffledMessages.slice(0, 2);
}

/**
 * Exibe duas mensagens automáticas do assistente.
 */

async function sendGreetingMessages() {

    const greetings = getRandomGreetings();

    for (const message of greetings) {

        // Mostra o indicador de pensamento
        const typingIndicator = showTypingIndicator();

        // Aguarda entre 1,5 e 2,5 segundos
        const waitingTime = Math.floor(
            Math.random() * 1000 + 1500
        );

        await delay(waitingTime);

        // Remove o indicador
        typingIndicator.remove();

        // Exibe a resposta
        appendMessage(message, "assistant");

        // Salva no histórico
        recordMessageInHistory(message, "assistant");

        // Pequeno intervalo antes da próxima resposta
        await delay(500);
    }
}


// ============================================================================
// 3. MENSAGENS E ÁREA DE CONVERSA
// ============================================================================

/**
 * Cria e adiciona um balão de mensagem ao container.
 *
 * @param {string} text - Texto da mensagem.
 * @param {"user" | "assistant" | "typing"} role - Tipo da mensagem.
 * @returns {HTMLDivElement} Elemento criado.
 */
function appendMessage(text, role) {
    const messageElement = document.createElement("div");
    messageElement.className = `message ${role}`;
    messageElement.textContent = text;

    messagesContainer.appendChild(messageElement);

    if (contentArea) {
        contentArea.scrollTop = contentArea.scrollHeight;
    }

    return messageElement;
}

/**
 * Restaura a interface para o estado inicial de uma nova conversa.
 */
function startNewConversation() {
    closeSettingsPanel();

    messagesContainer.innerHTML = "";
    welcomeSection.classList.remove("is-hidden");
    messageInput.value = "";
    messageInput.focus();

    if (contentArea) {
        contentArea.scrollTop = 0;
        chatState.activeConversationId = null;
        saveConversationsToStorage();
        renderRecentList();
    }
}

messageForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const text = messageInput.value.trim();
    if (!text) return;

    welcomeSection.classList.add("is-hidden");
    // Exibe a mensagem do usuário
    appendMessage(text, "user");
    recordMessageInHistory(text, "user");
// Limpa o campo de mensagem
    messageInput.value = "";
    messageInput.focus();
    // Exibe 2 respostas aleatórias do assistente
    sendGreetingMessages();
});

if (newPlanButton) {
    newPlanButton.addEventListener("click", startNewConversation);
}

/**
 * Cria uma pausa para simular o processamento do assistente.
 */
function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}


/**
 * Exibe a animação de pensamento do assistente.
 */
function showTypingIndicator() {

    const typingElement = document.createElement("div");

    typingElement.className = "message assistant typing";
    typingElement.innerHTML = `
        <span></span>
        <span></span>
        <span></span>
    `;

    messagesContainer.appendChild(typingElement);

    if (contentArea) {
        contentArea.scrollTop = contentArea.scrollHeight;
    }

    return typingElement;
}


// ============================================================================
// 4. HISTÓRICO DE CONVERSAS E BARRA LATERAL
// ============================================================================

/**
 * Retorna a conversa ativa no momento, se houver.
 */
function getActiveConversation() {
    return (
        chatState.conversations.find(
            (conv) => conv.id === chatState.activeConversationId
        ) || null
    );
}

/**
 * Gera um título curto a partir da primeira mensagem da conversa.
 */
function buildConversationTitle(firstMessageText) {
    const cleanText = firstMessageText.replace(/\s+/g, " ").trim();
    return cleanText.length > 36 ? `${cleanText.slice(0, 36)}...` : cleanText;
}

/**
 * Salva uma mensagem dentro da conversa ativa ou cria uma nova conversa.
 */
function recordMessageInHistory(text, role) {
    let conversation = getActiveConversation();

    if (!conversation) {
        conversation = {
            id: `conv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            title: buildConversationTitle(text),
            provider: assistantSettings.activeProvider,
            createdAt: new Date().toISOString(),
            messages: []
        };

        chatState.conversations.unshift(conversation);
        chatState.activeConversationId = conversation.id;
    }

    conversation.messages.push({
        role,
        text,
        timestamp: new Date().toISOString()
    });

    saveConversationsToStorage();
    renderRecentList();
}

/**
 * Abre uma conversa salva na área central e atualiza o estado ativo.
 */
function openConversation(conversationId) {
    const conversation = chatState.conversations.find((c) => c.id === conversationId);
    if (!conversation) return;

    closeSettingsPanel();

    chatState.activeConversationId = conversation.id;
    saveConversationsToStorage();

    messagesContainer.innerHTML = "";
    welcomeSection.classList.add("is-hidden");

    conversation.messages.forEach((msg) => {
        appendMessage(msg.text, msg.role);
    });

    renderRecentList();
}

/**
 * Exclui uma conversa salva pelo ID e ajusta a tela se ela estava aberta.
 */
async function deleteConversation(conversationId) {
    const conversation = chatState.conversations.find((c) => c.id === conversationId);
    if (!conversation) return;

    const confirmed = await mostrarModal({
        tipo: "confirmacao",
        titulo: "Excluir conversa?",
        mensagem: `Deseja realmente excluir a conversa "${conversation.title}"?`,
        confirmacao: true
    });

    if (!confirmed) return;

    const wasActive = chatState.activeConversationId === conversationId;

    chatState.conversations = chatState.conversations.filter(
        (c) => c.id !== conversationId
    );

    if (wasActive) {
        const nextConversation = chatState.conversations[0] || null;
        chatState.activeConversationId = nextConversation ? nextConversation.id : null;

        saveConversationsToStorage();
        renderRecentList();

        if (nextConversation) {
            openConversation(nextConversation.id);
        } else {
            messagesContainer.innerHTML = "";
            welcomeSection.classList.remove("is-hidden");
            if (contentArea) {
                contentArea.scrollTop = 0;
            }
        }
        return;
    }

    saveConversationsToStorage();
    renderRecentList();
}

/**
 * Renderiza a lista de conversas recentes em #recentList.
 */
function renderRecentList() {
    if (!recentList) return;

    recentList.innerHTML = "";

    chatState.conversations.forEach((conv) => {
        const isActive = conv.id === chatState.activeConversationId;

        const row = document.createElement("div");
        row.className = "recent-row";
        if (isActive) {
            row.classList.add("active");
        }

        const itemButton = document.createElement("button");
        itemButton.type = "button";
        itemButton.className = "recent-item";
        itemButton.textContent = conv.title;
        itemButton.title = conv.title;
        if (isActive) {
            itemButton.classList.add("active");
        }
        itemButton.addEventListener("click", () => {
            openConversation(conv.id);
        });

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "delete-recent-button";
        deleteButton.setAttribute("aria-label", `Excluir conversa ${conv.title}`);
        deleteButton.title = "Excluir conversa";
        deleteButton.innerHTML = '<i class="fa-solid fa-trash" aria-hidden="true"></i>';

        deleteButton.addEventListener("click", (event) => {
            event.stopPropagation();
            deleteConversation(conv.id);
        });

        row.appendChild(itemButton);
        row.appendChild(deleteButton);
        recentList.appendChild(row);
    });
}

// ============================================================================
// 5. PAINEL DE CONFIGURAÇÕES MULTI-IA (GEMINI E CHATGPT)
// ============================================================================

/**
 * Preenche os campos do formulário conforme o provedor selecionado.
 *
 * @param {"gemini" | "chatgpt"} providerKey
 */
function populateConfigFields(providerKey) {
    const providerData = assistantSettings.providers[providerKey] || {
        systemPrompt: "",
        apiEndpoint: "",
        apiKey: ""
    };

    if (systemPromptInput) systemPromptInput.value = providerData.systemPrompt;
    if (apiEndpointInput) apiEndpointInput.value = providerData.apiEndpoint;
    if (apiKeyInput) apiKeyInput.value = providerData.apiKey;
}

/**
 * Abre o painel de configurações com os dados do provedor ativo.
 */
function openSettingsPanel() {
    if (!settingsSection) return;

    const currentProvider = assistantSettings.activeProvider;

    if (providerConfigSelect) {
        providerConfigSelect.value = currentProvider;
    }

    populateConfigFields(currentProvider);

    settingsSection.classList.remove("is-hidden");
    if (contentArea) contentArea.classList.add("is-hidden");
    if (composerForm) composerForm.classList.add("is-hidden");
}

/**
 * Fecha o painel de configurações e retorna à tela principal.
 */
function closeSettingsPanel() {
    if (!settingsSection) return;

    settingsSection.classList.add("is-hidden");
    if (contentArea) contentArea.classList.remove("is-hidden");
    if (composerForm) composerForm.classList.remove("is-hidden");

    if (messageInput) messageInput.focus();
}

if (settingsButton) {
    settingsButton.addEventListener("click", openSettingsPanel);
}

if (closeSettingsButton) {
    closeSettingsButton.addEventListener("click", closeSettingsPanel);
}

if (providerConfigSelect) {
    providerConfigSelect.addEventListener("change", (event) => {
        populateConfigFields(event.target.value);
    });
}

if (activeProviderSelect) {
    activeProviderSelect.addEventListener("change", (event) => {
        assistantSettings.activeProvider = event.target.value;
        saveSettingsToStorage();
    });
}

if (settingsForm) {
    settingsForm.addEventListener("submit", (event) => {
        event.preventDefault();

        const selectedProvider = providerConfigSelect
            ? providerConfigSelect.value
            : assistantSettings.activeProvider;

        assistantSettings.providers[selectedProvider] = {
            systemPrompt: systemPromptInput ? systemPromptInput.value.trim() : "",
            apiEndpoint: apiEndpointInput ? apiEndpointInput.value.trim() : "",
            apiKey: apiKeyInput ? apiKeyInput.value.trim() : ""
        };

        assistantSettings.activeProvider = selectedProvider;
        if (activeProviderSelect) {
            activeProviderSelect.value = selectedProvider;
        }

        saveSettingsToStorage();

        const providerLabel = selectedProvider === "gemini"
            ? "Google Gemini"
            : "OpenAI ChatGPT";

        mostrarModal({
            tipo: "sucesso",
            titulo: "Configurações salvas!",
            mensagem: `As configurações do ${providerLabel} foram salvas com sucesso.`
        });

        closeSettingsPanel();
    });
}

// ============================================================================
// 6. SINCRONIZAÇÃO INICIAL DA INTERFACE
// ============================================================================

if (activeProviderSelect) {
    activeProviderSelect.value = assistantSettings.activeProvider;
}