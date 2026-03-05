// ====== Configuração de Logs ======
let enableLogs = false;
function log(...args) {
  if (enableLogs) console.log(...args);
}

// ====== Substitui o conteúdo do editor ======
async function modifyMessage(editorElement, savedName) {
  const name = savedName?.trim();
  if (!name) {
    log("[modifyMessage] Nenhum nome definido — não será adicionado prefixo.");
    return;
  }

  const currentText = editorElement.innerText.trim();
  if (!currentText) {
    log("[modifyMessage] Campo vazio, abortando.");
    return;
  }

  // Evita duplicar prefixo
  if (currentText.startsWith(`*${name}:*`)) {
    log("[modifyMessage] Prefixo já existe, ignorando.");
    return;
  }

  const formattedMessage = `*${name}:*\n${currentText}`;
  log("[modifyMessage] Novo conteúdo formatado:", formattedMessage);

  editorElement.focus();

  // Seleciona e insere o novo texto preservando a formatação
  const selection = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(editorElement);
  selection.removeAllRanges();
  selection.addRange(range);

  const dataTransfer = new DataTransfer();
  dataTransfer.setData("text/plain", formattedMessage);
  editorElement.dispatchEvent(new ClipboardEvent("paste", {
    clipboardData: dataTransfer,
    bubbles: true,
    cancelable: true
  }));
  log("[modifyMessage] Texto modificado com sucesso.");
}

// ====== Controle de envio ======
let isSimulating = false;

async function handleSendAction(editorElement, savedName) {
  log("[handleSendAction] Formatando mensagem...");
  await modifyMessage(editorElement, savedName);

  // Aguarda o WhatsApp/Lexical processar a colagem (crucial no React)
  return new Promise((resolve) => {
    setTimeout(() => {
      log("[handleSendAction] Disparando Enter físico...");

      // Simula Enter final
      editorElement.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          keyCode: 13,
          code: "Enter",
          which: 13,
          bubbles: true,
          cancelable: true,
        })
      );

      // Garante que a caixa de texto seja limpa após o envio fantasma
      setTimeout(() => {
        editorElement.innerHTML = '';
        editorElement.dispatchEvent(new Event("input", { bubbles: true }));
        isSimulating = false;
        resolve();
      }, 50);

    }, 20); // Delay curto para processamento do DOM
  });
}

async function handleKeydown(e, editorElement, savedName) {
  if (isSimulating) return;
  if (e.key === "Enter" && !e.shiftKey) {
    log("[handleKeydown] Enter detectado, iniciando envio...");
    e.preventDefault();
    e.stopImmediatePropagation();
    isSimulating = true; // Trava síncrona para não duplicar

    // 🔹 Busca sempre o nome atualizado no armazenamento
    chrome.storage.local.get(["savedName"], async (result) => {
      await handleSendAction(editorElement, result.savedName || savedName || null);
    });
  }
}


// ====== Vincula listeners ======
function attachListeners(mainElement, savedName) {
  log(`[attachListeners] Reanexando listeners com nome: ${savedName}`);

  function bindEditor(editorElement) {
    if (!editorElement) return;

    // Evita acumular múltiplos listeners da nossa extensão
    if (editorElement._hasKeydownListener) {
      editorElement.removeEventListener("keydown", editorElement._keydownHandler, true);
    }

    log("[attachListeners] Campo de texto encontrado, aplicando listener!");
    const handler = (e) => handleKeydown(e, editorElement, savedName);
    editorElement._keydownHandler = handler;
    editorElement._hasKeydownListener = true;
    editorElement.addEventListener("keydown", handler, true);

    observeSendButton(mainElement, editorElement, savedName);
  }

  const editorElement = mainElement.querySelector(
    'div[contenteditable="true"][data-lexical-editor][role="textbox"]'
  );
  if (editorElement) bindEditor(editorElement);
}

