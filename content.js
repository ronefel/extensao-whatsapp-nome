// ====== Configuração de Logs ======
let enableLogs = false; // <-- mude para true se quiser ver os logs

function log(...args) {
  if (enableLogs) console.log(...args);
}

// ====== Substitui o conteúdo do editor ======
async function modifyMessage(editorElement, savedName) {
  const name = savedName?.trim();
  if (!name) {
    log("[modifyMessage] Nenhum nome definido — não será adicionado prefixo.");
    return; // apenas envia o texto sem alterações
  }

  log("[modifyMessage] Iniciando modificação da mensagem...");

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

  // Apaga texto simulando backspaces
  const textLength = currentText.length;
  for (let i = 0; i < textLength; i++) {
    const deleteEvent = new InputEvent("beforeinput", {
      inputType: "deleteContentBackward",
      bubbles: true,
      cancelable: true,
    });
    editorElement.dispatchEvent(deleteEvent);
  }

  // Insere o novo texto
  const insertEvent = new InputEvent("beforeinput", {
    inputType: "insertText",
    data: formattedMessage,
    bubbles: true,
    cancelable: true,
  });
  editorElement.dispatchEvent(insertEvent);

  // Atualiza visual e internamente
  const inputEvent = new InputEvent("input", { bubbles: true });
  editorElement.dispatchEvent(inputEvent);

  log("[modifyMessage] Texto modificado com sucesso.");
}

// ====== Controle de envio ======
let isSimulating = false;

async function handleSendAction(editorElement, savedName) {
  if (isSimulating) {
    log("[handleSendAction] Simulação em andamento, ignorando...");
    return;
  }

  log("[handleSendAction] Enviando mensagem...");
  await modifyMessage(editorElement, savedName);

  // Simula envio (pressiona Enter)
  isSimulating = true;
  log("[handleSendAction] Simulando pressionar Enter...");
  editorElement.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Enter", bubbles: true })
  );
  setTimeout(() => {
    isSimulating = false;
    log("[handleSendAction] Reset do flag isSimulating.");
  }, 80);
}

async function handleKeydown(e, editorElement, savedName) {
  if (isSimulating) return;

  if (e.key === "Enter" && !e.shiftKey) {
    log("[handleKeydown] Enter detectado, iniciando envio...");
    e.preventDefault();
    e.stopImmediatePropagation();
    await handleSendAction(editorElement, savedName);
  }
}

// ====== Vincula listeners ======
function attachListeners(mainElement, savedName) {
  log("Anexando listeners...");

  function bindEditor(editorElement) {
    if (!editorElement) return;

    log("Campo de texto encontrado!");
    editorElement.addEventListener(
      "keydown",
      (e) => handleKeydown(e, editorElement, savedName),
      { capture: true }
    );

    // Observa o botão de enviar
    observeSendButton(mainElement, editorElement, savedName);
  }

  let editorElement = mainElement.querySelector(
    'div[contenteditable="true"][data-lexical-editor][role="textbox"]'
  );

  if (editorElement) bindEditor(editorElement);
  else log("Campo de texto inicial não encontrado, aguardando...");

  // Observa recriação do campo (ex: após enviar áudio)
  const innerObserver = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (
          node.nodeType === Node.ELEMENT_NODE &&
          node.matches?.(
            'div[contenteditable="true"][data-lexical-editor][role="textbox"]'
          )
        )
          bindEditor(node);

        if (
          node.nodeType === Node.ELEMENT_NODE &&
          typeof node.querySelector === "function"
        ) {
          const nested = node.querySelector(
            'div[contenteditable="true"][data-lexical-editor][role="textbox"]'
          );
          if (nested) bindEditor(nested);
        }
      }
    }
  });

  innerObserver.observe(mainElement, { childList: true, subtree: true });
}

// ====== Detecta e observa o botão de enviar ======
function observeSendButton(mainElement, editorElement, savedName) {
  function bindButton(button) {
    if (!button) return;
    if (button._hasSendListener) return;

    // Só anexa se o editor estiver visível
    if (!editorElement || editorElement.offsetParent === null) return;

    button._hasSendListener = true;
    log("Botão de enviar detectado e vinculado!");
    button.addEventListener(
      "click",
      async (e) => {
        e.stopImmediatePropagation();
        await handleSendAction(editorElement, savedName);
      },
      true
    );
  }

  const button = mainElement.querySelector(
    'div[role="button"][aria-label="Enviar"]'
  );
  if (button) bindButton(button);

  const btnObserver = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (
          node.nodeType === Node.ELEMENT_NODE &&
          node.matches?.('div[role="button"][aria-label="Enviar"]')
        )
          bindButton(node);

        if (
          node.nodeType === Node.ELEMENT_NODE &&
          typeof node.querySelector === "function"
        ) {
          const nested = node.querySelector(
            'div[role="button"][aria-label="Enviar"]'
          );
          if (nested) bindButton(nested);
        }
      }
    }
  });

  btnObserver.observe(mainElement, { childList: true, subtree: true });
}

// ====== Detecta quando o painel principal aparece ======
function setupObserver() {
  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (
          node.nodeType === Node.ELEMENT_NODE &&
          typeof node.querySelector === "function" &&
          (node.id === "main" || node.querySelector("#main"))
        ) {
          log("Main detectado via observer");
          chrome.storage.local.get(["savedName"], (result) => {
            const savedName = result.savedName || null;
            const mainEl = document.querySelector("#main") || node;
            attachListeners(mainEl, savedName);
          });
        }
      }
    }
  });

  observer.observe(document.body, { childList: true, subtree: true });
}

// ====== Polling de segurança ======
function waitForMain() {
  const mainElement =
    document.querySelector("#main") ||
    document.querySelector('main[data-testid="conversation-panel-wrapper"]');

  if (mainElement) {
    log("Main encontrado via polling");
    chrome.storage.local.get(["savedName"], (result) => {
      const savedName = result.savedName || null;
      attachListeners(mainElement, savedName);
    });
  } else setTimeout(waitForMain, 500);
}

// ====== Bolha no header ======
function insertHeaderBubble(savedName) {
  if (!savedName) return;

  const header = document.querySelector("#main header");
  if (!header) {
    setTimeout(() => insertHeaderBubble(savedName), 500);
    return;
  }

  if (header.querySelector(".atendente-bubble")) return;

  const bubble = document.createElement("div");
  bubble.className = "atendente-bubble";
  bubble.textContent = `${savedName}`;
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
  });

  header.style.position = "relative";
  header.appendChild(bubble);
}

function setupHeaderObserver() {
  const observer = new MutationObserver(() => {
    const header = document.querySelector("header");
    if (header && !header.querySelector(".atendente-bubble")) {
      chrome.storage.local.get(["savedName"], (result) => {
        const savedName = result.savedName || null;
        if (savedName) insertHeaderBubble(savedName);
      });
    }
  });

  observer.observe(document.body, { childList: true, subtree: true });
}

// ====== Inicializa ======
setupObserver();
waitForMain();

chrome.storage.local.get(["savedName"], (result) => {
  const savedName = result.savedName || null;
  if (savedName) insertHeaderBubble(savedName);
});

setupHeaderObserver();
