// ============================================================================
// 0. CAPTURA DE ELEMENTOS DO DOM
// ============================================================================

// Nesta seção, buscamos os elementos HTML que serão utilizados pelo JavaScript.
// O método getElementById busca um elemento pelo seu ID.
// O método querySelector busca um elemento utilizando um seletor CSS.

// Elementos responsáveis pelo envio e exibição das mensagens.
const messageForm = document.getElementById("messageForm");
const messageInput = document.getElementById("messageInput");
const messagesContainer = document.getElementById("messages");
const welcomeSection = document.getElementById("welcome");

// Elementos responsáveis pela área principal do chat.
const contentArea = document.querySelector(".content");
const composerForm = document.querySelector(".composer");

// Elementos da barra lateral.
const newPlanButton = document.getElementById("planButton");
const recentList = document.getElementById("recentList");

// Elementos do painel de configurações.
const settingsButton = document.getElementById("settingsButton");
const settingsSection = document.getElementById("settingsSection");
const settingsForm = document.getElementById("settingsForm");
const closeSettingsButton = document.getElementById("closeSettingsButton");

// Seletor responsável por identificar o provedor de IA ativo.
const activeProviderSelect = document.getElementById("activeProviderSelect");

// Campos de configuração dos provedores.
const systemPromptInput = document.getElementById("systemPromptInput");
const apiEndpointInput = document.getElementById("apiEndpointInput");
const apiKeyInput = document.getElementById("apiKeyInput");
const testModeToggle = document.getElementById("testModeToggle");

// Elementos utilizados pelo modal padrão do sistema.
const modalOverlay = document.getElementById("modalOverlay");
const modalIcon = document.getElementById("modalIcon");
const modalTitle = document.getElementById("modalTitle");
const modalMessage = document.getElementById("modalMessage");
const modalCancel = document.getElementById("modalCancel");
const modalConfirm = document.getElementById("modalConfirm");


// ============================================================================
// 1. CONSTANTES DE ARMAZENAMENTO E ESTADO INICIAL
// ============================================================================

// Identificadores utilizados pelo localStorage.
//
// O localStorage permite armazenar informações no navegador,
// mantendo os dados mesmo depois de fechar ou atualizar a página.
//
// Cada constante representa uma identificação diferente para evitar
// misturar as configurações dos provedores com o histórico de conversas.

const SETTINGS_STORAGE_KEY = "finance_ia_provider_settings_v1";
const CONVERSATIONS_STORAGE_KEY = "finance_ia_conversations_v1";


/**
 * Retorna a estrutura padrão de configurações.
 *
 * Essa estrutura é utilizada quando ainda não existem configurações
 * salvas no localStorage ou quando ocorre um erro na leitura.
 *
 * Cada provedor possui seu próprio prompt e endpoint.
 */
function getDefaultSettings() {
    return {
        activeProvider: "gemini",
        testMode: true,
        providers: {
            gemini: {
                systemPrompt: "",
                apiEndpoint: "",
            },

            chatgpt: {
                systemPrompt: "",
                apiEndpoint: "",
            }
        }
    };
}


/**
 * Recupera as configurações armazenadas no localStorage.
 *
 * O JSON.parse transforma o conteúdo armazenado em texto
 * novamente em um objeto JavaScript.
 *
 * Caso não existam configurações salvas, utiliza a estrutura padrão.
 */
function loadSettings() {
    try {
        const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);

        if (!saved) {
            return getDefaultSettings();
        }

        const parsed = JSON.parse(saved);
        const defaults = getDefaultSettings();

        return {
    activeProvider: parsed.activeProvider || defaults.activeProvider,

    testMode: typeof parsed.testMode === "boolean"
        ? parsed.testMode
        : defaults.testMode,

    providers: {
                gemini: {
                    systemPrompt:
                        parsed.providers?.gemini?.systemPrompt || "",

                    apiEndpoint:
                        parsed.providers?.gemini?.apiEndpoint || ""
                },

                chatgpt: {
                    systemPrompt:
                        parsed.providers?.chatgpt?.systemPrompt || "",

                    apiEndpoint:
                        parsed.providers?.chatgpt?.apiEndpoint || ""
                }
            }
        };

    } catch (error) {

        // Registra no console o erro ocorrido durante a recuperação.
        console.error("Erro ao carregar configurações:", error);

        // Retorna as configurações padrão.
        return getDefaultSettings();
    }
}


