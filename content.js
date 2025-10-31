// ====== Substitui o conteúdo do editor ======
async function modifyMessage(editorElement, savedName) {
  if (!savedName) return;

  const currentText = editorElement.innerText.trim();
  if (!currentText) return;

  // Evita duplicar prefixo
  if (currentText.startsWith(`*${savedName}:*`)) return;

  const formattedMessage = `*${savedName}:*\n${currentText}`;
  editorElement.focus();

  // Apaga texto simulando backspaces (Lexical reconhece)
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
}

// ====== Controle de envio ======
let isSimulating = false;

async function handleSendAction(editorElement, savedName) {
  if (isSimulating) return;

  await modifyMessage(editorElement, savedName);

  // Simula envio (pressiona Enter)
  isSimulating = true;
  editorElement.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Enter", bubbles: true })
  );
  setTimeout(() => (isSimulating = false), 80);
}

async function handleKeydown(e, editorElement, savedName) {
  if (isSimulating) return;

  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    e.stopImmediatePropagation();
    await handleSendAction(editorElement, savedName);
  }
}

// ====== Vincula listeners ======
function attachListeners(mainElement, savedName) {
  console.log("Anexando listeners...");

  function bindEditor(editorElement) {
    if (!editorElement) return;

    console.log("Campo de texto encontrado!");
    editorElement.addEventListener(
      "keydown",
      (e) => handleKeydown(e, editorElement, savedName),
      { capture: true }
    );

    // Também observa o botão de enviar
    observeSendButton(mainElement, editorElement, savedName);
  }

  let editorElement = mainElement.querySelector(
    'div[contenteditable="true"][data-lexical-editor][role="textbox"]'
  );

  if (editorElement) {
    bindEditor(editorElement);
  } else {
    console.log("Campo de texto inicial não encontrado, aguardando...");
  }

  // Observa recriação do campo (ex: após enviar áudio)
  const innerObserver = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (
          node.nodeType === Node.ELEMENT_NODE &&
          node.matches?.(
            'div[contenteditable="true"][data-lexical-editor][role="textbox"]'
          )
        ) {
          console.log("Novo campo de texto detectado – reanexando listener!");
          bindEditor(node);
        }

        if (
          node.nodeType === Node.ELEMENT_NODE &&
          typeof node.querySelector === "function"
        ) {
          const nested = node.querySelector(
            'div[contenteditable="true"][data-lexical-editor][role="textbox"]'
          );
          if (nested) {
            console.log("Campo recriado dentro de nó filho – reanexando listener!");
            bindEditor(nested);
          }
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
    if (button._hasSendListener) return; // evita múltiplos binds
    button._hasSendListener = true;

    console.log("Botão de enviar detectado!");
    button.addEventListener(
      "click",
      async (e) => {
        e.stopImmediatePropagation();
        await handleSendAction(editorElement, savedName);
      },
      true
    );
  }

  // tenta encontrar o botão atual
  const button = mainElement.querySelector('div[role="button"][aria-label="Enviar"]');
  if (button) bindButton(button);

  // observa recriação do botão (ex: quando muda de áudio para texto)
  const btnObserver = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (
          node.nodeType === Node.ELEMENT_NODE &&
          node.matches?.('div[role="button"][aria-label="Enviar"]')
        ) {
          console.log("Novo botão de enviar detectado!");
          bindButton(node);
        }

        if (
          node.nodeType === Node.ELEMENT_NODE &&
          typeof node.querySelector === "function"
        ) {
          const nested = node.querySelector('div[role="button"][aria-label="Enviar"]');
          if (nested) {
            console.log("Botão de enviar recriado!");
            bindButton(nested);
          }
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
          console.log("Main detectado via observer");
          chrome.storage.local.get(["savedName"], (result) => {
            const savedName = result.savedName || "Atendente";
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
    console.log("Main encontrado via polling");
    chrome.storage.local.get(["savedName"], (result) => {
      const savedName = result.savedName || "Atendente";
      attachListeners(mainElement, savedName);
    });
  } else {
    setTimeout(waitForMain, 500);
  }
}

// ====== Inicializa ======
setupObserver();
waitForMain();
