// Simula um pequeno atraso para que o Lexical processe as mudanças
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Substitui o conteúdo do editor simulando digitação real
async function modifyMessage(editorElement, savedName) {
  if (!savedName) return;

  const currentText = editorElement.innerText.trim();
  if (!currentText) return;

  // Evita duplicar prefixo
  if (currentText.startsWith(`*${savedName}:*`)) return;

  const formattedMessage = `*${savedName}:*\n${currentText}`;

  // Seleciona o conteúdo e apaga de forma compatível com Lexical
  editorElement.focus();

  // Apaga o texto atual simulando backspaces
  const textLength = currentText.length;
  for (let i = 0; i < textLength; i++) {
    const deleteEvent = new InputEvent("beforeinput", {
      inputType: "deleteContentBackward",
      bubbles: true,
      cancelable: true,
    });
    editorElement.dispatchEvent(deleteEvent);
  }

  // Agora insere o texto formatado simulando digitação
  const insertEvent = new InputEvent("beforeinput", {
    inputType: "insertText",
    data: formattedMessage,
    bubbles: true,
    cancelable: true,
  });
  editorElement.dispatchEvent(insertEvent);

  // Garante renderização
  const inputEvent = new InputEvent("input", { bubbles: true });
  editorElement.dispatchEvent(inputEvent);

//   await delay(80);
}

let isSimulating = false;

async function handleKeydown(e, editorElement, savedName) {
  if (isSimulating) return;

  if (e.key === 'Enter' && !e.shiftKey) {
    console.log('Enter pressionado – modificando mensagem');
    e.preventDefault();
    e.stopImmediatePropagation();

    await modifyMessage(editorElement, savedName);

    // Simula o envio da mensagem com Enter
    setTimeout(() => {
      console.log('Simulando envio');
      isSimulating = true;
      editorElement.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })
      );
      setTimeout(() => (isSimulating = false), 100);
    }, 120);
  }
}

function attachListeners(mainElement, savedName) {
  console.log('Anexando listeners');

  const editorElement =
    mainElement.querySelector('div[contenteditable="true"][role="textbox"]') ||
    mainElement.querySelector('div[data-lexical-editor]');

  if (editorElement) {
    console.log('Campo de texto encontrado');
    editorElement.addEventListener(
      'keydown',
      (e) => handleKeydown(e, editorElement, savedName),
      { capture: true }
    );
  } else {
    console.log('Campo de texto NÃO encontrado!');
  }
}

function setupObserver() {
  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (
          node.nodeType === Node.ELEMENT_NODE &&
          typeof node.querySelector === 'function' &&
          (node.id === 'main' || node.querySelector('#main'))
        ) {
          console.log('Main detectado via observer');
          chrome.storage.local.get(['savedName'], (result) => {
            const savedName = result.savedName || 'Atendente';
            attachListeners(document.querySelector('#main') || node, savedName);
          });
        }
      }
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });
}

function waitForMain() {
  const mainElement =
    document.querySelector('#main') ||
    document.querySelector('main[data-testid="conversation-panel-wrapper"]');
  if (mainElement) {
    console.log('Main encontrado via polling');
    chrome.storage.local.get(['savedName'], (result) => {
      const savedName = result.savedName || 'Atendente';
      attachListeners(mainElement, savedName);
    });
  } else {
    setTimeout(waitForMain, 500);
  }
}

// Inicia
setupObserver();
waitForMain();