/**
 * Salva as configurações atuais no localStorage.
 *
 * JSON.stringify transforma o objeto JavaScript em texto,
 * permitindo que ele seja armazenado no navegador.
 */
function saveSettingsToStorage() {
    try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(assistantSettings));

    } catch (error) {

        // Exibe o erro caso não seja possível salvar as configurações.
        console.error("Erro ao salvar configurações:", error);
    }
}


// Configurações temporárias dos provedores.
//
// Diferentemente do assistantSettings, esse objeto não é salvo
// no localStorage.
//
// Atualmente, ele mantém as API Keys somente durante a execução
// da aplicação.
//
// IMPORTANTE: isso não protege a chave contra inspeção pelo navegador.
// Não utilizar essa abordagem para publicar chaves reais em produção.

const runtimeConfig = {
    gemini: {
        apiKey: ""
    },

    chatgpt: {
        apiKey: ""
    }
};


/**
 * Recupera as conversas armazenadas no localStorage.
 *
 * Caso não exista histórico, retorna uma estrutura inicial
 * com uma lista vazia e nenhuma conversa ativa.
 */
function loadConversations() {
    try {
        const saved = localStorage.getItem(CONVERSATIONS_STORAGE_KEY);

        if (!saved) {
            return {
                activeConversationId: null,
                conversations: []
            };
        }

        const parsed = JSON.parse(saved);

        return {
            activeConversationId: parsed.activeConversationId || null,

            // Verifica se o histórico recuperado realmente é um array.
            conversations: Array.isArray(parsed.conversations)
                ? parsed.conversations
                : []
        };

    } catch (error) {

        console.error("Erro ao carregar conversas:", error);

        // Retorna o estado inicial caso ocorra algum erro.
        return {
            activeConversationId: null,
            conversations: []
        };
    }
}


/**
 * Salva o estado atual das conversas no localStorage.
 *
 * O objeto chatState contém:
 * - Identificador da conversa ativa.
 * - Lista de conversas.
 * - Mensagens registradas em cada conversa.
 */
function saveConversationsToStorage() {
    try {
        localStorage.setItem(CONVERSATIONS_STORAGE_KEY, JSON.stringify(chatState));

    } catch (error) {

        console.error("Erro ao salvar conversas:", error);
    }
}


// Inicialização dos estados principais da aplicação.
//
// assistantSettings guarda as configurações dos provedores.
// chatState guarda o histórico e identifica a conversa ativa.
//
// Essas variáveis são inicializadas recuperando os dados armazenados.

let assistantSettings = loadSettings();
let chatState = loadConversations();


// ============================================================================
// 2. MODAL PADRÃO DO SISTEMA
// ============================================================================

/**
 * Exibe o modal padrão do sistema.
 *
 * Parâmetros:
 * tipo: define o tipo visual da mensagem.
 * titulo: define o título apresentado.
 * mensagem: define o conteúdo apresentado.
 * confirmacao: determina se o modal terá opção de cancelar.
 *
 * A função retorna uma Promise para permitir que outras funções
 * aguardem a escolha do usuário.
 */
