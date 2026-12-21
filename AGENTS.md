# Impostazioni di Salvataggio / Istruzioni per i Backup

Ogni volta che modifichi file di codice in questo progetto (ad esempio `App.tsx` o i componenti in `components/` o `utils/`):
1. Mantieni copie di sicurezza nella cartella `backups/`.
2. Salva una copia dello stato modificato con un numero di versione crescente (ad es. `App_v1.tsx`, `App_v2.tsx`, ecc.).
3. Mantieni l'ordine cronologico affinché ogni modifica abbia il proprio backup incrementale nella sottocartella `backups/`.

## Regole Attive del Progetto
- **Lingua Italiana Obbligatoria**: L'utente non parla inglese. Comunica sempre e solo in italiano semplice e chiaro (inclusi i riepiloghi dei comandi `toolSummary`, i passaggi `update_steps`, lo stato `update_focus` e tutti i testi dell'interfaccia di MESA).
- **Backup Automatici**: Salva sempre i backup in `/backups/` ogni volta che modifichi file del progetto.
- **Rispetto Esatto delle Richieste**: Realizza esattamente ciò che l'utente ha chiesto, curando pulizia visiva, leggibilità dei testi, spaziature e ordine.
