document.getElementById('salvar').addEventListener('click', () => {
  const nome = document.getElementById('nome').value;
  chrome.storage.local.set({ savedName: nome }, () => {
    alert('Nome salvo com sucesso!');
  });
});

// Carrega o nome salvo ao abrir o popup
chrome.storage.local.get(['savedName'], (result) => {
  document.getElementById('nome').value = result.savedName || '';
});