function mostrarModal({
    tipo = "sucesso",
    titulo = "Aviso",
    mensagem = "",
    confirmacao = false
}) {

    // Associação entre o tipo do modal e seu respectivo ícone.
    const icones = {
        sucesso: '<i class="fa-solid fa-circle-check"></i>',
        erro: '<i class="fa-solid fa-circle-xmark"></i>',
        atencao: '<i class="fa-solid fa-triangle-exclamation"></i>',
        confirmacao: '<i class="fa-solid fa-circle-question"></i>'
    };

    // Atualiza o conteúdo visual do modal.
    modalIcon.innerHTML = icones[tipo] || icones.sucesso;
    modalTitle.textContent = titulo;
    modalMessage.textContent = mensagem;

    // Exibe o botão cancelar somente quando existe uma confirmação.
    modalCancel.style.display = confirmacao ? "inline-block" : "none";

    // Altera o texto do botão principal conforme o tipo de modal.
    modalConfirm.textContent = confirmacao ? "Confirmar" : "Entendi";

    // Torna o modal visível.
    modalOverlay.style.display = "flex";


    // Promise permite aguardar a decisão do usuário.
    return new Promise((resolve) => {

        // Finaliza o modal e devolve o resultado da escolha.
        function finalizar(resultado) {

            modalOverlay.style.display = "none";

            // Remove os eventos para evitar acumular listeners
            // a cada nova abertura do modal.
            modalConfirm.removeEventListener("click", confirmar);
            modalCancel.removeEventListener("click", cancelar);

            resolve(resultado);
        }

        // Representa a confirmação do usuário.
        function confirmar() {
            finalizar(true);
        }

        // Representa o cancelamento da operação.
        function cancelar() {
            finalizar(false);
        }

        // Registra os eventos dos botões.
        modalConfirm.addEventListener("click", confirmar);
        modalCancel.addEventListener("click", cancelar);
    });
}


// ============================================================================
// 2.1. RESPOSTAS AUTOMÁTICAS DO ASSISTENTE
// ============================================================================

// Lista de mensagens predefinidas utilizadas para simular
// as respostas do assistente.
//
// Neste momento, as mensagens não são geradas por uma IA.
// São textos definidos previamente no código.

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
 * Seleciona duas mensagens aleatórias da lista.
 *
 * O operador spread (...) cria uma cópia do array original.
 * O método sort() embaralha essa cópia.
 * O método slice(0, 2) retorna os dois primeiros elementos.
 *
 * Dessa forma, a lista original permanece preservada.
 */
function getRandomGreetings() {

    const shuffledMessages = [...greetingMessages]
        .sort(() => Math.random() - 0.5);

    // O segundo parâmetro do slice determina quantas mensagens serão retornadas.
    return shuffledMessages.slice(0, 2);
}


/**
 * Simula o comportamento de resposta do assistente.
 *
 * Para cada mensagem selecionada:
 * 1. Exibe o indicador de digitação.
 * 2. Aguarda um intervalo aleatório.
 * 3. Remove o indicador.
 * 4. Exibe a mensagem.
 * 5. Registra a resposta no histórico.
 */
async function sendGreetingMessages() {

    const greetings = getRandomGreetings();

    // Percorre as mensagens selecionadas, uma de cada vez.
    for (const message of greetings) {

        // Exibe o indicador visual de que o assistente está pensando.
        const typingIndicator = showTypingIndicator();

        // Gera um tempo aleatório entre 1.500 e 2.500 milissegundos.
        const waitingTime = Math.floor(
            Math.random() * 1000 + 1500
        );

        // Aguarda o tempo calculado antes de apresentar a mensagem.
        await delay(waitingTime);

        // Remove o indicador de digitação.
        typingIndicator.remove();

        // Insere a resposta do assistente na área de mensagens.
        appendMessage(message, "assistant");

        // Registra a resposta no histórico da conversa.
        recordMessageInHistory(message, "assistant");

        // Aguarda meio segundo antes de apresentar a próxima mensagem.
        await delay(500);
    }
}


// ============================================================================
// 3. MENSAGENS E ÁREA DE CONVERSA
// ============================================================================