// ====== Botão de enviar ======
function observeSendButton(mainElement, editorElement, savedName) {
  const button = mainElement.querySelector('div[role="button"][aria-label="Enviar"]');
  if (!button) return;

  // Se já tiver listener, remove o antigo
  if (button._hasSendListener) {
    button.removeEventListener("click", button._sendHandler, true);
  }

  const handler = async (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (isSimulating) return;
    isSimulating = true; // Trava síncrona também no clique do botão

    // 🔹 Busca o nome atualizado antes de enviar
    chrome.storage.local.get(["savedName"], async (result) => {
      await handleSendAction(editorElement, result.savedName || savedName || null);
    });
  };

  button._sendHandler = handler;
  button._hasSendListener = true;
  button.addEventListener("click", handler, true);
  log("[observeSendButton] Listener de envio vinculado com sucesso.");
}


// ====== Detecta quando o painel principal aparece ======
function setupObserver() {
  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (
          node.nodeType === Node.ELEMENT_NODE &&
          (node.id === "main" || node.querySelector("#main"))
        ) {
          log("[setupObserver] Main detectado via observer");
          chrome.storage.local.get(["savedName"], (result) => {
            attachListeners(document.querySelector("#main"), result.savedName || null);
          });
        }
      }
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });
}

// ====== Polling de segurança ======
function waitForMain() {
  const mainElement = document.querySelector("#main");
  if (mainElement) {
    chrome.storage.local.get(["savedName"], (result) => {
      attachListeners(mainElement, result.savedName || null);
    });
  } else setTimeout(waitForMain, 500);
}

// ====== Bolha no header ======
function insertHeaderBubble(savedName) {
  log(`[insertHeaderBubble] Criando bolha (${savedName})`);
  const header = document.querySelector("#main header");
  if (!header) {
    // setTimeout(() => insertHeaderBubble(savedName), 500);
    return;
  }

  // Remove qualquer input ou bolha antiga
  header.querySelectorAll(".atendente-bubble, .atendente-input").forEach((el) => el.remove());

  const bubble = document.createElement("div");
  bubble.className = "atendente-bubble";
  bubble.textContent = savedName || "Sem nome";
  Object.assign(bubble.style, {
    background: "rgb(217, 253, 211)",
    color: "rgb(10, 10, 10)",
    padding: "8px 10px",
    borderRadius: "16px",
    fontWeight: "700",
    fontSize: "18px",
    boxShadow: "rgba(0, 0, 0, 0.15) 0px 1px 2px",
    display: "inline-block",
    zIndex: "9999",
    cursor: "pointer",
  });

  // Torna editável ao clicar
  bubble.addEventListener("click", () => {
    const input = document.createElement("input");
    input.className = "atendente-input";
    input.type = "text";
    input.value = savedName || "";
    Object.assign(input.style, {
      padding: "6px 8px",
      borderRadius: "12px",
      fontSize: "16px",
      border: "1px solid #ccc",
      outline: "none",
      fontWeight: "600",
      width: `${Math.max(100, (savedName?.length || 4) * 12)}px`,
    });

    bubble.replaceWith(input);
    input.focus();

    const save = () => {
      const newName = input.value.trim();
      chrome.storage.local.set({ savedName: newName || null }, () => {
        log(`[insertHeaderBubble] Nome salvo: ${newName}`);
        insertHeaderBubble(newName);
        reloadSavedName(newName);
      });
    };

    input.addEventListener("keydown", (e) => e.key === "Enter" && save());
    input.addEventListener("blur", save);
  });

  header.appendChild(bubble);
  log("[insertHeaderBubble] Bolha inserida com sucesso!");
}

// ====== Atualiza nome ======
function reloadSavedName(newName) {
  const mainElement = document.querySelector("#main");
  if (!mainElement) return;
  log(`[reloadSavedName] Recarregando listeners com novo nome: ${newName}`);
  attachListeners(mainElement, newName);
}

// ====== Observa o header ======
function setupHeaderObserver() {
  const mainContainer = document.querySelector("#app") || document.body;
  let lastHeader = null;

  const observer = new MutationObserver(() => {
    const header = document.querySelector("#main header");
    if (header && header !== lastHeader) {
      lastHeader = header;
      chrome.storage.local.get(["savedName"], (result) => {
        insertHeaderBubble(result.savedName || null);
      });
    }
  });

  observer.observe(mainContainer, { childList: true, subtree: true });
  log("[setupHeaderObserver] Observador do header ativo.");
}

// ====== Inicializa ======
setupObserver();
waitForMain();

chrome.storage.local.get(["savedName"], (result) => {
  insertHeaderBubble(result.savedName || null);
});

setupHeaderObserver();
