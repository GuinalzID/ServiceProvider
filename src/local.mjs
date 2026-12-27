// GuinalzID · FT-002 · transação de franquia por instalação, perfil e origem
export function transacao(chave) {
  return (uid, alterar) =>
    new Promise((resolve, reject) => {
      const abrir = indexedDB.open("guinalzid-franquia-v2", 1);
      abrir.onupgradeneeded = () => abrir.result.createObjectStore("cotas");
      abrir.onerror = () => reject(abrir.error);
      abrir.onsuccess = () => {
        const db = abrir.result;
        try {
          const tx = db.transaction("cotas", "readwrite");
          const store = tx.objectStore("cotas");
          const ler = store.get([chave, uid]);
          let valor, falha;
          tx.onabort = () =>
            reject(falha || tx.error || Error("Transação interrompida."));
          tx.oncomplete = () => resolve(valor);
          ler.onsuccess = () => {
            try {
              const [novo, resultado] = alterar(ler.result);
              valor = resultado;
              store.put(novo, [chave, uid]);
            } catch (erro) {
              falha = erro;
              tx.abort();
            }
          };
        } catch (erro) {
          reject(erro);
        } finally {
          db.close();
        }
      };
    });
}