/**
 * Cria e adiciona um balão de mensagem ao container.
 *
 * @param {string} text - Texto que será exibido.
 * @param {"user" | "assistant" | "typing"} role - Identifica o tipo da mensagem.
 * @returns {HTMLDivElement} Elemento HTML criado.
 *
 * O parâmetro role permite diferenciar visualmente
 * as mensagens do usuário e do assistente.
 */
function appendMessage(text, role) {

    // Cria um novo elemento div.
    const messageElement = document.createElement("div");

    // Define as classes CSS conforme o tipo de mensagem.
    const messageClass = `message ${role}`;
    messageElement.className = messageClass;

    // Insere o texto da mensagem.
    messageElement.textContent = text;

    // Adiciona o elemento criado ao container de mensagens.
    messagesContainer.appendChild(messageElement);

    // Desloca a área de conversa até a última mensagem.
    if (contentArea) {
        contentArea.scrollTop = contentArea.scrollHeight;
    }

    // Devolve o elemento criado para permitir sua utilização em outras funções.
    return messageElement;
}


/**
 * Prepara a interface para iniciar uma nova conversa.
 *
 * Limpa as mensagens apresentadas e restaura a tela inicial.
 * Também redefine o identificador da conversa ativa.
 */
function startNewConversation() {

    // Fecha o painel de configurações, caso esteja aberto.
    closeSettingsPanel();

    // Remove as mensagens exibidas na tela.
    messagesContainer.innerHTML = "";

    // Exibe novamente a apresentação inicial.
    welcomeSection.classList.remove("is-hidden");

    // Limpa o campo de digitação.
    messageInput.value = "";

    // Coloca o cursor no campo de mensagem.
    messageInput.focus();

    // Volta a área de conversa para o início, caso ela exista.
    if (contentArea) {
        contentArea.scrollTop = 0;
    }

    // Limpa o identificador da conversa ativa independentemente
    // da existência do elemento visual contentArea.
    chatState.activeConversationId = null;
    saveConversationsToStorage();
    renderRecentList();
}


// Evento executado quando o usuário envia uma mensagem.
messageForm.addEventListener("submit", (event) => {

    // Impede que o formulário recarregue a página.
    event.preventDefault();

    // Recupera o texto digitado e remove espaços desnecessários.
    const text = messageInput.value.trim();

    // Não permite o envio de mensagens vazias.
    if (!text) return;

    // Esconde a mensagem de boas-vindas.
    welcomeSection.classList.add("is-hidden");

    // Exibe a mensagem enviada pelo usuário.
    appendMessage(text, "user");

    // Registra a mensagem do usuário no histórico.
    recordMessageInHistory(text, "user");

    // Limpa o campo de digitação.
    messageInput.value = "";

    // Mantém o cursor no campo para facilitar a próxima mensagem.
    messageInput.focus();

    // Executa a simulação das respostas automáticas.
    // Verifica se o Modo de Testes está ativado.
if (assistantSettings.testMode) {

    // Executa as respostas simuladas.
    sendGreetingMessages();

} else {

    // Informa que a integração real ainda não está disponível.
    mostrarModal({
        tipo: "atencao",
        titulo: "Integração não disponível",
        mensagem: "O Modo de Testes está desativado e a integração com o provedor de IA ainda não foi implementada."
    });

}
});


// Evento do botão responsável por iniciar uma nova conversa.
if (newPlanButton) {
    newPlanButton.addEventListener("click", startNewConversation);
}


/**
 * Cria uma pausa utilizando Promise e setTimeout.
 *
 * O parâmetro ms representa o tempo de espera em milissegundos.
 * A função é utilizada em conjunto com await.
 */
function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}


/**
 * Cria o indicador visual de digitação do assistente.
 *
 * O elemento contém três spans que são utilizados pelo CSS
 * para produzir a animação de pensamento.
 */
