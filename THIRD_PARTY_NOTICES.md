# Third-party dependencies

P0 comparison dependencies; no upstream source is copied into application sources. Versions are pinned in package-lock.json. Package license files remain in node_modules and must accompany any future distribution. Distribution review is incomplete.

| Package | Version | Declared license |
|---|---|---|
| @agentclientprotocol/codex-acp | 2.16.1 | Apache-2.0 |
| @agentclientprotocol/sdk | 2.15.0 | Apache-2.0 |
| @embedpdf/react-pdf-viewer | 2.15.1 | MIT |
| @modelcontextprotocol/ext-apps | 2.2.0 | MIT |
| @modelcontextprotocol/sdk | 1.32.3 | MIT |
| @mozilla/readability | 0.6.0 | Apache-2.0 |
| @playwright/test | 1.66.1 | Apache-2.0 |
| @types/node | 26.6.12 | MIT |
| @types/react | 19.3.4 | MIT |
| @types/react-dom | 19.3.0 | MIT |
| dockview | 8.11.1 | MIT |
| dockview-react | 8.11.1 | MIT |
| electron | 45.8.2 | MIT |
| esbuild | 0.28.2 | MIT |
| pdf-lib | 1.17.1 | MIT |
| pnpm | 12.30.1 | MIT |
| react | 19.3.1 | MIT |
| react-dom | 19.3.1 | MIT |
| typescript | 7.1.2 | Apache-2.0 |
| vite | 8.4.4 | MIT |
| vitest | 5.1.2 | MIT |
| zod | 4.6.7 | MIT |

EmbedPDF includes PDFium and font-related transitive assets. Their redistribution notices require a separate full audit before packaging. The official MCP Apps PDF Server source is comparison-only under .local and is not shipped. No root license has been selected.
