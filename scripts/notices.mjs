import {readFile,writeFile} from 'node:fs/promises';
const p=JSON.parse(await readFile('package.json','utf8'));
let text='# Third-party dependencies\n\nP0 comparison dependencies; no upstream source is copied into application sources. Versions are pinned in package-lock.json. Package license files remain in node_modules and must accompany any future distribution. Distribution review is incomplete.\n\n| Package | Version | Declared license |\n|---|---|---|\n';
for(const name of Object.keys({...p.dependencies,...p.devDependencies}).sort()){const pkg=JSON.parse(await readFile(`node_modules/${name}/package.json`,'utf8'));text+=`| ${name} | ${pkg.version} | ${pkg.license??'REVIEW REQUIRED'} |\n`}
text+='\nEmbedPDF includes PDFium and font-related transitive assets. Their redistribution notices require a separate full audit before packaging. The official MCP Apps PDF Server source is comparison-only under .local and is not shipped. No root license has been selected.\n';
await writeFile('THIRD_PARTY_NOTICES.md',text);