function showTypingIndicator() {

    // Cria o elemento principal do indicador.
    const typingElement = document.createElement("div");

    // Define as classes responsáveis pela aparência.
    typingElement.className = "message assistant typing";

    // Insere três elementos span utilizados na animação.
    typingElement.innerHTML = `
        <span></span>
        <span></span>
        <span></span>
    `;

    // Adiciona o indicador à área de mensagens.
    messagesContainer.appendChild(typingElement);

    // Mantém a área de conversa posicionada no final.
    if (contentArea) {
        contentArea.scrollTop = contentArea.scrollHeight;
    }

    // Retorna o elemento para que possa ser removido posteriormente.
    return typingElement;
}


// ============================================================================
// 4. HISTÓRICO DE CONVERSAS E BARRA LATERAL
// ============================================================================

/**
 * Recupera a conversa que está ativa no momento.
 *
 * O método find() procura uma conversa cujo ID seja igual
 * ao identificador armazenado em activeConversationId.
 *
 * Caso não encontre nenhuma conversa, retorna null.
 */
function getActiveConversation() {

    return (
        chatState.conversations.find(
            (conv) => conv.id === chatState.activeConversationId
        ) || null
    );
}


/**
 * Gera um título curto para identificar uma conversa.
 *
 * A função utiliza a primeira mensagem como base.
 * Caso o texto ultrapasse 36 caracteres, ele será cortado.
 */
function buildConversationTitle(firstMessageText) {

    // Substitui sequências de espaços por apenas um espaço.
    const cleanText = firstMessageText.replace(/\s+/g, " ").trim();

    // Limita o título a 36 caracteres.
    return cleanText.length > 36
        ? `${cleanText.slice(0, 36)}...`
        : cleanText;
}


/**
 * Registra uma mensagem no histórico.
 *
 * Se não existir uma conversa ativa, cria uma nova.
 * Depois, adiciona a mensagem e salva o estado atualizado.
 *
 * @param {string} text - Conteúdo da mensagem.
 * @param {string} role - Identifica quem enviou a mensagem.
 */
function recordMessageInHistory(text, role) {

    // Tenta recuperar a conversa ativa.
    let conversation = getActiveConversation();

    // Caso não exista uma conversa ativa, cria uma nova.
    if (!conversation) {

        conversation = {
            // Gera um identificador utilizando data e valor aleatório.
            id: `conv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,

            // Utiliza a primeira mensagem para gerar o título.
            title: buildConversationTitle(text),

            // Registra o provedor ativo no momento da criação.
            provider: assistantSettings.activeProvider,

            // Registra a data e hora da criação.
            createdAt: new Date().toISOString(),

            // Inicializa a lista de mensagens.
            messages: []
        };

        // Adiciona a nova conversa no início da lista.
        chatState.conversations.unshift(conversation);

        // Define essa conversa como a conversa ativa.
        chatState.activeConversationId = conversation.id;
    }

    // Adiciona a mensagem ao array da conversa.
    conversation.messages.push({
        role,
        text,

        // Registra a data e hora da mensagem.
        timestamp: new Date().toISOString()
    });

    // Persiste o histórico atualizado.
    saveConversationsToStorage();

    // Atualiza a lista de conversas recentes.
    renderRecentList();
}


/**
 * Abre uma conversa armazenada no histórico.
 *
 * Recupera as mensagens da conversa selecionada,
 * apresenta o conteúdo na área principal e atualiza
 * o identificador da conversa ativa.
 *
 * @param {string} conversationId - Identificador da conversa.
 */
function openConversation(conversationId) {

    // Localiza a conversa pelo identificador.
    const conversation = chatState.conversations.find((c) => c.id === conversationId);

    // Encerra a execução caso a conversa não exista.
    if (!conversation) return;

    // Fecha o painel de configurações.
    closeSettingsPanel();

    // Atualiza a conversa ativa.
    chatState.activeConversationId = conversation.id;

    // Salva o estado atualizado.
    saveConversationsToStorage();

    // Limpa as mensagens atualmente exibidas.
    messagesContainer.innerHTML = "";

    // Esconde a apresentação inicial.
    welcomeSection.classList.add("is-hidden");

    // Percorre o histórico e apresenta cada mensagem.
    conversation.messages.forEach((msg) => {
        appendMessage(msg.text, msg.role);
    });

    // Atualiza o destaque da conversa na barra lateral.
    renderRecentList();
}


/**
 * Exclui uma conversa do histórico.
 *
 * Antes de excluir, solicita confirmação ao usuário.
 * Se a conversa excluída estiver aberta, apresenta outra conversa
 * ou retorna a interface para a tela inicial.
 *
 * @param {string} conversationId - Identificador da conversa.
 */
async function deleteConversation(conversationId) {

    // Localiza a conversa que será excluída.
    const conversation = chatState.conversations.find((c) => c.id === conversationId);

    // Encerra se a conversa não for encontrada.
    if (!conversation) return;

    // Solicita confirmação antes de executar a exclusão.
    const confirmed = await mostrarModal({
        tipo: "confirmacao",
        titulo: "Excluir conversa?",
        mensagem: `Deseja realmente excluir a conversa "${conversation.title}"?`,
        confirmacao: true
    });

    // Se o usuário cancelar, interrompe a operação.
    if (!confirmed) return;

    // Verifica se a conversa excluída é a conversa atualmente aberta.
    const wasActive = chatState.activeConversationId === conversationId;

    // Remove a conversa da lista.
    chatState.conversations = chatState.conversations.filter(
        (c) => c.id !== conversationId
    );

    // Se a conversa excluída estava ativa, ajusta a interface.
    if (wasActive) {

        // Recupera a próxima conversa disponível.
        const nextConversation = chatState.conversations[0] || null;

        // Define o novo identificador ativo.
        chatState.activeConversationId = nextConversation
            ? nextConversation.id
            : null;

        saveConversationsToStorage();
        renderRecentList();

        // Se existir outra conversa, abre seu conteúdo.
        if (nextConversation) {

            openConversation(nextConversation.id);

        } else {

            // Caso não exista outra conversa, restaura a tela inicial.
            messagesContainer.innerHTML = "";
            welcomeSection.classList.remove("is-hidden");

            if (contentArea) {
                contentArea.scrollTop = 0;
            }
        }

        return;
    }

    // Se a conversa excluída não estava ativa,
    // apenas salva e atualiza a lista.
    saveConversationsToStorage();
    renderRecentList();
}


/**
 * Renderiza a lista de conversas recentes na barra lateral.
 *
 * Para cada conversa, cria:
 * - Um botão para abrir a conversa.
 * - Um botão para excluir a conversa.
 *
 * Também identifica visualmente qual conversa está ativa.
 */
function renderRecentList() {

    // Verifica se o elemento da lista existe no HTML.
    if (!recentList) return;

    // Limpa a lista antes de reconstruí-la.
    recentList.innerHTML = "";

    // Percorre todas as conversas armazenadas.
    chatState.conversations.forEach((conv) => {

        // Verifica se esta conversa está ativa.
        const isActive = conv.id === chatState.activeConversationId;

        // Cria o container de cada item da lista.
        const row = document.createElement("div");
        row.className = "recent-row";

        // Adiciona a classe visual quando a conversa está ativa.
        if (isActive) {
            row.classList.add("active");
        }

        // Cria o botão que abre a conversa.
        const itemButton = document.createElement("button");

        itemButton.type = "button";
        itemButton.className = "recent-item";
        itemButton.textContent = conv.title;
        itemButton.title = conv.title;

        if (isActive) {
            itemButton.classList.add("active");
        }

        // Ao clicar, abre a conversa correspondente.
        itemButton.addEventListener("click", () => {
            openConversation(conv.id);
        });

        // Cria o botão de exclusão.
        const deleteButton = document.createElement("button");

        deleteButton.type = "button";
        deleteButton.className = "delete-recent-button";

        // Define um texto acessível para leitores de tela.
        deleteButton.setAttribute(
            "aria-label",
            `Excluir conversa ${conv.title}`
        );

        deleteButton.title = "Excluir conversa";

        // Insere o ícone de lixeira.
        deleteButton.innerHTML = '<i class="fa-solid fa-trash" aria-hidden="true"></i>';

        // Executa a exclusão quando o botão for clicado.
        deleteButton.addEventListener("click", (event) => {

            // Impede que o clique também acione o botão de abrir conversa.
            event.stopPropagation();

            deleteConversation(conv.id);
        });

        // Organiza os elementos dentro do container.
        row.appendChild(itemButton);
        row.appendChild(deleteButton);

        // Adiciona o item à lista da barra lateral.
        recentList.appendChild(row);
    });
}


// ============================================================================
// 5. PAINEL DE CONFIGURAÇÕES MULTI-IA (GEMINI E CHATGPT)
// ============================================================================

/**
 * Preenche os campos do formulário conforme o provedor selecionado.
 *
 * @param {"gemini" | "chatgpt"} providerKey - Identificador do provedor.
 *
 * Recupera:
 * - Prompt de sistema.
 * - Endpoint da API.
 * - API Key temporária.
 */
function populateConfigFields(providerKey) {

    // Recupera as configurações persistentes do provedor.
    const providerData = assistantSettings.providers[providerKey];

    // Recupera as configurações temporárias do provedor.
    const temporaryData = runtimeConfig[providerKey];

    // Impede o acesso a um provedor inexistente.
    if (!providerData || !temporaryData) {
        console.error("Configuração de provedor inválida:", providerKey);
        return;
    }

    // Preenche o campo de prompt.
    if (systemPromptInput) {
        systemPromptInput.value = providerData.systemPrompt;
    }

    // Preenche o campo de endpoint.
    if (apiEndpointInput) {
        apiEndpointInput.value = providerData.apiEndpoint;
    }

    // Preenche o campo de API Key com o valor temporário.
    if (apiKeyInput) {
        apiKeyInput.value = temporaryData.apiKey;
    }
}


/**
 * Abre o painel de configurações.
 *
 * Identifica o provedor ativo e carrega seus dados nos campos.
 * Depois, oculta a área principal do chat enquanto o painel
 * de configurações estiver aberto.
 */
function openSettingsPanel() {

    // Interrompe a função caso o painel não exista.
    if (!settingsSection) return;

    // Recupera o provedor atualmente selecionado.
  const currentProvider = assistantSettings.activeProvider;

// Preenche os campos com as configurações do provedor ativo.
populateConfigFields(currentProvider);

    // Atualiza o checkbox conforme a configuração salva.
if (testModeToggle) {
    testModeToggle.checked = assistantSettings.testMode;
}

    // Exibe o painel de configurações.
    settingsSection.classList.remove("is-hidden");

    // Oculta a área principal do chat.
    if (contentArea) contentArea.classList.add("is-hidden");

    // Oculta o campo de envio de mensagens.
    if (composerForm) composerForm.classList.add("is-hidden");
}


/**
 * Fecha o painel de configurações.
 *
 * Restaura a área principal do chat e permite que o usuário
 * volte a interagir com a conversa.
 */
function closeSettingsPanel() {

    if (!settingsSection) return;

    // Oculta o painel de configurações.
    settingsSection.classList.add("is-hidden");

    // Restaura a área principal.
    if (contentArea) contentArea.classList.remove("is-hidden");

    // Restaura o campo de envio de mensagens.
    if (composerForm) composerForm.classList.remove("is-hidden");

    // Retorna o cursor ao campo de mensagem.
    if (messageInput) messageInput.focus();
}


// Abre as configurações quando o botão correspondente é clicado.
if (settingsButton) {
    settingsButton.addEventListener("click", openSettingsPanel);
}


// Fecha as configurações quando o botão de fechar é clicado.
if (closeSettingsButton) {
    closeSettingsButton.addEventListener("click", closeSettingsPanel);
}


// Monitora a alteração do provedor de IA.
//
// Verifica se o provedor existe, atualiza o estado da aplicação
// e salva a seleção no localStorage.
if (activeProviderSelect) {
    activeProviderSelect.addEventListener("change", (event) => {

        const selectedProvider = event.target.value;

        // Verifica se o provedor existe nas configurações.
        if (!assistantSettings.providers[selectedProvider] ||
            !runtimeConfig[selectedProvider]) {

            mostrarModal({
                tipo: "erro",
                titulo: "Provedor inválido",
                mensagem: "O provedor selecionado não é válido."
            });

            return;
        }

        // Atualiza somente o provedor ativo.
        // O Modo de Testes é salvo pelo formulário de configurações,
        // e não deve ser alterado ao trocar apenas o provedor.
        assistantSettings.activeProvider = selectedProvider;

        // Persiste a seleção do provedor no navegador.
        saveSettingsToStorage();

        // Se o painel estiver aberto, atualiza os campos.
        if (settingsSection &&
            !settingsSection.classList.contains("is-hidden")) {

            populateConfigFields(selectedProvider);
        }
    });
}


// Processa o envio do formulário de configurações.
//
// Salva o prompt e o endpoint nas configurações persistentes.
// A API Key é mantida apenas no objeto temporário runtimeConfig.
if (settingsForm) {
    settingsForm.addEventListener("submit", (event) => {

        // Impede o comportamento padrão de envio do formulário.
        event.preventDefault();

        // Identifica o provedor selecionado.
        const selectedProvider = activeProviderSelect
            ? activeProviderSelect.value
            : assistantSettings.activeProvider;

        // Verifica se o provedor existe.
        if (!assistantSettings.providers[selectedProvider] ||
            !runtimeConfig[selectedProvider]) {

            mostrarModal({
                tipo: "erro",
                titulo: "Provedor inválido",
                mensagem: "Selecione um provedor de IA válido."
            });

            return;
        }

        // Atualiza as configurações persistentes do provedor.
        assistantSettings.providers[selectedProvider] = {

            // Recupera o prompt e remove espaços nas extremidades.
            systemPrompt: systemPromptInput
                ? systemPromptInput.value.trim()
                : "",

            // Recupera o endpoint e remove espaços nas extremidades.
            apiEndpoint: apiEndpointInput
                ? apiEndpointInput.value.trim()
                : ""
        };

        // Atualiza a API Key no objeto temporário.
        runtimeConfig[selectedProvider].apiKey =
            apiKeyInput ? apiKeyInput.value.trim() : "";

        // Atualiza o provedor ativo.
        assistantSettings.activeProvider = selectedProvider;

        // Salva também o estado atual do Modo de Testes.
        // O checkbox é lido no envio do formulário, evitando que
        // a configuração fique apenas alterada visualmente.
        if (testModeToggle) {
            assistantSettings.testMode = testModeToggle.checked;
        }

        // Persiste as configurações no navegador.
        saveSettingsToStorage();

        // Define o nome que será apresentado no modal.
        const providerLabel = selectedProvider === "gemini"
            ? "Google Gemini"
            : "OpenAI ChatGPT";

        // Informa que as configurações foram salvas.
        mostrarModal({
            tipo: "sucesso",
            titulo: "Configurações salvas!",
            mensagem: `As configurações do ${providerLabel} foram salvas com sucesso.`
        });

        // Fecha o painel de configurações.
        closeSettingsPanel();
    });
}


// ============================================================================
// 6. SINCRONIZAÇÃO INICIAL DA INTERFACE
// ============================================================================

// Quando a aplicação é carregada, sincroniza o seletor HTML
// com o provedor recuperado das configurações armazenadas.
//
// Dessa forma, a interface apresenta o provedor que estava selecionado
// na última utilização.
if (activeProviderSelect) {
    activeProviderSelect.value = assistantSettings.activeProvider;
}